import { normalizeTicketDataWebhook } from "../services/AgentProactiveServices/agentProactiveTicketState";

export type QueueFollowUpTriggerMode = "on_enter" | "after_hours";

export interface QueueFollowUpConfig {
  followUpEnabled: boolean;
  followUpPromptId: number | null;
  followUpTriggerMode: QueueFollowUpTriggerMode;
  followUpDelayHours: number;
  followUpMaxAttempts: number;
  followUpInstructions: string | null;
}

export interface TicketQueueFollowUpState {
  queueId: number;
  enteredAt: string;
  attempts: number;
  lastSentAt?: string;
  lastInboundAt?: string;
  processingUntil?: string;
}

export interface QueueFollowUpReadinessResult {
  ready: boolean;
  reason?:
    | "disabled"
    | "queue_mismatch"
    | "ticket_closed"
    | "group_ticket"
    | "bot_disabled"
    | "human_assigned"
    | "missing_state"
    | "max_attempts_reached"
    | "locked"
    | "customer_replied"
    | "waiting_delay";
  attemptNumber?: number;
  dueAtMs?: number;
}

export function normalizeQueueFollowUpTriggerMode(value: unknown): QueueFollowUpTriggerMode {
  return String(value || "").trim() === "on_enter" ? "on_enter" : "after_hours";
}

export function normalizeQueueFollowUpFields(
  input: Record<string, any> | null | undefined
): QueueFollowUpConfig {
  const src = input || {};
  const enabled =
    src.followUpEnabled === true ||
    src.followUpEnabled === "true" ||
    src.followUpEnabled === 1;

  const rawPromptId = src.followUpPromptId;
  const parsedPromptId =
    rawPromptId !== null && rawPromptId !== undefined && String(rawPromptId).trim() !== ""
      ? Number(rawPromptId)
      : NaN;
  const followUpPromptId =
    Number.isFinite(parsedPromptId) && parsedPromptId > 0 ? Math.trunc(parsedPromptId) : null;

  const rawDelay = Number(src.followUpDelayHours);
  const followUpDelayHours =
    Number.isFinite(rawDelay) && rawDelay > 0
      ? Math.min(720, Math.max(0.05, Number(rawDelay.toFixed(2))))
      : 24;

  const rawMax = Number(src.followUpMaxAttempts);
  const followUpMaxAttempts =
    Number.isFinite(rawMax) && rawMax >= 1
      ? Math.min(10, Math.max(1, Math.trunc(rawMax)))
      : 1;

  const rawInstructions =
    typeof src.followUpInstructions === "string" ? src.followUpInstructions.trim() : "";

  return {
    followUpEnabled: enabled,
    followUpPromptId,
    followUpTriggerMode: normalizeQueueFollowUpTriggerMode(src.followUpTriggerMode),
    followUpDelayHours,
    followUpMaxAttempts,
    followUpInstructions: rawInstructions || null
  };
}

export function readTicketQueueFollowUpState(
  dataWebhook: unknown
): TicketQueueFollowUpState | null {
  const dw = normalizeTicketDataWebhook(dataWebhook) as Record<string, any>;
  const raw = dw?.queueFollowUp;
  if (!raw || typeof raw !== "object") return null;
  const queueId = Number(raw.queueId);
  if (!Number.isFinite(queueId) || queueId <= 0) return null;
  const enteredAt =
    typeof raw.enteredAt === "string" && !Number.isNaN(Date.parse(raw.enteredAt))
      ? raw.enteredAt
      : new Date().toISOString();
  const attempts = Number.isFinite(Number(raw.attempts))
    ? Math.max(0, Math.trunc(Number(raw.attempts)))
    : 0;
  return {
    queueId,
    enteredAt,
    attempts,
    ...(typeof raw.lastSentAt === "string" ? { lastSentAt: raw.lastSentAt } : {}),
    ...(typeof raw.lastInboundAt === "string" ? { lastInboundAt: raw.lastInboundAt } : {}),
    ...(typeof raw.processingUntil === "string"
      ? { processingUntil: raw.processingUntil }
      : {})
  };
}

