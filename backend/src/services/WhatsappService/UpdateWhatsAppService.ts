import * as Yup from "yup";
import { Op } from "sequelize";

import AppError from "../../errors/AppError";
import { normalizeWhatsappAgentFields } from "../../providers/anthropic/services/resolveConnectionAgent";
import Whatsapp from "../../models/Whatsapp";
import ShowWhatsAppService from "./ShowWhatsAppService";
import AssociateWhatsappQueue from "./AssociateWhatsappQueue";
import EnsureSystemQueueService from "../QueueService/EnsureSystemQueueService";

interface WhatsappData {
  name?: string;
  status?: string;
  session?: string;
  isDefault?: boolean;
  greetingMessage?: string;
  complationMessage?: string;
  outOfHoursMessage?: string;
  queueIds?: number[];
  token?: string;
  maxUseBotQueues?: number;
  timeUseBotQueues?: string;
  expiresTicket?: string;
  allowGroup?: boolean;
  sendIdQueue?: number;
  timeSendQueue?: number;
  timeInactiveMessage?: string;
  inactiveMessage?: string;
  ratingMessage?: string;
  maxUseBotQueuesNPS?: number;
  expiresTicketNPS?: number;
  whenExpiresTicket?: string;
  expiresInactiveMessage?: string;
  groupAsTicket?: string;
  importOldMessages?: string;
  importRecentMessages?: string;
  importOldMessagesGroups?: boolean;
  closedTicketsPostImported?: boolean;
  timeCreateNewTicket?: number;
  integrationId?: number;
  integrationTypeId?: number;
  schedules?: any[];
  promptId?: number;
  anthropicMultiAgentId?: number | null;
  connectionAgent?: string;
  requestQR?: boolean;
  collectiveVacationMessage?: string;
  collectiveVacationStart?: string;
  collectiveVacationEnd?: string;
  queueIdImportMessages?: number;
  phone_number_id?: string;
  waba_id?: string;
  send_token?: string;
  business_id?: string;
  phone_number?: string;
  flowIdNotPhrase?: number;
  flowIdWelcome?: number;
  flowIdInactiveTime?: number;
  flowInactiveTime?: number;
  maxUseInactiveTime?: number;
  color?: string;
  timeToReturnQueue?: number;
  timeAwaitActiveFlowId?: number;
  timeAwaitActiveFlow?: number;
  triggerIntegrationOnClose?: boolean;
  wavoip?: string;
  agentDisabled?: boolean;
  queuesEnabled?: boolean;
  sendGreetingMessage?: boolean;
  sendFarewellMessage?: boolean;
  sendQueueEntryMessage?: string;
  queueEntryMessage?: string;
  importInstagramAccountMessages?: boolean;
}

interface Request {
  whatsappData: WhatsappData;
  whatsappId: string;
  companyId: number;
  requestUserId?: number;
}

interface Response {
  whatsapp: Whatsapp;
  oldDefaultWhatsapp: Whatsapp | null;
}

