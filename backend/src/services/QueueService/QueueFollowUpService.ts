import OpenAI from "openai";
import { Op } from "sequelize";
import Queue from "../../models/Queue";
import Prompt from "../../models/Prompt";
import Ticket from "../../models/Ticket";
import {
  isHumanAttendantTicket,
  isTicketTransferredToHuman
} from "../../helpers/ticketHumanAccept";
import Contact from "../../models/Contact";
import Message from "../../models/Message";
import Whatsapp from "../../models/Whatsapp";
import Company from "../../models/Company";
import SendWhatsAppMessage from "../WbotServices/SendWhatsAppMessage";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import ShowTicketService from "../TicketServices/ShowTicketService";
import ShowWhatsAppService from "../WhatsappService/ShowWhatsAppService";
import ListSettingsServiceOne from "../SettingServices/ListSettingsServiceOne";
import { getIO } from "../../libs/socket";
import logger from "../../utils/logger";
import { OPENAI_DEFAULT_CHAT_MODEL } from "../../config/openAiDefaults";
import {
  resolveConnectionAgentFromWhatsapp,
  resolvePromptWithLlmProvider,
  whatsappHasConnectionAgent,
  ResolvedConnectionAgent
} from "../../providers/anthropic/services/resolveConnectionAgent";
import { createGeminiAgentResponse } from "../../providers/gemini/runtime/GeminiAgentResponseService";
import { resolveGeminiModelId } from "../../providers/gemini/utils/isGeminiModel";
import { createAnthropicAgentResponse } from "../../providers/anthropic/runtime/AnthropicAgentResponseService";
import { resolveAnthropicModelId } from "../../providers/anthropic/utils/anthropicModelResolve";
import { createGrokAgentResponse } from "../../providers/grok/runtime/GrokAgentResponseService";
import { resolveGrokModelId } from "../../providers/grok/utils/isGrokModel";
import { resolveOwnedPromptBlobsForRuntime } from "../../helpers/promptJsonOwner";
import {
  resolveEffectiveAgentFeaturesForCompany,
  sanitizeStoredPromptTextByFeatures
} from "../../helpers/agentFeatureFlags";
import {
  evaluateQueueFollowUpReadiness,
  mergeTicketQueueFollowUpState,
  normalizeQueueFollowUpFields,
  readTicketQueueFollowUpState
} from "../../helpers/queueFollowUpConfig";

const ON_ENTER_DELAY_MS = 2000;
const PROCESSING_LOCK_MS = 90_000;

export const QUEUE_FOLLOWUP_JOB_NAME = "QueueFollowUpTrigger";

export async function getActiveFollowUpQueueForTicket(
  ticket: Pick<Ticket, "queueId" | "companyId"> | null | undefined
): Promise<Queue | null> {
  if (!ticket || !ticket.queueId || Number(ticket.queueId) <= 0) return null;
  const where: Record<string, any> = {
    id: Number(ticket.queueId),
    followUpEnabled: true
  };
  if (ticket.companyId) {
    where.companyId = Number(ticket.companyId);
  }
  return Queue.findOne({ where });
}

export async function isTicketInFollowUpQueue(
  ticket: Pick<Ticket, "queueId" | "companyId"> | null | undefined
): Promise<boolean> {
  const queue = await getActiveFollowUpQueueForTicket(ticket);
  return Boolean(queue);
}

/**
 * Busca um agente (/prompts) vinculado diretamente à fila do ticket (`Prompt.queueId`),
 * permitindo que o agente atenda apenas tickets dessa fila mesmo sem estar configurado na conexão.
 */
export async function getPromptAssignedToQueueForTicket(
  ticket: Pick<Ticket, "queueId" | "companyId"> | null | undefined
): Promise<Prompt | null> {
  if (!ticket || !ticket.queueId || Number(ticket.queueId) <= 0) return null;
  const where: Record<string, any> = {
    queueId: Number(ticket.queueId)
  };
  if (ticket.companyId) {
    where.companyId = Number(ticket.companyId);
  }
  return Prompt.findOne({
    where,
    attributes: ["id", "name", "queueId", "companyId"],
    order: [["id", "ASC"]]
  });
}