export function mergeTicketQueueFollowUpState(
  dataWebhook: unknown,
  nextState: TicketQueueFollowUpState | null
): Record<string, any> {
  const dw = normalizeTicketDataWebhook(dataWebhook) as Record<string, any>;
  const out: Record<string, any> = { ...dw };
  if (nextState) {
    out.queueFollowUp = nextState;
  } else {
    delete out.queueFollowUp;
  }
  return out;
}

function toTimestampMs(value?: string | Date | null): number | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : Date.parse(String(value));
  return Number.isFinite(ms) ? ms : null;
}

export function evaluateQueueFollowUpReadiness(params: {
  ticket: {
    queueId?: number | null;
    status?: string;
    isGroup?: boolean;
    userId?: number | null;
    isBot?: boolean | null;
    dataWebhook?: unknown;
    contact?: { disableBot?: boolean } | null;
  };
  queue: {
    id: number;
    followUpEnabled?: boolean;
    followUpTriggerMode?: string;
    followUpDelayHours?: number;
    followUpMaxAttempts?: number;
  };
  lastCustomerMessageAt?: Date | string | null;
  now?: Date;
}): QueueFollowUpReadinessResult {
  const { ticket, queue, lastCustomerMessageAt } = params;
  const nowMs = (params.now || new Date()).getTime();
  const cfg = normalizeQueueFollowUpFields(queue as any);

  if (!cfg.followUpEnabled) {
    return { ready: false, reason: "disabled" };
  }
  if (Number(ticket.queueId) !== Number(queue.id)) {
    return { ready: false, reason: "queue_mismatch" };
  }
  if (ticket.status === "closed") {
    return { ready: false, reason: "ticket_closed" };
  }
  if (ticket.isGroup) {
    return { ready: false, reason: "group_ticket" };
  }
  if (ticket.contact?.disableBot || ticket.isBot === false) {
    return { ready: false, reason: "bot_disabled" };
  }
  if (ticket.userId != null && Number(ticket.userId) > 0) {
    return { ready: false, reason: "human_assigned" };
  }

  const state = readTicketQueueFollowUpState(ticket.dataWebhook);
  if (!state || Number(state.queueId) !== Number(queue.id)) {
    return { ready: false, reason: "missing_state" };
  }

  const lockMs = toTimestampMs(state.processingUntil);
  if (lockMs != null && lockMs > nowMs) {
    return { ready: false, reason: "locked" };
  }

  if (state.attempts >= cfg.followUpMaxAttempts) {
    return { ready: false, reason: "max_attempts_reached" };
  }

  const enteredMs = toTimestampMs(state.enteredAt) ?? nowMs;
  const lastSentMs = toTimestampMs(state.lastSentAt);
  const stateInMs = toTimestampMs(state.lastInboundAt);
  const queryInMs = toTimestampMs(lastCustomerMessageAt);
  const lastInMs =
    stateInMs != null && queryInMs != null
      ? Math.max(stateInMs, queryInMs)
      : stateInMs ?? queryInMs;

  if (state.attempts > 0 && lastSentMs != null && lastInMs != null && lastInMs > lastSentMs) {
    return { ready: false, reason: "customer_replied" };
  }

  if (state.attempts === 0 && cfg.followUpTriggerMode === "on_enter") {
    return { ready: true, attemptNumber: 1 };
  }

  const baseMs =
    state.attempts === 0
      ? lastInMs != null && lastInMs > enteredMs
        ? lastInMs
        : enteredMs
      : lastSentMs ?? enteredMs;

  const dueAtMs = baseMs + cfg.followUpDelayHours * 3600 * 1000;
  if (nowMs >= dueAtMs) {
    return { ready: true, attemptNumber: state.attempts + 1 };
  }

  return { ready: false, reason: "waiting_delay", dueAtMs };
}
