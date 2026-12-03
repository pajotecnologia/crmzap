import {
  evaluateQueueFollowUpReadiness,
  mergeTicketQueueFollowUpState,
  normalizeQueueFollowUpFields,
  readTicketQueueFollowUpState
} from "../helpers/queueFollowUpConfig";

describe("queueFollowUpConfig", () => {
  it("normalizes trigger mode, delay hours, and max attempts", () => {
    const onEnter = normalizeQueueFollowUpFields({
      followUpEnabled: true,
      followUpPromptId: "12",
      followUpTriggerMode: "on_enter",
      followUpDelayHours: 0.5,
      followUpMaxAttempts: 3,
      followUpInstructions: "  Retomar proposta  "
    });

    expect(onEnter).toEqual({
      followUpEnabled: true,
      followUpPromptId: 12,
      followUpTriggerMode: "on_enter",
      followUpDelayHours: 0.5,
      followUpMaxAttempts: 3,
      followUpInstructions: "Retomar proposta"
    });

    const defaults = normalizeQueueFollowUpFields({});
    expect(defaults).toEqual({
      followUpEnabled: false,
      followUpPromptId: null,
      followUpTriggerMode: "after_hours",
      followUpDelayHours: 24,
      followUpMaxAttempts: 1,
      followUpInstructions: null
    });
  });

  it("triggers immediately when mode is on_enter on first attempt", () => {
    const now = new Date("2026-12-02T12:00:00.000Z");
    const dw = mergeTicketQueueFollowUpState(
      { agentState: { keep: true } },
      { queueId: 7, enteredAt: now.toISOString(), attempts: 0 }
    );
    expect(dw.agentState).toEqual({ keep: true });
    expect(readTicketQueueFollowUpState(dw)?.queueId).toBe(7);

    const res = evaluateQueueFollowUpReadiness({
      ticket: {
        queueId: 7,
        status: "pending",
        isGroup: false,
        userId: null,
        isBot: true,
        dataWebhook: dw
      },
      queue: {
        id: 7,
        followUpEnabled: true,
        followUpTriggerMode: "on_enter",
        followUpDelayHours: 24,
        followUpMaxAttempts: 2
      },
      now
    });

    expect(res).toEqual({ ready: true, attemptNumber: 1 });
  });

  it("waits X hours when mode is after_hours and triggers once elapsed", () => {
    const entered = new Date("2026-12-02T10:00:00.000Z");
    const dw = mergeTicketQueueFollowUpState(null, {
      queueId: 7,
      enteredAt: entered.toISOString(),
      attempts: 0
    });

    const tooEarly = evaluateQueueFollowUpReadiness({
      ticket: { queueId: 7, status: "pending", isGroup: false, userId: null, isBot: true, dataWebhook: dw },
      queue: { id: 7, followUpEnabled: true, followUpTriggerMode: "after_hours", followUpDelayHours: 4, followUpMaxAttempts: 1 },
      now: new Date("2026-12-02T13:59:00.000Z")
    });
    expect(tooEarly.ready).toBe(false);
    expect(tooEarly.reason).toBe("waiting_delay");

    const ready = evaluateQueueFollowUpReadiness({
      ticket: { queueId: 7, status: "pending", isGroup: false, userId: null, isBot: true, dataWebhook: dw },
      queue: { id: 7, followUpEnabled: true, followUpTriggerMode: "after_hours", followUpDelayHours: 4, followUpMaxAttempts: 1 },
      now: new Date("2026-12-02T14:00:00.000Z")
    });
    expect(ready).toEqual({ ready: true, attemptNumber: 1 });
  });

  it("stops follow-ups once customer replies after first send or human takes over", () => {
    const dw = mergeTicketQueueFollowUpState(null, {
      queueId: 7,
      enteredAt: "2026-12-02T08:00:00.000Z",
      attempts: 1,
      lastSentAt: "2026-12-02T10:00:00.000Z",
      lastInboundAt: "2026-12-02T10:05:00.000Z"
    });

    const replied = evaluateQueueFollowUpReadiness({
      ticket: { queueId: 7, status: "pending", isGroup: false, userId: null, isBot: true, dataWebhook: dw },
      queue: { id: 7, followUpEnabled: true, followUpTriggerMode: "on_enter", followUpDelayHours: 2, followUpMaxAttempts: 3 },
      now: new Date("2026-12-02T15:00:00.000Z")
    });
    expect(replied).toEqual({ ready: false, reason: "customer_replied" });

    const human = evaluateQueueFollowUpReadiness({
      ticket: { queueId: 7, status: "open", isGroup: false, userId: 42, isBot: false, dataWebhook: dw },
      queue: { id: 7, followUpEnabled: true, followUpTriggerMode: "on_enter", followUpDelayHours: 2, followUpMaxAttempts: 3 },
      now: new Date("2026-12-02T15:00:00.000Z")
    });
    expect(human).toEqual({ ready: false, reason: "bot_disabled" });
  });
});
