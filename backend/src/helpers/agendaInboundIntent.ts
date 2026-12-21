/**
 * Detecta perguntas inbound sobre disponibilidade de agenda / calendário
 * para garantir que o agente consulte o Google Calendar + CRM em vez de responder sem checar.
 */

import { userExpressesSoftDeclineOrDeferral } from "./assistantUserDeclineIntent";
import { userMessageLooksLikeInventoryQuery } from "./inventoryInboundIntent";
import {
  bodyLooksLikeDateOrPeriodReply,
  looksLikePricingOrOffTopicVersusDateQuestion
} from "./agentAttendanceFlowMemory";

/**
 * Retorna true quando a mensagem do cliente pede consulta ao calendário / disponibilidade
 * (ex.: "tem horário?", "checa a agenda", "quais horários amanhã?", "quero agendar sexta").
 */
export function userMessageLooksLikeAgendaQuery(body: string): boolean {
  const raw = String(body || "").trim();
  if (!raw || raw.length < 3) return false;
  if (userExpressesSoftDeclineOrDeferral(raw)) return false;
  if (looksLikePricingOrOffTopicVersusDateQuestion(raw)) return false;
  if (userMessageLooksLikeInventoryQuery(raw)) return false;

  const t = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

  if (
    /\b(consultar|checar|ver|verificar|olhar|confere|conferir|abre|abrir)\b.{0,28}\b(agenda|calendario|horarios?|vagas?|disponibilidade|agendamentos?)\b/.test(
      t
    )
  ) {
    return true;
  }

  if (
    /\b(tem|ha|existe|quais|qual|mostrar|mostra|passa)\b.{0,35}\b(horario|horarios|vaga|vagas|disponibilidade|dia\s+livre|dias\s+livres|agendamento|agendamentos|ocupado|ocupados)\b/.test(
      t
    )
  ) {
    return true;
  }

  if (/\bdisponibilidade\b/.test(t) && /\b(agenda|horario|dia|semana|hoje|amanha|demonstracao|reuniao)\b/.test(t)) {
    return true;
  }

  if (
    /\b(quando\s+(pode|tem|consegue|fica\s+bom)|que\s+horas?\s+(tem|pode|consegue)|qual\s+horario)\b/.test(
      t
    )
  ) {
    return true;
  }

  // Pedido de agendamento/demonstração mencionando data ou turno ("quero agendar amanhã à tarde")
  if (
    /\b(agendar|marcar|demonstracao|reuniao|visita)\b/.test(t) &&
    bodyLooksLikeDateOrPeriodReply(raw)
  ) {
    return true;
  }

  return false;
}