/** Retorna true quando a fila do ticket possui agente via Follow-up OU via vínculo direto `Prompt.queueId`. */
export async function isTicketInQueueWithAgent(
  ticket: Pick<Ticket, "queueId" | "companyId"> | null | undefined
): Promise<boolean> {
  if (!ticket || !ticket.queueId || Number(ticket.queueId) <= 0) return false;
  if (await isTicketInFollowUpQueue(ticket)) return true;
  const queuePrompt = await getPromptAssignedToQueueForTicket(ticket);
  return Boolean(queuePrompt?.id);
}

export async function resolveEffectiveAgentForTicket(
  ticket: Pick<Ticket, "queueId" | "companyId"> & {
    userId?: number | null;
    isBot?: boolean;
    dataWebhook?: unknown;
  },
  whatsapp: Whatsapp,
  companyId: number
): Promise<{
  resolved: ResolvedConnectionAgent | null;
  fromQueueFollowUp: boolean;
  fromQueuePrompt?: boolean;
  queue: Queue | null;
}> {
  if (isHumanAttendantTicket(ticket as any) || isTicketTransferredToHuman(ticket as any)) {
    return { resolved: null, fromQueueFollowUp: false, fromQueuePrompt: false, queue: null };
  }

  const queue = await getActiveFollowUpQueueForTicket(ticket);
  if (queue && queue.followUpPromptId) {
    try {
      const resolved = await resolvePromptWithLlmProvider(
        companyId,
        Number(queue.followUpPromptId)
      );
      if (resolved) {
        return { resolved, fromQueueFollowUp: true, fromQueuePrompt: false, queue };
      }
    } catch (err: any) {
      logger.warn(
        `[QUEUE-FOLLOWUP] Prompt ${queue.followUpPromptId} da fila ${queue.id} falhou ao resolver (${err?.message || err}); tentando agente da fila/conexão.`
      );
    }
  }

  const queuePrompt = await getPromptAssignedToQueueForTicket(ticket);
  if (queuePrompt?.id) {
    try {
      const resolved = await resolvePromptWithLlmProvider(
        companyId,
        Number(queuePrompt.id)
      );
      if (resolved) {
        const plainQueue =
          queue ||
          (ticket.queueId
            ? await Queue.findOne({
                where: { id: Number(ticket.queueId), companyId: Number(companyId) }
              })
            : null);
        return {
          resolved,
          fromQueueFollowUp: false,
          fromQueuePrompt: true,
          queue: plainQueue
        };
      }
    } catch (err: any) {
      logger.warn(
        `[QUEUE-AGENT] Prompt ${queuePrompt.id} vinculado à fila ${ticket.queueId} falhou ao resolver (${err?.message || err}); tentando agente da conexão.`
      );
    }
  }

  const connResolved = await resolveConnectionAgentFromWhatsapp(whatsapp, companyId);
  return { resolved: connResolved, fromQueueFollowUp: false, fromQueuePrompt: false, queue };
}

export async function whatsappOrFollowUpQueueHasAgent(
  whatsapp: Whatsapp | Record<string, any>,
  ticket?:
    | (Pick<Ticket, "queueId" | "companyId"> & {
        userId?: number | null;
        isBot?: boolean;
        dataWebhook?: unknown;
      })
    | null
): Promise<boolean> {
  if (ticket && (isHumanAttendantTicket(ticket as any) || isTicketTransferredToHuman(ticket as any))) {
    return false;
  }
  if (whatsappHasConnectionAgent(whatsapp)) return true;
  if (!ticket) return false;
  const queue = await getActiveFollowUpQueueForTicket(ticket);
  if (queue?.followUpPromptId) return true;
  const queuePrompt = await getPromptAssignedToQueueForTicket(ticket);
  return Boolean(queuePrompt?.id);
}