const UpdateWhatsAppService = async ({
  whatsappData,
  whatsappId,
  companyId,
  requestUserId
}: Request): Promise<Response> => {
  const schema = Yup.object().shape({
    name: Yup.string().min(2),
    status: Yup.string(),
    isDefault: Yup.boolean()
  });

  const {
    name,
    status,
    isDefault,
    session,
    greetingMessage,
    complationMessage,
    outOfHoursMessage,
    queueIds = [],
    token,
    maxUseBotQueues = 0,
    timeUseBotQueues = 0,
    expiresTicket = 0,
    allowGroup,
    timeSendQueue = 0,
    sendIdQueue = null,
    timeInactiveMessage = 0,
    inactiveMessage,
    ratingMessage,
    maxUseBotQueuesNPS,
    expiresTicketNPS = 0,
    whenExpiresTicket,
    expiresInactiveMessage,
    groupAsTicket,
    importOldMessages,
    importRecentMessages,
    closedTicketsPostImported,
    importOldMessagesGroups,
    timeCreateNewTicket = null,
    integrationId,
    integrationTypeId,
    schedules,
    promptId,
    requestQR = false,
    collectiveVacationEnd,
    collectiveVacationMessage,
    collectiveVacationStart,
    queueIdImportMessages,
    flowIdNotPhrase,
    flowIdWelcome,
    flowIdInactiveTime,
    flowInactiveTime,
    maxUseInactiveTime,
    color,
    // Força atualização dos campos da API Oficial
    phone_number_id,
    waba_id,
    send_token,
    business_id,
    phone_number,
    timeToReturnQueue = 0,
    timeAwaitActiveFlowId,
    timeAwaitActiveFlow = 0,
    triggerIntegrationOnClose,
    wavoip,
    agentDisabled,
    anthropicMultiAgentId,
    connectionAgent,
    queuesEnabled,
    sendGreetingMessage,
    sendFarewellMessage,
    sendQueueEntryMessage,
    queueEntryMessage,
    importInstagramAccountMessages
  } = whatsappData;

  const agentFields = normalizeWhatsappAgentFields({
    agentDisabled,
    promptId,
    anthropicMultiAgentId,
    connectionAgent
  });

  try {
    // name opcional no update — só valida se veio preenchido
    await schema.validate(
      {
        name: name === undefined || name === null ? undefined : name,
        status,
        isDefault
      },
      { abortEarly: true }
    );
  } catch (err: any) {
    throw new AppError(err.message);
  }

  // Removida a obrigatoriedade de greetingMessage quando houver múltiplas filas

  const resolvedQueueIds =
    queuesEnabled === false
      ? [(await EnsureSystemQueueService(companyId)).id]
      : queueIds;

  if (
    queuesEnabled !== false &&
    Array.isArray(resolvedQueueIds) &&
    resolvedQueueIds.length > 1 &&
    !greetingMessage?.trim()
  ) {
    throw new AppError("ERR_WAPP_GREETING_REQUIRED");
  }

  let oldDefaultWhatsapp: Whatsapp | null = null;

  if (isDefault) {
    oldDefaultWhatsapp = await Whatsapp.findOne({
      where: {
        isDefault: true,
        id: { [Op.not]: whatsappId },
        companyId
      }
    });
    if (oldDefaultWhatsapp) {
      await oldDefaultWhatsapp.update({ isDefault: false });
    }
  }
  // console.log("GETTING WHATSAPP SHOW WHATSAPP 1", whatsappId, companyId)
  const whatsapp = await ShowWhatsAppService(whatsappId, companyId, undefined, requestUserId);

  // DEBUG - Log dos dados antes da atualização
  console.log(`[WHATSAPP-SERVICE] Atualizando conexão ${whatsappId} com:`, {
    flowIdNotPhrase: flowIdNotPhrase,
    flowIdWelcome: flowIdWelcome,
    flowIdInactiveTime: flowIdInactiveTime
  });

  const hadImportIg = Boolean(whatsapp.importInstagramAccountMessages);
  const nextImportIg =
    importInstagramAccountMessages !== undefined
      ? Boolean(importInstagramAccountMessages)
      : hadImportIg;

  const toFkInt = (val: unknown): number | null => {
    if (val === "" || val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  };
  const toNullableInt = (val: unknown): number | null => {
    if (val === "" || val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isFinite(n) ? Math.floor(n) : null;
  };

  await whatsapp.update({
    name,
    status,
    session,
    greetingMessage,
    complationMessage,
    outOfHoursMessage,
    isDefault,
    companyId,
    token: token || send_token,
    send_token: send_token || token,
    maxUseBotQueues: toNullableInt(maxUseBotQueues) ?? 0,
    timeUseBotQueues: timeUseBotQueues || 0,
    expiresTicket: expiresTicket || 0,
    allowGroup,
    timeSendQueue: toNullableInt(timeSendQueue) ?? 0,
    sendIdQueue: toFkInt(sendIdQueue),
    timeInactiveMessage,
    inactiveMessage,
    ratingMessage,
    maxUseBotQueuesNPS: toNullableInt(maxUseBotQueuesNPS),
    expiresTicketNPS: toNullableInt(expiresTicketNPS) ?? 0,
    whenExpiresTicket,
    expiresInactiveMessage,
    groupAsTicket,
    importOldMessages: importOldMessages || null,
    importRecentMessages: importRecentMessages || null,
    closedTicketsPostImported:
      closedTicketsPostImported === undefined || closedTicketsPostImported === null
        ? null
        : Boolean(closedTicketsPostImported),
    importOldMessagesGroups:
      importOldMessagesGroups === undefined || importOldMessagesGroups === null
        ? null
        : Boolean(importOldMessagesGroups),
    timeCreateNewTicket: toNullableInt(timeCreateNewTicket),
    integrationId: toFkInt(integrationId),
    integrationTypeId: toFkInt(integrationTypeId),
    schedules,
    promptId: toFkInt(agentFields.promptId),
    anthropicMultiAgentId: toFkInt(agentFields.anthropicMultiAgentId),
    collectiveVacationEnd,
    collectiveVacationMessage,
    collectiveVacationStart,
    queueIdImportMessages: toFkInt(queueIdImportMessages),
    flowIdNotPhrase: toFkInt(flowIdNotPhrase),
    flowIdWelcome: toFkInt(flowIdWelcome),
    flowIdInactiveTime: toFkInt(flowIdInactiveTime),
    flowInactiveTime: toNullableInt(flowInactiveTime),
    maxUseInactiveTime: toNullableInt(maxUseInactiveTime),
    color,
    phone_number_id,
    waba_id,
    business_id,
    phone_number,
    timeToReturnQueue: toNullableInt(timeToReturnQueue),
    timeAwaitActiveFlowId: toFkInt(timeAwaitActiveFlowId),
    timeAwaitActiveFlow: toNullableInt(timeAwaitActiveFlow),
    triggerIntegrationOnClose,
    wavoip,
    agentDisabled,
    queuesEnabled,
    sendGreetingMessage,
    sendFarewellMessage,
    sendQueueEntryMessage,
    queueEntryMessage,
    ...(importInstagramAccountMessages !== undefined
      ? { importInstagramAccountMessages: nextImportIg }
      : {})
  });

  if (!requestQR) {
    await AssociateWhatsappQueue(whatsapp, resolvedQueueIds);
  }

  // Ao ligar importação de DMs Instagram, puxa conversas uma vez.
  if (
    whatsapp.channel === "instagram" &&
    nextImportIg &&
    !hadImportIg &&
    String(whatsapp.status || "").toUpperCase() === "CONNECTED"
  ) {
    try {
      const { syncInstagramDirectMessages } = await import(
        "../FacebookServices/SyncInstagramDMsService"
      );
      await whatsapp.reload();
      await syncInstagramDirectMessages(whatsapp);
    } catch (err: any) {
      console.warn(
        "[UpdateWhatsAppService] sync Instagram DMs após habilitar import:",
        err?.message
      );
    }
  }

  return { whatsapp, oldDefaultWhatsapp };
};

export default UpdateWhatsAppService;
