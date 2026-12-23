/**
 * Detecta oferta de agendamento pelo agente e pedidos/data do cliente (PT-BR).
 */

import { parseDateTimeFromText, parseTimeFromText } from "./parseDateTimeFromText";
import { userExpressesSoftDeclineOrDeferral } from "./assistantUserDeclineIntent";

function stripDiacritics(text: string): string {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function normalizeTriggerText(text: string): string {
  return stripDiacritics(text).replace(/\s+/g, " ").trim();
}

export function triggerPatternMatches(text: string, pattern: string): boolean {
  const p = String(pattern || "").trim();
  if (!p) return false;
  if (p.startsWith("/") && p.endsWith("/") && p.length > 2) {
    try {
      return new RegExp(p.slice(1, -1), "i").test(text);
    } catch {
      return false;
    }
  }
  return normalizeTriggerText(text).includes(normalizeTriggerText(p));
}

/** Agente convida ou pergunta data/horário para agendar. */
export function assistantTextImpliesSchedulingOffer(text: string): boolean {
  const raw = String(text || "").trim();
  if (!raw) return false;
  if (/ação:\s*agend/i.test(raw)) return true;

  const t = stripDiacritics(raw);

  const patterns = [
    /\b(gostaria|quer|deseja|posso|podemos|vamos|queria)\s+(de\s+)?(agendar|marcar|reservar|reagendar)\b/,
    /\b(gostaria|quer|deseja|posso|podemos)\s+(de\s+)?confirmar\b.{0,45}\b(horario|hora|dia|data|agendamento|demonstracao|reuniao|visita|as\s+\d{1,2})\b/,
    /\bconfirmar\s+(?:para\s+)?[aà]s?\s*\d{1,2}(?::\d{2}|h)?\b/,
    /\b(vou|irei)\s+(agendar|marcar|reservar|confirmar\s+(o\s+)?horario)\b/,
    /\b(qual|quando)\s+(o\s+)?(melhor\s+)?(dia|hora|horario|data)\b/,
    /\b(prefere\s+que\s+dia|melhor\s+(dia|horario))\b/,
    /\bme\s+(passe|envie|informe)\s+(o\s+)?(dia|horario|data)\b/,
    /\b(consultar|verificar|conferir|checar)\s+(a\s+)?(agenda|disponibilidade)\b/,
    /\brealizar\s+um\s+agendamento\b/,
    /\bmarcar\s+(uma\s+)?(visita|reuniao|consulta|horario)\b/,
    /\breservar\s+(um\s+)?horario\b/
  ];
  return patterns.some((p) => p.test(t));
}

/** Cliente confirma uma oferta de agendamento feita pelo agente ("sim", "gostaria sim", "pode confirmar", "fechado"). */
export function userConfirmsOfferedSchedule(text: string): boolean {
  const raw = String(text || "").replace(/\u200e/g, "").trim();
  if (!raw || raw.length > 80) return false;
  if (userExpressesSoftDeclineOrDeferral(raw)) return false;
  const t = stripDiacritics(raw)
    .replace(/[!.,?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!t || /\bnao\b/.test(t)) return false;
  return /^(?:sim|s|ok|okay|pode|pode\s+ser|pode\s+sim|pode\s+confirmar|pode\s+marcar|pode\s+agendar|pode\s+fazer|claro|claro\s+que\s+sim|com\s+certeza|certo|confirmo|confirma|confirmado|fechado|combinado|beleza|blz|perfeito|isso|isso\s+mesmo|quero|quero\s+sim|gostaria|gostaria\s+sim|sim\s*,?\s*gostaria|sim\s*,?\s*quero|sim\s*,?\s*pode(?:\s+(?:ser|confirmar|marcar|agendar))?|sim\s*,?\s*por\s+favor|por\s+favor|bora|vamos|ta\s+bom|tudo\s+bem|manda\s+ver|show|top)(?:\s+sim|\s+por\s+favor)?$/i.test(
    t
  );
}

/**
 * Extrai data + horário oferecidos/confirmados em mensagem da assistente
 * (ex.: resposta do consultaragenda: "O horário das 14:00 em 23/12/2026... Também há horários livres das 08:00 às 18:00. Gostaria de confirmar às 14:00?"),
 * evitando capturar o fim de janela livre ("às 18:00") no lugar do horário pedido/confirmado.
 */
export function extractConfirmedOfferDateTimeFromAssistant(text: string): {
  matched: boolean;
  date: Date | null;
} {
  const raw = String(text || "").trim();
  if (!raw) return { matched: false, date: null };

  const norm = stripDiacritics(raw);
  const parsedDate = parseDateTimeFromText(raw);

  // Tenta extrair primeiro o horário específico da oferta/confirmação.
  const confirmMatch = norm.match(
    /(?:confirmar|agendar|marcar|reservar|ficar)\s+(?:para\s+)?(?:[a]s?\s*)?(\d{1,2})(?:[:h\.](\d{2}))?\s*(?:h|hs|horas)?\b/i
  );
  const specificSlotMatch = norm.match(
    /o\s+horario\s+(?:d[ao]s?\s*)?(\d{1,2})(?:[:h\.](\d{2}))?\s*(?:h|hs|horas)?\b/i
  );

  let chosenTime: { hours: number; minutes: number } | null = null;
  for (const m of [confirmMatch, specificSlotMatch]) {
    if (!m) continue;
    const h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    if (Number.isFinite(h) && h >= 0 && h <= 23 && Number.isFinite(min) && min >= 0 && min <= 59) {
      chosenTime = { hours: h, minutes: min };
      break;
    }
  }

  if (!chosenTime) {
    // Remove intervalos do tipo "das 08:00 às 18:00" e frases de "horários livres ..." antes de ler hora avulsa.
    const withoutRanges = norm
      .replace(/\bhorarios?\s+livres[^.?!]*/gi, " ")
      .replace(
        /\b(?:das?|de|entre)\s+\d{1,2}(?:[:h\.]\d{2})?\s*(?:h|hs|horas)?\s+(?:[a]s?|e|ate|-)\s+\d{1,2}(?:[:h\.]\d{2})?\s*(?:h|hs|horas)?\b/gi,
        " "
      );
    chosenTime = parseTimeFromText(withoutRanges);
  }

  if (parsedDate.matched && parsedDate.date) {
    if (!chosenTime) return parsedDate;
    const ymd = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(parsedDate.date);
    const iso = `${ymd}T${String(chosenTime.hours).padStart(2, "0")}:${String(
      chosenTime.minutes
    ).padStart(2, "0")}:00-03:00`;
    const d = new Date(iso);
    return { matched: !isNaN(d.getTime()), date: isNaN(d.getTime()) ? null : d };
  }

  return { matched: false, date: null };
}

/** Cliente pede agendamento (com ou sem data na mesma mensagem). */
export function userRequestsScheduling(text: string): boolean {
  const t = stripDiacritics(text).trim();
  if (!t || t.length < 4) return false;
  if (/\b(nao|não)\s+quero\s+agendar\b/.test(t)) return false;
  if (
    /\b(acho\s+que\s+nao|nao\s+quero|pode\s+ser\s+depois|talvez\s+depois|agora\s+nao|sem\s+interesse)\b/.test(
      t
    )
  ) {
    return false;
  }

  const patterns = [
    /\b(quero|preciso|gostaria|posso)\s+(de\s+)?(agendar|marcar|reservar|reagendar)\b/,
    /\b(agendar|marcar|reservar)\s+(uma\s+)?(visita|reuniao|consulta|horario)\b/,
    /\bpode\s+(ser\s+)?(agendar|marcar)\b/,
    /\b(fazer|fazer um)\s+agendamento\b/
  ];
  return patterns.some((p) => p.test(t));
}

export function userMessageMatchesSchedulingTriggers(
  text: string,
  userTriggerPatterns: string[]
): boolean {
  if (!Array.isArray(userTriggerPatterns) || !userTriggerPatterns.length) return false;
  const raw = String(text || "");
  return userTriggerPatterns.some((p) => triggerPatternMatches(raw, String(p || "")));
}

export function userProvidesScheduleDateTime(text: string): {
  matched: boolean;
  date: Date | null;
  hasExplicitDate: boolean;
  hasExplicitTime: boolean;
} {
  const parsed = parseDateTimeFromText(text);
  return {
    matched: parsed.matched,
    date: parsed.date,
    hasExplicitDate: parsed.hasExplicitDate,
    hasExplicitTime: parsed.hasExplicitTime
  };
}

export function scheduleExecutionAuthorized(params: {
  scheduleAuthorized?: unknown;
  date?: unknown;
  customerReply?: unknown;
  lastUserMessage?: unknown;
}): boolean {
  if (params.scheduleAuthorized === true) return true;
  if (params.date instanceof Date && !isNaN(params.date.getTime())) return true;
  const reply = String(params.customerReply ?? params.lastUserMessage ?? "").trim();
  if (reply) {
    const { matched, date } = userProvidesScheduleDateTime(reply);
    if (matched && date) return true;
  }
  return false;
}

/** Cliente pede para remarcar / transferir um agendamento existente para outra data ou horário. */
export function userRequestsRescheduling(text: string): boolean {
  const t = stripDiacritics(text).trim();
  if (!t || t.length < 4) return false;
  const patterns = [
    /\b(remarcar|remarque|remarcacao|reagendar|reagende|reagendamento)\b/,
    /\b(mudar|alterar|trocar|transferir|passar|adiar|antecipar)\b[^.!?]{0,40}\b(agendamento|horario|data|dia|reuniao|demonstracao|visita|consulta|reserva)\b/,
    /\b(agendamento|horario|reuniao|demonstracao|visita|consulta)\b[^.!?]{0,30}\b(outro\s+(dia|horario)|outra\s+data|mudar|trocar|alterar|transferir)\b/
  ];
  return patterns.some((p) => p.test(t));
}

/** Cliente pede para cancelar / desmarcar um agendamento existente. */
export function userRequestsCancelSchedule(text: string): boolean {
  const t = stripDiacritics(text).trim();
  if (!t || t.length < 4) return false;
  if (/\bnao\s+(quero|precisa|preciso)\s+cancelar\b/.test(t)) return false;
  if (userRequestsRescheduling(t)) return false;
  const patterns = [
    /\b(cancelar|cancele|cancelamento|desmarcar|desmarque)\b[^.!?]{0,40}\b(agendamento|horario|data|reuniao|demonstracao|demo|visita|consulta|reserva|compromisso)\b/,
    /\b(agendamento|horario|reuniao|demonstracao|demo|visita|consulta|reserva)\b[^.!?]{0,30}\b(cancelar|cancele|desmarcar|desmarque|excluir|apagar|remover)\b/,
    /^(quero|preciso|gostaria\s+de|pode|favor|pfv)?\s*(cancelar|desmarcar)(\s+(ele|isso|o\s+agendamento|a\s+reuniao|agora|por\s+favor))?[!.?]*$/,
    /\b(nao\s+(vou|posso|consigo)\s+(mais\s+)?(participar|comparecer))\b[^.!?]{0,40}\b(da\s+)?(reuniao|demonstracao|demo|visita|consulta|agendamento)\b/
  ];
  return patterns.some((p) => p.test(t));
}

export function cancelScheduleExecutionAuthorized(params: {
  cancelAuthorized?: unknown;
  customerReply?: unknown;
  lastUserMessage?: unknown;
  userTriggerPatterns?: string[];
}): boolean {
  if (params.cancelAuthorized === true) return true;
  const reply = String(params.customerReply ?? params.lastUserMessage ?? "").trim();
  if (!reply) return false;
  if (userRequestsCancelSchedule(reply)) return true;
  if (
    Array.isArray(params.userTriggerPatterns) &&
    params.userTriggerPatterns.some((p) => triggerPatternMatches(reply, String(p || "")))
  ) {
    return true;
  }
  return false;
}