function scheduleQueueFollowUpDelay(
  payload: { companyId: number; ticketId: number; queueId: number; attemptHint: number },
  delayMs: number
): void {
  const safeDelayMs = Math.max(1500, delayMs);
  const jobId = `qfu-${payload.companyId}-${payload.ticketId}-${payload.queueId}-${payload.attemptHint}-${Date.now()}`;

  try {
    const { campaignQueue } = require("../../queues");
    if (campaignQueue && typeof campaignQueue.add === "function") {
      void campaignQueue
        .add(QUEUE_FOLLOWUP_JOB_NAME, payload, {
          delay: safeDelayMs,
          removeOnComplete: true,
          removeOnFail: true,
          jobId
        })
        .catch((err: any) => {
          logger.warn(`[QUEUE-FOLLOWUP] Falha ao enfileirar Bull (${err?.message || err})`);
        });
      return;
    }
  } catch {
    /* fallback local abaixo para disparos curtos (on_enter) */
  }

  if (safeDelayMs <= 60_000) {
    setTimeout(() => {
      void processQueueFollowUpTrigger({ data: payload }).catch((err: any) => {
        logger.error(`[QUEUE-FOLLOWUP] Erro no timer local:`, err);
      });
    }, safeDelayMs);
  }
}

export async function onTicketQueueChanged(params: {
  ticketId: number;
  companyId: number;
  oldQueueId?: number | null;
  newQueueId?: number | null;
}): Promise<void> {
  const { ticketId, companyId, oldQueueId, newQueueId } = params;
  const prevId = oldQueueId != null ? Number(oldQueueId) : null;
  const nextId = newQueueId != null ? Number(newQueueId) : null;

  if (prevId === nextId) return;

  const ticket = await Ticket.findOne({
    where: { id: ticketId, companyId }
  });
  if (!ticket) return;

  if (!nextId || !Number.isFinite(nextId) || nextId <= 0 || ticket.status === "closed") {
    const existing = readTicketQueueFollowUpState(ticket.dataWebhook);
    if (existing) {
      await ticket.update({
        dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, null) as any
      });
    }
    return;
  }

  const queue = await Queue.findOne({
    where: { id: nextId, companyId }
  });

  if (!queue || !queue.followUpEnabled) {
    const existing = readTicketQueueFollowUpState(ticket.dataWebhook);
    if (existing) {
      await ticket.update({
        dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, null) as any
      });
    }
    return;
  }

  const cfg = normalizeQueueFollowUpFields(queue as any);
  const nowIso = new Date().toISOString();
  const nextState = {
    queueId: queue.id,
    enteredAt: nowIso,
    attempts: 0
  };

  await ticket.update({
    dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, nextState) as any
  });

  const delayMs =
    cfg.followUpTriggerMode === "on_enter"
      ? ON_ENTER_DELAY_MS
      : Math.max(5_000, Math.round(cfg.followUpDelayHours * 3600 * 1000));

  logger.info(
    `[QUEUE-FOLLOWUP] Ticket ${ticketId} entrou na fila ${queue.id} (${queue.name}) mode=${cfg.followUpTriggerMode} delayHours=${cfg.followUpDelayHours}`
  );

  scheduleQueueFollowUpDelay(
    {
      companyId,
      ticketId,
      queueId: queue.id,
      attemptHint: 1
    },
    delayMs
  );
}

export async function recordCustomerInboundOnQueueFollowUp(
  ticket: Ticket,
  receivedAt: Date = new Date()
): Promise<void> {
  if (!ticket?.queueId) return;
  const existing = readTicketQueueFollowUpState(ticket.dataWebhook);
  if (!existing || Number(existing.queueId) !== Number(ticket.queueId)) return;

  const next = {
    ...existing,
    lastInboundAt: receivedAt.toISOString()
  };
  await ticket.update({
    dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, next) as any
  });
}

async function loadHistoryLines(ticketId: number, max = 20): Promise<string> {
  const rows = await Message.findAll({
    where: { ticketId },
    order: [["createdAt", "DESC"]],
    limit: max
  });
  const asc = [...rows].reverse();
  return asc
    .map(m => {
      const who = m.fromMe ? "Assistente" : "Cliente";
      const body = String(m.body || "").trim() || `[${m.mediaType || "mídia"}]`;
      return `${who}: ${body}`;
    })
    .filter(Boolean)
    .join("\n");
}

