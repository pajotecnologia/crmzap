import Ticket from "../models/Ticket";

/** Ticket já assumido por humano (ex.: após Aceitar) — não reativar IA na próxima mensagem. */
export function isHumanAttendantTicket(ticket: Pick<Ticket, "userId" | "isBot">): boolean {
  const uid = Number(ticket.userId);
  return uid > 0 && ticket.isBot === false;
}

export interface HumanTransferHandoffMeta {
  transferredAt: string;
  queueId: number | null;
  userId: number | null;
}

function normalizeTicketWebhookObject(raw: unknown): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? { ...parsed } : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? { ...(raw as Record<string, any>) } : {};
}

/**
 * Grava marca durável de transferência do agente para fila/atendente humano em dataWebhook,
 * preservando apenas o estado seguro para impedir que a IA reassuma o ticket nas próximas mensagens.
 */
export function buildHumanTransferTicketDataWebhook(
  currentDataWebhook: unknown,
  meta: { queueId?: number | null; userId?: number | null }
): Record<string, any> {
  const prev = normalizeTicketWebhookObject(currentDataWebhook);
  const qid =
    meta.queueId != null && Number.isFinite(Number(meta.queueId)) && Number(meta.queueId) > 0
      ? Number(meta.queueId)
      : null;
  const uid =
    meta.userId != null && Number.isFinite(Number(meta.userId)) && Number(meta.userId) > 0
      ? Number(meta.userId)
      : null;
  const agentState =
    prev.agentState && typeof prev.agentState === "object" ? { ...prev.agentState } : {};
  delete agentState.pendingIntents;
  const humanTransferHandoff: HumanTransferHandoffMeta = {
    transferredAt: new Date().toISOString(),
    queueId: qid,
    userId: uid
  };
  return {
    ...(Object.keys(agentState).length ? { agentState } : {}),
    humanTransferHandoff
  };
}

/** Remove a trava de transferência humana (ex.: quando um ticket fechado é reaberto). */
export function clearHumanTransferTicketDataWebhook(
  currentDataWebhook: unknown
): Record<string, any> | null {
  const prev = normalizeTicketWebhookObject(currentDataWebhook);
  if (!Object.prototype.hasOwnProperty.call(prev, "humanTransferHandoff")) {
    return Object.keys(prev).length ? prev : null;
  }
  delete prev.humanTransferHandoff;
  return Object.keys(prev).length ? prev : null;
}

/** Retorna true quando o ticket foi transferido pela IA para atendimento humano e ainda aguarda/está com humano. */
export function isTicketTransferredToHuman(
  ticket: Pick<Ticket, "dataWebhook"> | { dataWebhook?: unknown } | null | undefined
): boolean {
  if (!ticket) return false;
  const dw = normalizeTicketWebhookObject((ticket as any).dataWebhook);
  return Boolean(dw.humanTransferHandoff && typeof dw.humanTransferHandoff === "object");
}

/**
 * Aceite manual (botão Aceitar): pending → open/group com atendente.
 * Também cobre payload explícito com isBot=false do frontend.
 */
export function isManualTicketAccept(params: {
  status?: string;
  userId?: number | null;
  oldStatus: string;
  oldUserId?: number | null;
  explicitIsBot?: boolean;
}): boolean {
  const uid = Number(params.userId);
  if (!uid || uid <= 0) return false;

  const nextStatus = String(params.status || "");
  if (nextStatus !== "open" && nextStatus !== "group") return false;

  if (params.explicitIsBot === false) return true;

  if (params.oldStatus !== "pending") return false;

  return params.oldUserId == null || Number(params.oldUserId) !== uid;
}

export function humanAcceptTicketFlags(): {
  isBot: false;
  useIntegration: false;
  integrationId: null;
} {
  return {
    isBot: false,
    useIntegration: false,
    integrationId: null
  };
}

/** Ticket com agente/integração ativo nesta conversa (IA ainda responde). */
export function ticketAiAgentIsResponding(
  ticket: Pick<Ticket, "isBot" | "useIntegration">
): boolean {
  return ticket.isBot === true || ticket.useIntegration === true;
}

/**
 * Payload para "Assumir humano" no menu do ticket:
 * desliga IA só neste ticket e atribui o atendente.
 */
export function buildAssumeHumanTicketData(params: {
  userId: number;
  status?: string;
  isGroup?: boolean;
}): {
  status: "open" | "group";
  userId: number;
  isBot: false;
  useIntegration: false;
  integrationId: null;
} {
  const status =
    params.status === "group" || params.isGroup === true ? "group" : "open";
  return {
    status,
    userId: params.userId,
    ...humanAcceptTicketFlags()
  };
}
