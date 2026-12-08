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

export interface AgendaAvailabilityResult {
  date: string;
  dateFormatted: string;
  weekdayName: string;
  timezone: string;
  slotMinutes: number;
  requestedTime?: string | null;
  requestedTimeAvailable?: boolean | null;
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

function formatWeekdayBr(ymd: string): string {
  const noon = new Date(`${ymd}T12:00:00${TZ_OFFSET}`);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIMEZONE,
    weekday: "long"
  }).format(noon);
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const base = new Date(`${ymd}T12:00:00${TZ_OFFSET}`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return formatYmdInTz(base);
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
  slotMinutes?: unknown
): Promise<CombinedConflictResult> {
  const dur = normalizeSlotMinutes(slotMinutes, 30);
  const crmConflict = await findConflictingScheduleSlot(companyId, at, dur);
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

  try {
    const gcal = await listGoogleCalendarEventsForCompany({
      companyId,
      timeMin: searchMin,
      timeMax: searchMax,
      maxResults: 50
    });
    if (gcal.connected && Array.isArray(gcal.events)) {
      for (const ev of gcal.events) {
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
    const normalized = rawText
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "");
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
    const parsed = parseDateTimeFromText(rawText);
    if (parsed.matched && parsed.date) {
      return formatYmdInTz(parsed.date);
    }
  }

  // Sem data específica: usa hoje se ainda houver pelo menos 1h de expediente, senão amanhã.
  const todayYmd = formatYmdInTz(now);
  const workEndToday = new Date(`${todayYmd}T${String(DEFAULT_WORK_END_HOUR).padStart(2, "0")}:00:00${TZ_OFFSET}`).getTime();
  if (now.getTime() + 60 * 60 * 1000 < workEndToday) {
    return todayYmd;
  }
  return addDaysToYmd(todayYmd, 1);
}

function mergeIntervals(intervals: Array<{ startMs: number; endMs: number }>): Array<{ startMs: number; endMs: number }> {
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

/**
 * Consulta a disponibilidade real da agenda (CRM Schedule + Google Calendário) para uma data.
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
  const workStartHour = normalizeWorkHour(params.workStartHour, DEFAULT_WORK_START_HOUR);
  const rawWorkEnd = normalizeWorkHour(params.workEndHour, DEFAULT_WORK_END_HOUR);
  const workEndHour = rawWorkEnd > workStartHour ? rawWorkEnd : DEFAULT_WORK_END_HOUR;

  const targetYmd = resolveTargetYmd(params.targetDate, params.rawText, now);
  const dateFormatted = formatDateBrFromYmd(targetYmd);
  const weekdayName = formatWeekdayBr(targetYmd);

  const dayStartMs = new Date(`${targetYmd}T00:00:00${TZ_OFFSET}`).getTime();
  const dayEndMs = new Date(`${targetYmd}T23:59:59.999${TZ_OFFSET}`).getTime();
  const workStartMs = new Date(
    `${targetYmd}T${String(workStartHour).padStart(2, "0")}:00:00${TZ_OFFSET}`
  ).getTime();
  const workEndMs = new Date(
    `${targetYmd}T${String(workEndHour).padStart(2, "0")}:00:00${TZ_OFFSET}`
  ).getTime();

  const busyIntervals: BusyInterval[] = [];

  // 1. Compromissos ativos no CRM (Schedule)
  try {
    const rows = await Schedule.findAll({
      where: {
        companyId: params.companyId,
        status: { [Op.in]: ACTIVE_STATUSES },
        sendAt: {
          [Op.gte]: new Date(dayStartMs - 12 * 60 * 60 * 1000),
          [Op.lte]: new Date(dayEndMs)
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
      if (intervalsOverlap(startMs, endMs, workStartMs, workEndMs)) {
        busyIntervals.push({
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

  // 2. Eventos reais no Google Calendário
  let googleCalendarConnected = false;
  let googleCalendarAccountEmail: string | null = null;
  let googleCalendarError: string | null = null;

  try {
    const gcal = await listGoogleCalendarEventsForCompany({
      companyId: params.companyId,
      timeMin: new Date(dayStartMs - 24 * 60 * 60 * 1000).toISOString(),
      timeMax: new Date(dayEndMs).toISOString(),
      maxResults: 100
    });
    googleCalendarConnected = gcal.connected;
    googleCalendarAccountEmail = gcal.accountEmail || null;

    if (gcal.connected && Array.isArray(gcal.events)) {
      for (const ev of gcal.events) {
        const interval = parseGoogleEventInterval(ev);
        if (!interval) continue;
        if (intervalsOverlap(interval.startMs, interval.endMs, workStartMs, workEndMs)) {
          busyIntervals.push(interval);
        }
      }
    }
  } catch (err: any) {
    googleCalendarError = err?.message || "Erro ao consultar Google Agenda";
    logger.warn(
      `[AgendaAvailability] Erro ao consultar Google Calendar company=${params.companyId}: ${googleCalendarError}`
    );
  }

  // Se for hoje, não oferecer horários que já passaram
  const effectiveStartMs = Math.max(workStartMs, now.getTime());
  const clippedBusy = mergeIntervals(
    busyIntervals
      .map((b) => ({
        startMs: Math.max(b.startMs, effectiveStartMs),
        endMs: Math.min(b.endMs, workEndMs)
      }))
      .filter((b) => b.endMs > b.startMs)
  );

  // Calcula janelas livres entre blocos ocupados
  const availableRangesRaw: Array<{ startMs: number; endMs: number }> = [];
  if (effectiveStartMs < workEndMs) {
    let cursor = effectiveStartMs;
    // Arredonda cursor para o próximo múltiplo de slotMinutes se for hoje
    if (effectiveStartMs > workStartMs) {
      const stepMs = slotMinutes * 60 * 1000;
      const offsetFromWorkStart = effectiveStartMs - workStartMs;
      const remainder = offsetFromWorkStart % stepMs;
      if (remainder > 0) {
        cursor = effectiveStartMs + (stepMs - remainder);
      }
    }

    for (const busy of clippedBusy) {
      if (busy.startMs > cursor && busy.startMs - cursor >= slotMinutes * 60 * 1000) {
        availableRangesRaw.push({ startMs: cursor, endMs: busy.startMs });
      }
      if (busy.endMs > cursor) {
        cursor = Math.max(cursor, busy.endMs);
      }
    }
    if (workEndMs - cursor >= slotMinutes * 60 * 1000) {
      availableRangesRaw.push({ startMs: cursor, endMs: workEndMs });
    }
  }

  const availableRanges: AgendaAvailabilitySlot[] = availableRangesRaw.map((r) => ({
    start: formatHmInTz(r.startMs),
    end: formatHmInTz(r.endMs)
  }));

  const suggestedTimes: string[] = [];
  const stepMs = slotMinutes * 60 * 1000;
  for (const r of availableRangesRaw) {
    for (let t = r.startMs; t + stepMs <= r.endMs; t += stepMs) {
      suggestedTimes.push(formatHmInTz(t));
      if (suggestedTimes.length >= 12) break;
    }
    if (suggestedTimes.length >= 12) break;
  }

  // Verifica se o cliente pediu um horário específico no texto
  const requestedTimeParsed = params.rawText ? parseTimeFromText(params.rawText) : null;
  let requestedTime: string | null = null;
  let requestedTimeAvailable: boolean | null = null;

  if (requestedTimeParsed) {
    const hh = String(requestedTimeParsed.hours).padStart(2, "0");
    const mm = String(requestedTimeParsed.minutes).padStart(2, "0");
    requestedTime = `${hh}:${mm}`;
    const reqStartMs = new Date(`${targetYmd}T${hh}:${mm}:00${TZ_OFFSET}`).getTime();
    const reqEndMs = reqStartMs + stepMs;
    if (reqStartMs <= now.getTime()) {
      requestedTimeAvailable = false;
    } else {
      requestedTimeAvailable = !busyIntervals.some((b) =>
        intervalsOverlap(reqStartMs, reqEndMs, b.startMs, b.endMs)
      );
    }
  }

  const busyFormatted = mergeIntervals(
    busyIntervals
      .map((b) => ({
        startMs: Math.max(b.startMs, workStartMs),
        endMs: Math.min(b.endMs, workEndMs)
      }))
      .filter((b) => b.endMs > b.startMs)
  );

  const busySlots = busyFormatted.map((b) => ({
    start: formatHmInTz(b.startMs),
    end: formatHmInTz(b.endMs),
    source: (busyIntervals.find((orig) =>
      intervalsOverlap(orig.startMs, orig.endMs, b.startMs, b.endMs)
    )?.source || "crm") as "crm" | "google_calendar"
  }));

  const rangesText = availableRanges.map((r) => `${r.start} às ${r.end}`).join(", ");

  let message: string;
  if (requestedTime !== null) {
    if (requestedTimeAvailable) {
      message = availableRanges.length
        ? `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) está disponível! Também há horários livres das ${rangesText}. Gostaria de confirmar às ${requestedTime}?`
        : `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) está disponível! Gostaria de confirmar?`;
    } else if (availableRanges.length) {
      message = `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) não está disponível. Os horários livres nesse dia são: ${rangesText}. Qual horário você prefere?`;
    } else {
      message = `O horário das ${requestedTime} em ${dateFormatted} (${weekdayName}) não está disponível e não há outras vagas livres nessa data. Gostaria de verificar outro dia?`;
    }
  } else if (availableRanges.length) {
    const sampleTimes = suggestedTimes.slice(0, 6).join(", ");
    message = `Para ${dateFormatted} (${weekdayName}), temos disponibilidade nos intervalos: ${rangesText} (por exemplo: ${sampleTimes}). Qual horário fica melhor para você?`;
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
    googleCalendarConnected,
    googleCalendarAccountEmail,
    googleCalendarError,
    busySlots,
    availableRanges,
    suggestedTimes,
    message
  };
}