async function generateTextWithResolvedAgent(params: {
  resolved: ResolvedConnectionAgent | null;
  companyId: number;
  queue: Queue;
  ticket: Ticket;
  contact: Contact;
  attemptNumber: number;
}): Promise<string | null> {
  const { resolved, companyId, queue, ticket, contact, attemptNumber } = params;
  const cfg = normalizeQueueFollowUpFields(queue as any);

  let llmProvider: "openai" | "anthropic" | "gemini" | "grok" = resolved?.llmProvider || "openai";
  let apiKey = String(resolved?.prompt?.apiKey || "").trim();
  let model = String(resolved?.prompt?.model || OPENAI_DEFAULT_CHAT_MODEL).trim();
  let maxTokens = Math.min(Math.max(200, Number(resolved?.prompt?.maxTokens) || 500), 1000);
  let temperature =
    typeof resolved?.prompt?.temperature === "number" ? resolved.prompt.temperature : 0.7;

  let agentContextBlocks = "";

  if (resolved?.prompt) {
    const prompt = resolved.prompt;
    const features = await resolveEffectiveAgentFeaturesForCompany(prompt, companyId);
    const owned = resolveOwnedPromptBlobsForRuntime(
      Number(prompt.id),
      prompt.cargo,
      prompt.cerebro,
      prompt.produtividade
    );

    const { buildAgentRoleInstructionLines, getExtensionsForWhatsappAgentPrompt } = await import(
      "../IntegrationsServices/OpenAiService"
    );
    const roleLines = await buildAgentRoleInstructionLines(companyId, owned.cargo, {
      preferPromptOnly: true
    });
    const ext = await getExtensionsForWhatsappAgentPrompt(companyId, prompt);
    const cleanMainPrompt = sanitizeStoredPromptTextByFeatures(
      String(prompt.prompt || ""),
      features
    );

    agentContextBlocks = [
      cleanMainPrompt ? `Diretrizes do agente:\n${cleanMainPrompt}` : "",
      roleLines,
      ext.brainBlock,
      ext.proactiveBlock
    ]
      .filter(Boolean)
      .join("\n\n");
  } else {
    const integ = await ListSettingsServiceOne({ companyId, key: "agent_integration" });
    const raw = integ?.value
      ? typeof integ.value === "string"
        ? JSON.parse(integ.value as string)
        : integ.value
      : null;
    apiKey = String(raw?.apiKey || "").trim();
    model = String(raw?.model || OPENAI_DEFAULT_CHAT_MODEL).trim();
    llmProvider = "openai";
  }

  if (!apiKey) {
    logger.warn(
      `[QUEUE-FOLLOWUP] Sem API key para gerar mensagem (company=${companyId} queue=${queue.id} ticket=${ticket.id})`
    );
    return null;
  }

  const history = await loadHistoryLines(ticket.id, 24);
  const contactName = (contact.name || "").trim() || "cliente";

  const systemPrompt = [
    "Você é um assistente de atendimento e follow-up no WhatsApp. Escreva sempre em português do Brasil.",
    `Este lead/ticket está na fila "${queue.name}".`,
    cfg.followUpTriggerMode === "on_enter" && attemptNumber === 1
      ? "O lead acabou de entrar nesta fila de follow-up. Envie a mensagem de retomada/follow-up de forma natural e acolhedora."
      : `O lead está nesta fila aguardando retorno (tentativa de follow-up #${attemptNumber}). Retome a conversa de forma humana, leve e objetiva, sem parecer robótico nem cobrar pelo silêncio.`,
    cfg.followUpInstructions
      ? `Instruções específicas desta fila:\n${cfg.followUpInstructions}`
      : "",
    agentContextBlocks,
    `Nome do contato: ${contactName}.`,
    "Responda APENAS com a mensagem que deve ser enviada ao cliente no WhatsApp, sem aspas, sem prefixos e sem markdown interno."
  ]
    .filter(Boolean)
    .join("\n\n");

  const userPrompt = [
    "Histórico recente da conversa:",
    history || "(sem histórico anterior — inicie o contato de forma natural)",
    "",
    "Gere a mensagem de follow-up agora."
  ].join("\n");

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt }
  ];

  if (llmProvider === "gemini") {
    const res = await createGeminiAgentResponse({
      apiKey,
      model: resolveGeminiModelId(model),
      messages,
      maxTokens,
      temperature,
      structuredJson: false
    });
    return String(res.content || "").trim() || null;
  }

  if (llmProvider === "anthropic") {
    const res = await createAnthropicAgentResponse({
      apiKey,
      model: resolveAnthropicModelId(model),
      messages,
      maxTokens,
      temperature,
      structuredJson: false
    });
    return String(res.content || "").trim() || null;
  }

  if (llmProvider === "grok") {
    const res = await createGrokAgentResponse({
      apiKey,
      model: resolveGrokModelId(model),
      messages,
      maxTokens,
      temperature,
      structuredJson: false
    });
    return String(res.content || "").trim() || null;
  }

  const openai = new OpenAI({ apiKey });
  const chat = await openai.chat.completions.create({
    model: model || OPENAI_DEFAULT_CHAT_MODEL,
    messages: messages as any,
    max_tokens: maxTokens,
    temperature
  });
  return String(chat.choices?.[0]?.message?.content || "").trim() || null;
}

