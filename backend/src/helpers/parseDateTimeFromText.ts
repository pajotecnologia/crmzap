/**
 * Interpretação de data/hora em texto livre (PT-BR) — usado em fluxo de agendamento e ações inteligentes.
 */

export function parseTimeFromText(text: string): { hours: number; minutes: number } | null {
  const t = String(text || "").toLowerCase();
  const explicit =
    t.match(/(?:\b[aà]s?\s*)(\d{1,2})(?:[:h\.](\d{2}))?\s*(?:h|hs|horas)?\b/) ||
    t.match(/\b(\d{1,2})[:\.](\d{2})\b/) ||
    t.match(/\b(\d{1,2})\s*h(?:s|oras)?\b/);
  if (!explicit) return null;
  const hours = parseInt(explicit[1], 10);
  const minutes = explicit[2] ? parseInt(explicit[2], 10) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

export function parseImplicitPeriodTimeFromText(text: string): { hours: number; minutes: number } | null {
  const t = String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (!t.trim()) return null;
  if (/\b(depois\s+do\s+almoco|apos\s+o\s+almoco|pos\s+almoco)\b/.test(t)) {
    return { hours: 14, minutes: 0 };
  }
  if (/\b(fim\s+da\s+manha|final\s+da\s+manha|antes\s+do\s+almoco)\b/.test(t)) {
    return { hours: 11, minutes: 0 };
  }
  if (/\b(de\s+manha|pela\s+manha|manha|cedinho|cedo)\b/.test(t)) {
    return { hours: 9, minutes: 0 };
  }
  if (/\b(a\s+tarde|de\s+tarde|pela\s+tarde|tardezinha)\b/.test(t)) {
    return { hours: 15, minutes: 0 };
  }
  if (/\b(fim\s+da\s+tarde|final\s+da\s+tarde)\b/.test(t)) {
    return { hours: 17, minutes: 0 };
  }
  if (/\b(a\s+noite|de\s+noite|pela\s+noite|noitinha)\b/.test(t)) {
    return { hours: 19, minutes: 0 };
  }
  return null;
}

const SP_TZ = "America/Sao_Paulo";
const SP_OFFSET = "-03:00";

function getNowPartsInSaoPaulo(now = new Date()): {
  year: number;
  month: number;
  day: number;
  dow: number;
} {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: SP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  const [y, m, d] = ymd.split("-").map((n) => parseInt(n, 10));
  const noon = new Date(`${ymd}T12:00:00${SP_OFFSET}`);
  return {
    year: y,
    month: m,
    day: d,
    dow: noon.getUTCDay()
  };
}

function buildSaoPauloDate(
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number
): Date {
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00${SP_OFFSET}`;
  return new Date(iso);
}

export function getSaoPauloParts(date: Date): {
  ymd: string;
  hhmm: string;
  hours: number;
  minutes: number;
} {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: SP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: SP_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
  const [hStr, mStr] = hhmm.split(":");
  return {
    ymd,
    hhmm,
    hours: parseInt(hStr || "0", 10),
    minutes: parseInt(mStr || "0", 10)
  };
}

/**
 * Combina o dia (em America/Sao_Paulo) de `dateSource` com o horário (em America/Sao_Paulo) de `timeSource`.
 */
export function combineSaoPauloDateAndTime(dateSource: Date, timeSource: Date): Date {
  const { ymd } = getSaoPauloParts(dateSource);
  const { hhmm } = getSaoPauloParts(timeSource);
  return new Date(`${ymd}T${hhmm}:00${SP_OFFSET}`);
}

/**
 * Converte ISO string (com ou sem offset), Date ou texto livre em Date interpretando
 * strings sem timezone no fuso America/Sao_Paulo (-03:00).
 */
export function parseIsoOrFormattedDateInSaoPaulo(value: unknown): {
  date: Date;
  hasExplicitDate: boolean;
  hasExplicitTime: boolean;
} | null {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return { date: value, hasExplicitDate: true, hasExplicitTime: true };
  }
  const raw = String(value || "").trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const d = new Date(`${raw}T09:00:00${SP_OFFSET}`);
    return isNaN(d.getTime())
      ? null
      : { date: d, hasExplicitDate: true, hasExplicitTime: false };
  }

  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?$/.test(raw)) {
    const d = new Date(`${raw.replace(" ", "T")}${SP_OFFSET}`);
    return isNaN(d.getTime())
      ? null
      : { date: d, hasExplicitDate: true, hasExplicitTime: true };
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) {
    const d = new Date(raw);
    return isNaN(d.getTime())
      ? null
      : { date: d, hasExplicitDate: true, hasExplicitTime: true };
  }

  const parsed = parseDateTimeFromText(raw);
  if (parsed.matched && parsed.date) {
    return {
      date: parsed.date,
      hasExplicitDate: parsed.hasExplicitDate,
      hasExplicitTime: parsed.hasExplicitTime
    };
  }
  return null;
}

export function parseDateTimeFromText(text: string): {
  date: Date | null;
  matched: boolean;
  hasExplicitDate: boolean;
  hasExplicitTime: boolean;
} {
  const t = String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (!t.trim()) {
    return { date: null, matched: false, hasExplicitDate: false, hasExplicitTime: false };
  }

  const nowSp = getNowPartsInSaoPaulo();
  let year = nowSp.year;
  let month = nowSp.month;
  let day = nowSp.day;
  let foundDate = false;

  const dateMatch = t.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  const dayOnlyMatch = !dateMatch ? t.match(/\bdia\s+(\d{1,2})\b/) : null;
  if (dateMatch) {
    day = parseInt(dateMatch[1], 10);
    month = parseInt(dateMatch[2], 10);
    year = dateMatch[3] ? parseInt(dateMatch[3], 10) : nowSp.year;
    if (year < 100) year += 2000;
    foundDate = true;
  } else if (dayOnlyMatch) {
    const parsedDay = parseInt(dayOnlyMatch[1], 10);
    if (parsedDay >= 1 && parsedDay <= 31) {
      day = parsedDay;
      if (day < nowSp.day) {
        const nextMonthBase = new Date(Date.UTC(nowSp.year, nowSp.month, 1, 15, 0, 0));
        const nm = getNowPartsInSaoPaulo(nextMonthBase);
        month = nm.month;
        year = nm.year;
      }
      foundDate = true;
    }
  } else if (/\b(hoje)\b/.test(t)) {
    foundDate = true;
  } else if (/\b(amanha)\b/.test(t)) {
    const tomorrow = new Date(
      Date.UTC(nowSp.year, nowSp.month - 1, nowSp.day + 1, 15, 0, 0)
    );
    const tSp = getNowPartsInSaoPaulo(tomorrow);
    day = tSp.day;
    month = tSp.month;
    year = tSp.year;
    foundDate = true;
  } else {
    const weekMap: Record<string, number> = {
      domingo: 0,
      segunda: 1,
      "segunda-feira": 1,
      terca: 2,
      "terca-feira": 2,
      quarta: 3,
      "quarta-feira": 3,
      quinta: 4,
      "quinta-feira": 4,
      sexta: 5,
      "sexta-feira": 5,
      sabado: 6
    };
    const weekdayMatch = Object.keys(weekMap).find(k => new RegExp(`\\b${k}\\b`).test(t));
    if (weekdayMatch) {
      const targetDow = weekMap[weekdayMatch];
      const currentDow = nowSp.dow;
      let delta = (targetDow - currentDow + 7) % 7;
      if (delta === 0) delta = 7;
      const nextUtc = new Date(
        Date.UTC(nowSp.year, nowSp.month - 1, nowSp.day + delta, 15, 0, 0)
      );
      const nSp = getNowPartsInSaoPaulo(nextUtc);
      day = nSp.day;
      month = nSp.month;
      year = nSp.year;
      foundDate = true;
    }
  }

  const parsedTime = parseTimeFromText(t) || parseImplicitPeriodTimeFromText(t);
  const hasExplicitTime = parsedTime !== null;
  const hasExplicitDate = foundDate;

  /** Só horário (ex.: "às 15h", "14:30") — assume o dia de hoje em America/Sao_Paulo. */
  if (!foundDate) {
    if (parsedTime) {
      day = nowSp.day;
      month = nowSp.month;
      year = nowSp.year;
      foundDate = true;
    }
  }

  if (!foundDate) {
    return { date: null, matched: false, hasExplicitDate: false, hasExplicitTime: false };
  }
  const hours = parsedTime?.hours ?? 9;
  const minutes = parsedTime?.minutes ?? 0;
  const dt = buildSaoPauloDate(year, month, day, hours, minutes);
  return {
    date: isNaN(dt.getTime()) ? null : dt,
    matched: !isNaN(dt.getTime()),
    hasExplicitDate,
    hasExplicitTime
  };
}
