import { Op } from "sequelize";
import Schedule from "../models/Schedule";
import logger from "../utils/logger";
import {
  GoogleCalendarEventDto,
  listGoogleCalendarEventsForCompany
} from "../services/GoogleWorkspaceServices/googleCalendarEventsService";
import { parseDateTimeFromText, parseTimeFromText } from "./parseDateTimeFromText";
import { findConflictingScheduleSlot } from "./scheduleSlotConflict";

const TIMEZONE = "America/Sao_Paulo";
const TZ_OFFSET = "-03:00";
const ACTIVE_STATUSES = ["PENDENTE", "AGUARDANDO_LEMBRETE"];
const DEFAULT_WORK_START_HOUR = 8;
const DEFAULT_WORK_END_HOUR = 18;
const MAX_SLOT_MINUTES = 24 * 60;
const MAX_MULTI_DAY_RANGE = 7;

export interface BusyInterval {
  startMs: number;
  endMs: number;
  source: "crm" | "google_calendar";
  summary?: string;
}

export interface CombinedConflictResult {
  conflict: boolean;
  source?: "crm" | "google_calendar";
  summary?: string;
  start?: string;
  end?: string;
}

export interface AgendaAvailabilitySlot {
  start: string;
  end: string;
}

export interface RequestedTimePeriod {
  key: string;
  label: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

export interface DayAvailabilitySummary {
  date: string;
  dateFormatted: string;
  weekdayName: string;
  busySlots: Array<{ start: string; end: string; source: "crm" | "google_calendar"; summary?: string }>;
  availableRanges: AgendaAvailabilitySlot[];
  periodAvailableRanges: AgendaAvailabilitySlot[];
  suggestedTimes: string[];
}

export interface AgendaAvailabilityResult {
  date: string;
  dateFormatted: string;
  weekdayName: string;
  timezone: string;
  slotMinutes: number;
  requestedTime?: string | null;
  requestedTimeAvailable?: boolean | null;
  requestedPeriod?: string | null;
  requestedPeriodAvailable?: boolean | null;
  isMultiDay?: boolean;
  days?: DayAvailabilitySummary[];
  googleCalendarConnected: boolean;
  googleCalendarAccountEmail?: string | null;
  googleCalendarError?: string | null;
  busySlots: Array<{ start: string; end: string; source: "crm" | "google_calendar"; summary?: string }>;
  availableRanges: AgendaAvailabilitySlot[];
  suggestedTimes: string[];
  message: string;
}

function normalizeSlotMinutes(value: unknown, fallback = 30): number {
  const n = Number(value);
  if (Number.isFinite(n) && n > 0 && n <= MAX_SLOT_MINUTES) {
    return Math.floor(n);
  }
  return fallback;
}

function normalizeWorkHour(value: unknown, fallback: number): number {
  const n = Number(value);
  if (Number.isFinite(n) && n >= 0 && n <= 23) {
    return Math.floor(n);
  }
  return fallback;
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function normalizeText(text: string): string {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function formatYmdInTz(date: Date, timeZone = TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function formatHmInTz(ms: number, timeZone = TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(new Date(ms));
  const hour = parts.find((p) => p.type === "hour")?.value || "00";
  const minute = parts.find((p) => p.type === "minute")?.value || "00";
  return `${hour}:${minute}`;
}

function formatDateBrFromYmd(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function formatShortDateBrFromYmd(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return `${d}/${m}`;
}

function formatWeekdayBr(ymd: string): string {
  const noon = new Date(`${ymd}T12:00:00${TZ_OFFSET}`);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    weekday: "long"
  }).format(noon);
}

function getDowFromYmd(ymd: string): number {
  return new Date(`${ymd}T12:00:00${TZ_OFFSET}`).getUTCDay();
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const base = new Date(`${ymd}T12:00:00${TZ_OFFSET}`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return formatYmdInTz(base);
}

function buildYmdFromParts(day: number, month: number, yearRaw?: number, now = new Date()): string | null {
  const currentYear = Number(formatYmdInTz(now).slice(0, 4));
  let year = yearRaw || currentYear;
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const candidate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const check = new Date(`${candidate}T12:00:00${TZ_OFFSET}`);
  if (Number.isNaN(check.getTime())) return null;
  if (formatYmdInTz(check) !== candidate) return null;
  return candidate;
}

/**
 * Converte evento do Google Calendar (datetime ou dia inteiro YYYY-MM-DD) para intervalo UTC em ms.
 */
export function parseGoogleEventInterval(ev: GoogleCalendarEventDto): BusyInterval | null {
  if (!ev || ev.status === "cancelled" || !ev.start) return null;

  const trimmedStart = ev.start.trim();
  const isDateOnlyStart = /^\d{4}-\d{2}-\d{2}$/.test(trimmedStart);
  const isUtcMidnightAllDayStart = ev.allDay && /^\d{4}-\d{2}-\d{2}T00:00:00/.test(trimmedStart);
  const startDate =
    isDateOnlyStart || isUtcMidnightAllDayStart
      ? new Date(`${trimmedStart.slice(0, 10)}T00:00:00${TZ_OFFSET}`)
      : new Date(ev.start);
  const startMs = startDate.getTime();
  if (Number.isNaN(startMs)) return null;

  let endMs = NaN;
  if (ev.end) {
    const trimmedEnd = ev.end.trim();
    const isDateOnlyEnd = /^\d{4}-\d{2}-\d{2}$/.test(trimmedEnd);
    const isUtcMidnightAllDayEnd = ev.allDay && /^\d{4}-\d{2}-\d{2}T00:00:00/.test(trimmedEnd);
    const endDate =
      isDateOnlyEnd || isUtcMidnightAllDayEnd
        ? new Date(`${trimmedEnd.slice(0, 10)}T00:00:00${TZ_OFFSET}`)
        : new Date(ev.end);
    endMs = endDate.getTime();
  }

  if (Number.isNaN(endMs) || endMs <= startMs) {
    endMs = ev.allDay || isDateOnlyStart
      ? startMs + 24 * 60 * 60 * 1000
      : startMs + 30 * 60 * 1000;
  }

  return {
    startMs,
    endMs,
    source: "google_calendar",
    summary: ev.summary || "Compromisso no Google Agenda"
  };
}

/**
 * Verifica conflito de horário tanto nos agendamentos do CRM (Schedule)
 * quanto nos eventos reais do Google Calendário (quando conectado à empresa).
 */
export async function findCombinedScheduleConflict(
  companyId: number,
  at: Date,
  slotMinutes?: unknown,
  opts?: {
    excludeScheduleId?: number;
    excludeGoogleEventId?: string | null;
  }
): Promise<CombinedConflictResult> {
  const dur = normalizeSlotMinutes(slotMinutes, 30);
  const crmConflict = await findConflictingScheduleSlot(
    companyId,
    at,
    dur,
    opts?.excludeScheduleId
  );
  if (crmConflict) {
    const sendAtRaw = crmConflict.getDataValue("sendAt") as Date | string | undefined;
    return {
      conflict: true,
      source: "crm",
      summary: "Agendamento já registrado no CRM",
      start: sendAtRaw ? new Date(sendAtRaw).toISOString() : at.toISOString()
    };
  }

  const reqStart = at.getTime();
  const reqEnd = reqStart + dur * 60 * 1000;
  const searchMin = new Date(reqStart - 24 * 60 * 60 * 1000).toISOString();
  const searchMax = new Date(reqEnd + 24 * 60 * 60 * 1000).toISOString();
  const excludeGcalId = String(opts?.excludeGoogleEventId || "").trim();

  try {
    const gcal = await listGoogleCalendarEventsForCompany({
      companyId,
      timeMin: searchMin,
      timeMax: searchMax,
      maxResults: 50
    });
    if (gcal.connected && Array.isArray(gcal.events)) {
      for (const ev of gcal.events) {
        if (excludeGcalId && String(ev.id || "").trim() === excludeGcalId) {
          continue;
        }
        const interval = parseGoogleEventInterval(ev);
        if (!interval) continue;
        if (intervalsOverlap(reqStart, reqEnd, interval.startMs, interval.endMs)) {
          return {
            conflict: true,
            source: "google_calendar",
            summary: interval.summary,
            start: ev.start,
            end: ev.end
          };
        }
      }
    }
  } catch (err: any) {
    logger.warn(
      `[AgendaAvailability] Falha ao consultar Google Calendar para verificação de conflito company=${companyId}: ${err?.message || err}`
    );
  }

  return { conflict: false };
}

/**
 * Extrai período/turno do dia solicitado em texto PT-BR
 * (ex.: "das 14h às 17h", "entre 9 e 12", "de manhã", "à tarde", "à noite").
 */
export function parseRequestedTimePeriod(
  rawText: string,
  workStartHour = DEFAULT_WORK_START_HOUR,
  workEndHour = DEFAULT_WORK_END_HOUR
): { period: RequestedTimePeriod | null; hasExplicitRange: boolean } {
  const t = normalizeText(rawText);
  if (!t.trim()) return { period: null, hasExplicitRange: false };

  // 1. Intervalo explícito de horários ("das 14h às 17h", "entre 9:00 e 12:00")
  const rangeMatch = t.match(
    /(?:\b(?:das?|de|entre)\s+)(\d{1,2})(?:[:h](\d{2}))?(?:\s*(?:h|hs|horas))?(?!\s*\/)\s*(?:[aà]s?|e|ate|-)\s*(\d{1,2})(?:[:h](\d{2}))?(?:\s*(?:h|hs|horas))?(?!\s*\/)\b/
  );
  if (rangeMatch) {
    const sh = parseInt(rangeMatch[1], 10);
    const sm = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : 0;
    const eh = parseInt(rangeMatch[3], 10);
    const em = rangeMatch[4] ? parseInt(rangeMatch[4], 10) : 0;
    const valid =
      sh >= 0 &&
      sh <= 23 &&
      eh >= 0 &&
      eh <= 23 &&
      sm >= 0 &&
      sm <= 59 &&
      em >= 0 &&
      em <= 59 &&
      eh * 60 + em > sh * 60 + sm;
    if (valid) {
      const sFmt = `${String(sh).padStart(2, "0")}:${String(sm).padStart(2, "0")}`;
      const eFmt = `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`;
      return {
        hasExplicitRange: true,
        period: {
          key: "intervalo",
          label: `das ${sFmt} às ${eFmt}`,
          startHour: sh,
          startMinute: sm,
          endHour: eh,
          endMinute: em
        }
      };
    }
  }

  // 2. Turnos nomeados
  if (/\b(fim\s+da\s+manha|final\s+da\s+manha|antes\s+do\s+almoco)\b/.test(t)) {
    return {
      hasExplicitRange: false,
      period: {
        key: "fim_manha",
        label: "final da manhã (10:00 às 12:00)",
        startHour: 10,
        startMinute: 0,
        endHour: 12,
        endMinute: 0
      }
    };
  }
  if (/\b(de\s+manha|pela\s+manha|manha|cedinho)\b/.test(t)) {
    const startH = Math.min(workStartHour, 8);
    return {
      hasExplicitRange: false,
      period: {
        key: "manha",
        label: `período da manhã (${String(startH).padStart(2, "0")}:00 às 12:00)`,
        startHour: startH,
        startMinute: 0,
        endHour: 12,
        endMinute: 0
      }
    };
  }
  if (/\b(depois\s+do\s+almoco|apos\s+o\s+almoco|pos\s+almoco)\b/.test(t)) {
    return {
      hasExplicitRange: false,
      period: {
        key: "pos_almoco",
        label: "após o almoço (13:00 às 16:00)",
        startHour: 13,
        startMinute: 0,
        endHour: 16,
        endMinute: 0
      }
    };
  }
  if (/\b(fim\s+da\s+tarde|final\s+da\s+tarde)\b/.test(t)) {
    const endH = Math.max(workEndHour, 18);
    return {
      hasExplicitRange: false,
      period: {
        key: "fim_tarde",
        label: `final da tarde (16:00 às ${String(endH).padStart(2, "0")}:00)`,
        startHour: 16,
        startMinute: 0,
        endHour: endH,
        endMinute: 0
      }
    };
  }
  if (/\b(a\s+tarde|de\s+tarde|pela\s+tarde|tarde)\b/.test(t)) {
    const endH = Math.max(workEndHour, 18);
    return {
      hasExplicitRange: false,
      period: {
        key: "tarde",
        label: `período da tarde (12:00 às ${String(endH).padStart(2, "0")}:00)`,
        startHour: 12,
        startMinute: 0,
        endHour: endH,
        endMinute: 0
      }
    };
  }
  if (/\b(a\s+noite|de\s+noite|pela\s+noite|noite)\b/.test(t)) {
    const endH = Math.max(workEndHour, 22);
    return {
      hasExplicitRange: false,
      period: {
        key: "noite",
        label: `período da noite (18:00 às ${String(endH).padStart(2, "0")}:00)`,
        startHour: 18,
        startMinute: 0,
        endHour: endH,
        endMinute: 0
      }
    };
  }

  return { period: null, hasExplicitRange: false };
}

function resolveTargetYmd(targetDate?: unknown, rawText?: string, now = new Date()): string {
  if (targetDate instanceof Date && !Number.isNaN(targetDate.getTime())) {
    return formatYmdInTz(targetDate);
  }
  if (typeof targetDate === "string" && targetDate.trim()) {
    const trimmed = targetDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const isoParsed = new Date(trimmed);
    if (!Number.isNaN(isoParsed.getTime())) {
      return formatYmdInTz(isoParsed);
    }
    const parsedFromString = parseDateTimeFromText(trimmed);
    if (parsedFromString.matched && parsedFromString.date) {
      return formatYmdInTz(parsedFromString.date);
    }
  }

  if (rawText && rawText.trim()) {
    const normalized = normalizeText(rawText);
    const todayYmd = formatYmdInTz(now);
    if (/\bdepois de amanha\b/.test(normalized)) {
      return addDaysToYmd(todayYmd, 2);
    }
    if (/\bamanha\b/.test(normalized)) {
      return addDaysToYmd(todayYmd, 1);
    }
    if (/\bhoje\b/.test(normalized)) {
      return todayYmd;
    }
    const dateMatch = normalized.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
    if (dateMatch) {
      const explicitYmd = buildYmdFromParts(
        parseInt(dateMatch[1], 10),
        parseInt(dateMatch[2], 10),
        dateMatch[3] ? parseInt(dateMatch[3], 10) : undefined,
        now
      );
      if (explicitYmd) return explicitYmd;
    }
    const parsed = parseDateTimeFromText(rawText);
    if (parsed.matched && parsed.date) {
      return formatYmdInTz(parsed.date);
    }
  }

  // Sem data específica: usa hoje se ainda houver pelo menos 1h de expediente, senão amanhã.
  const todayYmd = formatYmdInTz(now);
  const workEndToday = new Date(
    `${todayYmd}T${String(DEFAULT_WORK_END_HOUR).padStart(2, "0")}:00:00${TZ_OFFSET}`
  ).getTime();
  if (now.getTime() + 60 * 60 * 1000 < workEndToday) {
    return todayYmd;
  }
  return addDaysToYmd(todayYmd, 1);
}

/**
 * Resolve lista de datas quando o cliente pergunta um período amplo
 * (ex.: "essa semana", "semana que vem", "próximos dias", "de 10/12 a 15/12").
 */
export function resolveTargetDayList(
  targetDate?: unknown,
  rawText?: string,
  now = new Date()
): { days: string[]; rangeLabel?: string } {
  const t = normalizeText(rawText || "");
  const todayYmd = formatYmdInTz(now);

  // 1. Intervalo explícito "de DD/MM a DD/MM" / "entre DD/MM e DD/MM"
  const rangeDates = t.match(
    /\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\s*(?:a|as|e|ate|-)\s*(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/
  );
  if (rangeDates) {
    const startYmd = buildYmdFromParts(
      parseInt(rangeDates[1], 10),
      parseInt(rangeDates[2], 10),
      rangeDates[3] ? parseInt(rangeDates[3], 10) : undefined,
      now
    );
    const endYmd = buildYmdFromParts(
      parseInt(rangeDates[4], 10),
      parseInt(rangeDates[5], 10),
      rangeDates[6] ? parseInt(rangeDates[6], 10) : undefined,
      now
    );
    if (startYmd && endYmd && endYmd >= startYmd) {
      const list: string[] = [];
      let cursor = startYmd;
      while (cursor <= endYmd && list.length < MAX_MULTI_DAY_RANGE) {
        list.push(cursor);
        cursor = addDaysToYmd(cursor, 1);
      }
      if (list.length > 1) {
        return {
          days: list,
          rangeLabel: `${formatShortDateBrFromYmd(list[0])} a ${formatShortDateBrFromYmd(list[list.length - 1])}`
        };
      }
    }
  }

  // 2. "semana que vem" / "próxima semana"
  if (/\b(semana\s+que\s+vem|proxima\s+semana)\b/.test(t)) {
    const currentDow = getDowFromYmd(todayYmd); // 0=Dom..6=Sab
    const daysUntilNextMonday = currentDow === 0 ? 1 : 8 - currentDow;
    const mondayYmd = addDaysToYmd(todayYmd, daysUntilNextMonday);
    const list: string[] = [];
    for (let i = 0; i < 5; i++) {
      list.push(addDaysToYmd(mondayYmd, i));
    }
    return {
      days: list,
      rangeLabel: `semana que vem (${formatShortDateBrFromYmd(list[0])} a ${formatShortDateBrFromYmd(list[list.length - 1])})`
    };
  }

  // 3. "essa semana" / "esta semana"
  if (/\b(essa\s+semana|esta\s+semana|nessa\s+semana|nesta\s+semana)\b/.test(t)) {
    const list: string[] = [];
    for (let i = 0; i <= 6; i++) {
      const candidate = addDaysToYmd(todayYmd, i);
      const dow = getDowFromYmd(candidate);
      if (i > 0 && dow === 1) break; // entrou na próxima semana
      if (dow === 0) continue; // pula domingo
      list.push(candidate);
      if (list.length >= 5) break;
    }
    if (list.length > 0) {
      return {
        days: list,
        rangeLabel:
          list.length > 1
            ? `esta semana (${formatShortDateBrFromYmd(list[0])} a ${formatShortDateBrFromYmd(list[list.length - 1])})`
            : undefined
      };
    }
  }

  // 4. "próximos dias" / "quais dias" / "qual dia tem"
  if (/\b(proximos\s+dias|quais\s+dias|qual\s+dia\s+tem|algum\s+dia\s+livre)\b/.test(t)) {
    const list: string[] = [];
    let offset = 0;
    const workEndToday = new Date(
      `${todayYmd}T${String(DEFAULT_WORK_END_HOUR).padStart(2, "0")}:00:00${TZ_OFFSET}`
    ).getTime();
    if (now.getTime() + 60 * 60 * 1000 >= workEndToday) {
      offset = 1;
    }
    while (list.length < 4 && offset < 10) {
      const candidate = addDaysToYmd(todayYmd, offset);
      if (getDowFromYmd(candidate) !== 0) {
        list.push(candidate);
      }
      offset++;
    }
    if (list.length > 1) {
      return {
        days: list,
        rangeLabel: `próximos dias (${formatShortDateBrFromYmd(list[0])} a ${formatShortDateBrFromYmd(list[list.length - 1])})`
      };
    }
  }

  return { days: [resolveTargetYmd(targetDate, rawText, now)] };
}

function mergeIntervals(
  intervals: Array<{ startMs: number; endMs: number }>
): Array<{ startMs: number; endMs: number }> {
  if (!intervals.length) return [];
  const sorted = [...intervals].sort((a, b) => a.startMs - b.startMs);
  const merged: Array<{ startMs: number; endMs: number }> = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const last = merged[merged.length - 1];
    if (curr.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, curr.endMs);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function computeAvailableWindows(params: {
  windowStartMs: number;
  windowEndMs: number;
  slotMinutes: number;
  busyIntervals: BusyInterval[];
  nowMs: number;
}): Array<{ startMs: number; endMs: number }> {
  const effectiveStartMs = Math.max(params.windowStartMs, params.nowMs);
  if (effectiveStartMs >= params.windowEndMs) return [];

  const stepMs = params.slotMinutes * 60 * 1000;
  let cursor = effectiveStartMs;
  if (effectiveStartMs > params.windowStartMs) {
    const offset = effectiveStartMs - params.windowStartMs;
    const remainder = offset % stepMs;
    if (remainder > 0) {
      cursor = effectiveStartMs + (stepMs - remainder);
    }
  }

  const clippedBusy = mergeIntervals(
    params.busyIntervals
      .map((b) => ({
        startMs: Math.max(b.startMs, effectiveStartMs),
        endMs: Math.min(b.endMs, params.windowEndMs)
      }))
      .filter((b) => b.endMs > b.startMs)
  );

  const ranges: Array<{ startMs: number; endMs: number }> = [];
  for (const busy of clippedBusy) {
    if (busy.startMs > cursor && busy.startMs - cursor >= stepMs) {
      ranges.push({ startMs: cursor, endMs: busy.startMs });
    }
    if (busy.endMs > cursor) {
      cursor = Math.max(cursor, busy.endMs);
    }
  }
  if (params.windowEndMs - cursor >= stepMs) {
    ranges.push({ startMs: cursor, endMs: params.windowEndMs });
  }
  return ranges;
}

/**
 * Consulta a disponibilidade real da agenda (CRM Schedule + Google Calendário)
 * para uma data, horário específico, turno do dia (manhã/tarde/noite/intervalo)
 * ou período de múltiplos dias (esta semana, semana que vem, próximos dias, intervalo DD/MM a DD/MM).
 */
export async function queryAgendaAvailability(params: {
  companyId: number;
  targetDate?: unknown;
  rawText?: string;
  slotMinutes?: unknown;
  workStartHour?: unknown;
  workEndHour?: unknown;
  now?: Date;
}): Promise<AgendaAvailabilityResult> {
  const now = params.now || new Date();
  const slotMinutes = normalizeSlotMinutes(params.slotMinutes, 30);
  const baseWorkStart = normalizeWorkHour(params.workStartHour, DEFAULT_WORK_START_HOUR);
  const rawWorkEnd = normalizeWorkHour(params.workEndHour, DEFAULT_WORK_END_HOUR);
  const baseWorkEnd = rawWorkEnd > baseWorkStart ? rawWorkEnd : DEFAULT_WORK_END_HOUR;

  const { period: requestedPeriodObj, hasExplicitRange } = parseRequestedTimePeriod(
    params.rawText || "",
    baseWorkStart,
    baseWorkEnd
  );

  // Se o cliente perguntou por período noturno ou intervalo customizado, amplia a janela do dia.
  const effectiveWorkStart = requestedPeriodObj
    ? Math.min(baseWorkStart, requestedPeriodObj.startHour)
    : baseWorkStart;
  const effectiveWorkEnd = requestedPeriodObj
    ? Math.max(
        baseWorkEnd,
        requestedPeriodObj.endMinute > 0 ? requestedPeriodObj.endHour + 1 : requestedPeriodObj.endHour
      )
    : baseWorkEnd;

  const { days: dayList, rangeLabel } = resolveTargetDayList(
    params.targetDate,
    params.rawText,
    now
  );

  const firstYmd = dayList[0];
  const lastYmd = dayList[dayList.length - 1];
  const rangeStartMs = new Date(`${firstYmd}T00:00:00${TZ_OFFSET}`).getTime();
  const rangeEndMs = new Date(`${lastYmd}T23:59:59.999${TZ_OFFSET}`).getTime();

  const busyIntervalsAll: BusyInterval[] = [];

  // 1. Compromissos ativos no CRM (Schedule) em todo o período
  try {
    const rows = await Schedule.findAll({
      where: {
        companyId: params.companyId,
        status: { [Op.in]: ACTIVE_STATUSES },
        sendAt: {
          [Op.gte]: new Date(rangeStartMs - 12 * 60 * 60 * 1000),
          [Op.lte]: new Date(rangeEndMs)
        }
      },
      attributes: ["id", "sendAt", "status", "companyId", "body"]
    });

    for (const row of rows) {
      const raw = row.getDataValue("sendAt") as Date | string | null | undefined;
      if (!raw) continue;
      const startMs = (raw instanceof Date ? raw : new Date(raw)).getTime();
      if (Number.isNaN(startMs)) continue;
      const endMs = startMs + slotMinutes * 60 * 1000;
      if (intervalsOverlap(startMs, endMs, rangeStartMs, rangeEndMs)) {
        busyIntervalsAll.push({
          startMs,
          endMs,
          source: "crm",
          summary: "Agendamento no CRM"
        });
      }
    }
  } catch (err: any) {
    logger.warn(
      `[AgendaAvailability] Erro ao consultar Schedule do CRM company=${params.companyId}: ${err?.message || err}`
    );
  }

  // 2. Eventos reais no Google Calendário em todo o período
  let googleCalendarConnected = false;
  let googleCalendarAccountEmail: string | null = null;
  let googleCalendarError: string | null = null;

  try {
    const gcal = await listGoogleCalendarEventsForCompany({
      companyId: params.companyId,
      timeMin: new Date(rangeStartMs - 24 * 60 * 60 * 1000).toISOString(),
      timeMax: new Date(rangeEndMs).toISOString(),
      maxResults: 250
    });
    googleCalendarConnected = gcal.connected;
    googleCalendarAccountEmail = gcal.accountEmail || null;

    if (gcal.connected && Array.isArray(gcal.events)) {
      for (const ev of gcal.events) {
        const interval = parseGoogleEventInterval(ev);
        if (!interval) continue;
        if (intervalsOverlap(interval.startMs, interval.endMs, rangeStartMs, rangeEndMs)) {
          busyIntervalsAll.push(interval);
        }
      }
    }
  } catch (err: any) {
    googleCalendarError = err?.message || "Erro ao consultar Google Agenda";
    logger.warn(
      `[AgendaAvailability] Erro ao consultar Google Calendar company=${params.companyId}: ${googleCalendarError}`
    );
  }

  const stepMs = slotMinutes * 60 * 1000;
  const nowMs = now.getTime();

  const daySummaries: DayAvailabilitySummary[] = dayList.map((ymd) => {
    const workStartMs = new Date(
      `${ymd}T${String(effectiveWorkStart).padStart(2, "0")}:00:00${TZ_OFFSET}`
    ).getTime();
    const workEndMs = new Date(
      `${ymd}T${String(effectiveWorkEnd).padStart(2, "0")}:00:00${TZ_OFFSET}`
    ).getTime();

    const dayBusy = busyIntervalsAll.filter((b) =>
      intervalsOverlap(b.startMs, b.endMs, workStartMs, workEndMs)
    );

    const dayRangesRaw = computeAvailableWindows({
      windowStartMs: workStartMs,
      windowEndMs: workEndMs,
      slotMinutes,
      busyIntervals: dayBusy,
      nowMs
    });

    const availableRanges: AgendaAvailabilitySlot[] = dayRangesRaw.map((r) => ({
      start: formatHmInTz(r.startMs),
      end: formatHmInTz(r.endMs)
    }));

    let periodRangesRaw = dayRangesRaw;
    if (requestedPeriodObj) {
      const pStartMs = new Date(
        `${ymd}T${String(requestedPeriodObj.startHour).padStart(2, "0")}:${String(
          requestedPeriodObj.startMinute
        ).padStart(2, "0")}:00${TZ_OFFSET}`
      ).getTime();
      const pEndMs = new Date(
        `${ymd}T${String(requestedPeriodObj.endHour).padStart(2, "0")}:${String(
          requestedPeriodObj.endMinute
        ).padStart(2, "0")}:00${TZ_OFFSET}`
      ).getTime();
      periodRangesRaw = computeAvailableWindows({
        windowStartMs: pStartMs,
        windowEndMs: pEndMs,
        slotMinutes,
        busyIntervals: dayBusy,
        nowMs
      });
    }

    const periodAvailableRanges: AgendaAvailabilitySlot[] = periodRangesRaw.map((r) => ({
      start: formatHmInTz(r.startMs),
      end: formatHmInTz(r.endMs)
    }));

    const suggestedTimes: string[] = [];
    for (const r of periodRangesRaw) {
      for (let t = r.startMs; t + stepMs <= r.endMs; t += stepMs) {
        suggestedTimes.push(formatHmInTz(t));
        if (suggestedTimes.length >= 12) break;
      }
      if (suggestedTimes.length >= 12) break;
    }

    const busyFormatted = mergeIntervals(
      dayBusy
        .map((b) => ({
          startMs: Math.max(b.startMs, workStartMs),
          endMs: Math.min(b.endMs, workEndMs)
        }))
        .filter((b) => b.endMs > b.startMs)
    );

    const busySlots = busyFormatted.map((b) => ({
      start: formatHmInTz(b.startMs),
      end: formatHmInTz(b.endMs),
      source: (dayBusy.find((orig) =>
        intervalsOverlap(orig.startMs, orig.endMs, b.startMs, b.endMs)
      )?.source || "crm") as "crm" | "google_calendar"
    }));

    return {
      date: ymd,
      dateFormatted: formatDateBrFromYmd(ymd),
      weekdayName: formatWeekdayBr(ymd),
      busySlots,
      availableRanges,
      periodAvailableRanges,
      suggestedTimes
    };
  });

  // Caso multi-dias (ex.: "essa semana", "semana que vem", "próximos dias", "de 10/12 a 15/12")
  if (daySummaries.length > 1) {
    const primary = daySummaries[0];
    const matchingDays = daySummaries.filter((d) =>
      requestedPeriodObj ? d.periodAvailableRanges.length > 0 : d.availableRanges.length > 0
    );
    const periodSuffix = requestedPeriodObj ? ` no ${requestedPeriodObj.label}` : "";
    const scopeLabel = rangeLabel || `${primary.dateFormatted} a ${daySummaries[daySummaries.length - 1].dateFormatted}`;

    let message: string;
    if (matchingDays.length > 0) {
      const lines = matchingDays.slice(0, 5).map((d) => {
        const ranges = (requestedPeriodObj ? d.periodAvailableRanges : d.availableRanges)
          .map((r) => `${r.start} às ${r.end}`)
          .join(", ");
        const dayShort = d.weekdayName.replace("-feira", "");
        const dayCap = dayShort.charAt(0).toUpperCase() + dayShort.slice(1);
        return `• ${dayCap} (${formatShortDateBrFromYmd(d.date)}): ${ranges}`;
      });
      message = `Consultei a agenda para ${scopeLabel}${periodSuffix} e encontrei disponibilidade:\n${lines.join("\n")}\nQual dia e horário você prefere?`;
    } else if (requestedPeriodObj) {
      const alternativeDays = daySummaries.filter((d) => d.availableRanges.length > 0);
      if (alternativeDays.length > 0) {
        const lines = alternativeDays.slice(0, 4).map((d) => {
          const ranges = d.availableRanges.map((r) => `${r.start} às ${r.end}`).join(", ");
          const dayShort = d.weekdayName.replace("-feira", "");
          return `• ${dayShort} (${formatShortDateBrFromYmd(d.date)}): ${ranges}`;
        });
        message = `Para ${scopeLabel}${periodSuffix}, não há vagas disponíveis nesse turno. Porém, há horários livres em outros turnos:\n${lines.join("\n")}\nAlgum desses atende você?`;
      } else {
        message = `Para ${scopeLabel}, a agenda já está totalmente preenchida nesses dias. Gostaria de verificar a semana seguinte?`;
      }
    } else {
      message = `Para ${scopeLabel}, não encontrei horários disponíveis no momento. Gostaria de consultar outra semana?`;
    }

    return {
      date: primary.date,
      dateFormatted: primary.dateFormatted,
      weekdayName: primary.weekdayName,
      timezone: TIMEZONE,
      slotMinutes,
      requestedTime: null,
      requestedTimeAvailable: null,
      requestedPeriod: requestedPeriodObj?.label || null,
      requestedPeriodAvailable: matchingDays.length > 0,
      isMultiDay: true,
      days: daySummaries,
      googleCalendarConnected,
      googleCalendarAccountEmail,
      googleCalendarError,
      busySlots: primary.busySlots,
      availableRanges: primary.availableRanges,
      suggestedTimes: matchingDays.flatMap((d) => d.suggestedTimes).slice(0, 12),
      message
    };
  }

  // Caso dia único
  const single = daySummaries[0];
  const { date: targetYmd, dateFormatted, weekdayName, availableRanges, periodAvailableRanges, busySlots } = single;

  // Só avalia horário pontual se não for intervalo explícito ("das 14h às 17h")
  const requestedTimeParsed =
    !hasExplicitRange && params.rawText ? parseTimeFromText(params.rawText) : null;
  let requestedTime: string | null = null;
  let requestedTimeAvailable: boolean | null = null;

  if (requestedTimeParsed) {
    const hh = String(requestedTimeParsed.hours).padStart(2, "0");
    const mm = String(requestedTimeParsed.minutes).padStart(2, "0");
    requestedTime = `${hh}:${mm}`;
    const reqStartMs = new Date(`${targetYmd}T${hh}:${mm}:00${TZ_OFFSET}`).getTime();
    const reqEndMs = reqStartMs + stepMs;
    if (reqStartMs <= nowMs) {
      requestedTimeAvailable = false;
    } else {
      requestedTimeAvailable = !busyIntervalsAll.some((b) =>
        intervalsOverlap(reqStartMs, reqEndMs, b.startMs, b.endMs)
      );
    }
  }

  const allRangesText = availableRanges.map((r) => `${r.start} às ${r.end}`).join(", ");
  const periodRangesText = periodAvailableRanges.map((r) => `${r.start} às ${r.end}`).join(", ");
  const requestedPeriodAvailable = requestedPeriodObj ? periodAvailableRanges.length > 0 : null;

  let message: string;
  if (requestedTime !== null) {
    if (requestedTimeAvailable) {
      message = availableRanges.length
        ? `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) está disponível! Também há horários livres das ${allRangesText}. Gostaria de confirmar às ${requestedTime}?`
        : `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) está disponível! Gostaria de confirmar?`;
    } else if (availableRanges.length) {
      message = `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) não está disponível. Os horários livres nesse dia são: ${allRangesText}. Qual horário você prefere?`;
    } else {
      message = `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) não está disponível e não há outras vagas livres nessa data. Gostaria de verificar outro dia?`;
    }
  } else if (requestedPeriodObj) {
    if (periodAvailableRanges.length) {
      const sampleTimes = single.suggestedTimes.slice(0, 6).join(", ");
      message = `Para ${dateFormatted} (${weekdayName}), no ${requestedPeriodObj.label}, temos disponibilidade nos horários: ${periodRangesText} (por exemplo: ${sampleTimes}). Qual horário você prefere?`;
    } else if (availableRanges.length) {
      message = `No ${requestedPeriodObj.label} em ${dateFormatted} (${weekdayName}) não há horários disponíveis. Porém, nesse mesmo dia ainda temos vagas em: ${allRangesText}. Algum desses atende você?`;
    } else {
      message = `No ${requestedPeriodObj.label} em ${dateFormatted} (${weekdayName}) não há horários disponíveis e a agenda desse dia já está completa. Gostaria de consultar outra data?`;
    }
  } else if (availableRanges.length) {
    const sampleTimes = single.suggestedTimes.slice(0, 6).join(", ");
    message = `Para ${dateFormatted} (${weekdayName}), temos disponibilidade nos intervalos: ${allRangesText} (por exemplo: ${sampleTimes}). Qual horário fica melhor para você?`;
  } else {
    message = `Para ${dateFormatted} (${weekdayName}), não há horários disponíveis no momento. Gostaria de consultar outra data?`;
  }

  return {
    date: targetYmd,
    dateFormatted,
    weekdayName,
    timezone: TIMEZONE,
    slotMinutes,
    requestedTime,
    requestedTimeAvailable,
    requestedPeriod: requestedPeriodObj?.label || null,
    requestedPeriodAvailable,
    isMultiDay: false,
    days: daySummaries,
    googleCalendarConnected,
    googleCalendarAccountEmail,
    googleCalendarError,
    busySlots,
    availableRanges: requestedPeriodObj ? periodAvailableRanges : availableRanges,
    suggestedTimes: single.suggestedTimes,
    message
  };
}