async function deliverQueueFollowUpText(ticket: Ticket, text: string): Promise<boolean> {
  const cleanText = `\u200e ${text.trim()}`;
  try {
    if (ticket.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: cleanText,
        ticket,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null,
        fromAgent: true
      });
      return true;
    }

    if (!ticket.channel || ticket.channel === "whatsapp") {
      await SendWhatsAppMessage({
        body: cleanText,
        ticket
      });
      return true;
    }

    logger.info(
      `[QUEUE-FOLLOWUP] Canal ${ticket.channel} não suportado para disparo automático ticket=${ticket.id}`
    );
    return false;
  } catch (err: any) {
    logger.error(
      `[QUEUE-FOLLOWUP] Falha ao enviar mensagem ticket=${ticket.id}: ${err?.message || err}`
    );
    return false;
  }
}

export async function processQueueFollowUpForTicket(params: {
  companyId: number;
  ticketId: number;
  queueId?: number;
}): Promise<boolean> {
  const { companyId, ticketId, queueId } = params;

  const ticket = await Ticket.findOne({
    where: { id: ticketId, companyId },
    include: [{ model: Contact, as: "contact", required: true }]
  });
  if (!ticket || !ticket.contact) return false;
  if (queueId && Number(ticket.queueId) !== Number(queueId)) return false;

  const queue = await getActiveFollowUpQueueForTicket(ticket);
  if (!queue) return false;

  const lastInMsg = await Message.findOne({
    where: { ticketId: ticket.id, fromMe: false },
    order: [["createdAt", "DESC"]]
  });

  const existingState = readTicketQueueFollowUpState(ticket.dataWebhook);
  if (!existingState || Number(existingState.queueId) !== Number(queue.id)) {
    // Ticket já estava na fila antes da ativação (ou sem hook de entrada): inicializa relógio seguro sem disparo retroativo.
    await ticket.update({
      dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, {
        queueId: queue.id,
        enteredAt: new Date().toISOString(),
        attempts: 0
      }) as any
    });
    return false;
  }

  const check = evaluateQueueFollowUpReadiness({
    ticket,
    queue,
    lastCustomerMessageAt: lastInMsg?.createdAt || null
  });
  if (!check.ready) {
    return false;
  }

  // Lock curto para evitar envio duplicado entre Bull job e Cron sweep
  const lockUntilIso = new Date(Date.now() + PROCESSING_LOCK_MS).toISOString();
  await ticket.update({
    dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, {
      ...existingState,
      processingUntil: lockUntilIso
    }) as any
  });

  try {
    let whatsapp: Whatsapp | null = null;
    try {
      whatsapp = await ShowWhatsAppService(ticket.whatsappId, companyId);
    } catch {
      whatsapp = await Whatsapp.findByPk(ticket.whatsappId);
    }
    if (!whatsapp) return false;

    const { resolved } = await resolveEffectiveAgentForTicket(ticket, whatsapp, companyId);
    const text = await generateTextWithResolvedAgent({
      resolved,
      companyId,
      queue,
      ticket,
      contact: ticket.contact,
      attemptNumber: check.attemptNumber || existingState.attempts + 1
    });

    if (!text) {
      await ticket.update({
        dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, {
          ...existingState,
          processingUntil: undefined
        }) as any
      });
      return false;
    }

    const delivered = await deliverQueueFollowUpText(ticket, text);
    if (!delivered) {
      await ticket.update({
        dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, {
          ...existingState,
          processingUntil: undefined
        }) as any
      });
      return false;
    }

    const nextAttempts = (existingState.attempts || 0) + 1;
    const sentAtIso = new Date().toISOString();
    await ticket.reload();
    await ticket.update({
      dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, {
        queueId: queue.id,
        enteredAt: existingState.enteredAt,
        attempts: nextAttempts,
        lastSentAt: sentAtIso,
        ...(existingState.lastInboundAt ? { lastInboundAt: existingState.lastInboundAt } : {})
      }) as any
    });

    const cfg = normalizeQueueFollowUpFields(queue as any);
    if (nextAttempts < cfg.followUpMaxAttempts) {
      scheduleQueueFollowUpDelay(
        {
          companyId,
          ticketId: ticket.id,
          queueId: queue.id,
          attemptHint: nextAttempts + 1
        },
        Math.max(60_000, Math.round(cfg.followUpDelayHours * 3600 * 1000))
      );
    }

    try {
      const refreshed = await ShowTicketService(ticket.id, companyId);
      const io = getIO();
      io.of(`/${companyId}`).emit(`company-${companyId}-ticket`, {
        action: "update",
        ticket: refreshed
      });
    } catch {
      /* ignore socket failure */
    }

    logger.info(
      `[QUEUE-FOLLOWUP] Enviado attempt=${nextAttempts}/${cfg.followUpMaxAttempts} ticket=${ticket.id} queue=${queue.id}`
    );
    return true;
  } catch (err: any) {
    logger.error(
      `[QUEUE-FOLLOWUP] Erro processando ticket=${ticket.id} queue=${queue.id}: ${err?.message || err}`
    );
    try {
      await ticket.reload();
      const latest = readTicketQueueFollowUpState(ticket.dataWebhook) || existingState;
      await ticket.update({
        dataWebhook: mergeTicketQueueFollowUpState(ticket.dataWebhook, {
          ...latest,
          processingUntil: undefined
        }) as any
      });
    } catch {
      /* ignore */
    }
    return false;
  }
}

export async function processQueueFollowUpTrigger(job: { data?: any }): Promise<void> {
  const { companyId, ticketId, queueId } = job?.data || {};
  if (!companyId || !ticketId) return;
  await processQueueFollowUpForTicket({
    companyId: Number(companyId),
    ticketId: Number(ticketId),
    queueId: queueId ? Number(queueId) : undefined
  });
}

export async function runQueueFollowUpSweep(): Promise<void> {
  const activeCompanies = await Company.findAll({
    where: { status: true },
    attributes: ["id"]
  });
  const activeCompanyIds = new Set(activeCompanies.map(c => c.id));

  const queues = await Queue.findAll({
    where: { followUpEnabled: true }
  });

  for (const queue of queues) {
    if (!activeCompanyIds.has(queue.companyId)) continue;
    try {
      const tickets = await Ticket.findAll({
        where: {
          companyId: queue.companyId,
          queueId: queue.id,
          isGroup: false,
          userId: { [Op.is]: null },
          status: { [Op.in]: ["pending", "open"] }
        },
        include: [{ model: Contact, as: "contact", required: true }],
        limit: 200
      });

      for (const ticket of tickets) {
        await processQueueFollowUpForTicket({
          companyId: queue.companyId,
          ticketId: ticket.id,
          queueId: queue.id
        });
      }
    } catch (err: any) {
      logger.error(
        `[QUEUE-FOLLOWUP] Erro no sweep da fila ${queue.id}: ${err?.message || err}`
      );
    }
  }
}
