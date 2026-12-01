import { Request, Response } from "express";
import { getIO } from "../libs/socket";
import cacheLayer from "../libs/cache";
import { removeWbot, restartWbot } from "../libs/wbot";
import Whatsapp from "../models/Whatsapp";
import AppError from "../errors/AppError";
import DeleteBaileysService from "../services/BaileysServices/DeleteBaileysService";
import ShowCompanyService from "../services/CompanyService/ShowCompanyService";
import {
  getAccessTokenFromPage,
  getPageProfile,
  subscribeApp,
  getInstagramBusinessAccountFromPage,
  enrichInstagramBusinessAccount,
  ensureMetaAppWebhookSubscriptions,
  getSubscribedApps,
  listMetaAppWebhookSubscriptions
} from "../services/FacebookServices/graphAPI";
import ShowPlanService from "../services/PlanService/ShowPlanService";
import { resolveUseWhatsappOfficial } from "../helpers/companyPlanFeatures";
import { StartWhatsAppSession } from "../services/WbotServices/StartWhatsAppSession";

import CreateWhatsAppService from "../services/WhatsappService/CreateWhatsAppService";
import DeleteWhatsAppService from "../services/WhatsappService/DeleteWhatsAppService";
import ListWhatsAppsService from "../services/WhatsappService/ListWhatsAppsService";
import ShowWhatsAppService from "../services/WhatsappService/ShowWhatsAppService";
import UpdateWhatsAppService from "../services/WhatsappService/UpdateWhatsAppService";
import { closeTicketsImported } from "../services/WhatsappService/ImportWhatsAppMessageService";
import ShowWhatsAppServiceAdmin from "../services/WhatsappService/ShowWhatsAppServiceAdmin";
import UpdateWhatsAppServiceAdmin from "../services/WhatsappService/UpdateWhatsAppServiceAdmin";
import ListAllWhatsAppsService from "../services/WhatsappService/ListAllWhatsAppService";
import ListFilterWhatsAppsService from "../services/WhatsappService/ListFilterWhatsAppsService";
import User from "../models/User";
import logger from "../utils/logger";
import {
  DeleteConnectionWhatsAppOficial,
  getTemplatesWhatsAppOficial
} from "../libs/whatsAppOficial/whatsAppOficial.service";
import {
  finalizeWhatsAppOficialConnection,
  isExternalApiConfigured,
  repairWhatsAppOficialWebhookUrls,
  resolveBackendBaseUrl
} from "../services/WhatsAppOficial/FinalizeWhatsAppOficialConnection";
import {
  describePhoneCloudStatus,
  getWhatsAppPhoneCloudStatus,
  registerWhatsAppCloudPhone
} from "../services/WhatsAppOficial/registerWhatsAppCloudPhone";
import { syncWhatsAppMetaPhoneProfile } from "../services/WhatsAppOficial/syncWhatsAppMetaPhoneProfile";
import {
  listWabaSubscribedApps,
  subscribeWabaWebhooks
} from "../services/WhatsAppOficial/subscribeWabaWebhooks";
import {
  getMetaAccessToken,
  validateMetaAccessToken
} from "../services/WhatsAppOficial/metaWhatsAppAuth";
import { completeWhatsAppEmbeddedSignup } from "../services/WhatsAppOficial/completeWhatsAppEmbeddedSignup";
import {
  getCompanyMetaEmbeddedConfig,
  saveCompanyMetaEmbeddedConfig
} from "../services/WhatsAppOficial/companyMetaEmbeddedConfig";
import axios from "axios";
import QuickMessageComponent from "../models/QuickMessageComponent";
import CreateService from "../services/QuickMessageService/CreateService";
import QuickMessage from "../models/QuickMessage";

interface WhatsappData {
  name: string;
  queueIds: number[];
  companyId: number;
  greetingMessage?: string;
  complationMessage?: string;
  outOfHoursMessage?: string;
  status?: string;
  isDefault?: boolean;
  token?: string;
  maxUseBotQueues?: string;
  timeUseBotQueues?: string;
  expiresTicket?: number;
  allowGroup?: false;
  sendIdQueue?: number;
  timeSendQueue?: number;
  timeInactiveMessage?: string;
  inactiveMessage?: string;
  ratingMessage?: string;
  maxUseBotQueuesNPS?: number;
  expiresTicketNPS?: number;
  whenExpiresTicket?: string;
  expiresInactiveMessage?: string;
  importOldMessages?: string;
  importRecentMessages?: string;
  importOldMessagesGroups?: boolean;
  closedTicketsPostImported?: boolean;
  groupAsTicket?: string;
  timeCreateNewTicket?: number;
  schedules?: any[];
  promptId?: number;
  collectiveVacationMessage?: string;
  collectiveVacationStart?: string;
  collectiveVacationEnd?: string;
  queueIdImportMessages?: number;
  phone_number_id?: string;
  waba_id?: string;
  send_token?: string;
  business_id?: string;
  phone_number?: string;
  waba_webhook?: string;
  channel?: string;
  triggerIntegrationOnClose?: boolean;
  color?: string;
  agentDisabled?: boolean;
  connectionAgent?: string;
  anthropicMultiAgentId?: number | null;
  queuesEnabled?: boolean;
  sendGreetingMessage?: boolean;
  sendFarewellMessage?: boolean;
  sendQueueEntryMessage?: string;
  queueEntryMessage?: string;
}

interface QueryParams {
  session?: number | string;
  channel?: string;
}

export const index = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, super: isSuper } = req.user;
  const { session } = req.query as QueryParams;
  const whatsapps = await ListWhatsAppsService({ companyId, session, isSuper });

  return res.status(200).json(whatsapps);
};

export const indexFilter = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const { session, channel } = req.query as QueryParams;

  const whatsapps = await ListFilterWhatsAppsService({
    companyId,
    session,
    channel
  });

  return res.status(200).json(whatsapps);
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, super: isSuper } = req.user;
  const data = req.body;
  const {
    name,
    status,
    isDefault,
    greetingMessage,
    complationMessage,
    outOfHoursMessage,
    queueIds,
    maxUseBotQueues,
    timeUseBotQueues,
    expiresTicket,
    allowGroup,
    timeSendQueue,
    sendIdQueue,
    timeInactiveMessage,
    inactiveMessage,
    ratingMessage,
    maxUseBotQueuesNPS,
    expiresTicketNPS,
    whenExpiresTicket,
    expiresInactiveMessage,
    importOldMessages,
    importRecentMessages,
    closedTicketsPostImported,
    importOldMessagesGroups,
    groupAsTicket,
    timeCreateNewTicket,
    schedules,
    promptId,
    collectiveVacationEnd,
    collectiveVacationMessage,
    collectiveVacationStart,
    queueIdImportMessages,
    business_id,
    phone_number,
    color,
    waba_webhook,
    channel,
    agentDisabled,
    connectionAgent,
    anthropicMultiAgentId,
    queuesEnabled,
    sendGreetingMessage,
    sendFarewellMessage,
    sendQueueEntryMessage,
    queueEntryMessage
  }: WhatsappData = data;

  // Sanitização de dados críticos para evitar espaços em branco acidentais
  const token = data.token ? data.token.trim() : null;
  const phone_number_id = data.phone_number_id ? data.phone_number_id.trim() : null;
  const waba_id = data.waba_id ? data.waba_id.trim() : null;
  const send_token = data.send_token
    ? data.send_token.replace(/\s+/g, "").trim()
    : null;

  const targetCompanyId = isSuper && data.companyId ? data.companyId : companyId;

  const company = await ShowCompanyService(targetCompanyId);
  const plan = await ShowPlanService(company.planId);

  if (channel === "whatsapp_oficial") {
    if (!resolveUseWhatsappOfficial(company)) {
      return res.status(400).json({
        error: "Seu plano não inclui WhatsApp API Oficial. Entre em contato com o suporte."
      });
    }
  } else if (!plan.useWhatsapp) {
    return res.status(400).json({
      error: "Você não possui permissão para acessar este recurso!"
    });
  }

  const { whatsapp, oldDefaultWhatsapp } = await CreateWhatsAppService({
    name,
    status,
    isDefault,
    greetingMessage,
    complationMessage,
    outOfHoursMessage,
    queueIds,
    companyId: targetCompanyId,
    token,
    maxUseBotQueues,
    timeUseBotQueues,
    expiresTicket,
    allowGroup,
    timeSendQueue,
    sendIdQueue,
    timeInactiveMessage,
    inactiveMessage,
    ratingMessage,
    maxUseBotQueuesNPS,
    expiresTicketNPS,
    whenExpiresTicket,
    expiresInactiveMessage,
    importOldMessages,
    importRecentMessages,
    closedTicketsPostImported,
    importOldMessagesGroups,
    groupAsTicket,
    timeCreateNewTicket,
    schedules,
    promptId,
    collectiveVacationEnd,
    collectiveVacationMessage,
    collectiveVacationStart,
    queueIdImportMessages,
    phone_number_id,
    waba_id,
    send_token,
    business_id,
    phone_number,
    waba_webhook,
    channel,
    color,
    agentDisabled,
    connectionAgent,
    anthropicMultiAgentId,
    queuesEnabled,
    sendGreetingMessage,
    sendFarewellMessage,
    sendQueueEntryMessage,
    queueEntryMessage
  });

  if (["whatsapp_oficial"].includes(whatsapp.channel)) {
    try {
      await finalizeWhatsAppOficialConnection(whatsapp);
      if (!isExternalApiConfigured()) {
        await syncWhatsAppMetaPhoneProfile(whatsapp);
      }
    } catch (error: any) {
      logger.error(
        `[WABA] Erro ao finalizar conexão oficial ${whatsapp.id}: ${error?.message || error}`
      );
    }
  }

  if (["whatsapp"].includes(whatsapp.channel)) {
    // Não aguardar o início da sessão para não bloquear a resposta da API
    StartWhatsAppSession(whatsapp, targetCompanyId).catch(err => {
      logger.error(`Error starting WhatsApp session: ${err}`);
    });
  }

  const io = getIO();
  io.of("/" + String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
    action: "update",
    whatsapp
  });

  if (oldDefaultWhatsapp) {
    io.of("/" + String(oldDefaultWhatsapp.companyId)).emit(`company-${oldDefaultWhatsapp.companyId}-whatsapp`, {
      action: "update",
      whatsapp: oldDefaultWhatsapp
    });
  }

  return res.status(200).json(whatsapp);
};

export const storeFacebook = async (
  req: Request,
  res: Response
): Promise<Response> => {
  try {
    const {
      facebookUserId,
      facebookUserToken,
      addInstagram
    }: {
      facebookUserId: string;
      facebookUserToken: string;
      addInstagram: boolean;
    } = req.body;
    const { companyId } = req.user;

    logger.info("[storeFacebook] Início", {
      companyId,
      facebookUserId,
      addInstagram: !!addInstagram,
      tokenLength: facebookUserToken?.length ?? 0
    });

    // Garante callback do app (page + instagram) antes de criar conexões.
    try {
      await ensureMetaAppWebhookSubscriptions();
    } catch (err: any) {
      logger.warn("[storeFacebook] ensureMetaAppWebhookSubscriptions falhou", {
        error: err?.message
      });
    }

    const rawPages = await getPageProfile(facebookUserId, facebookUserToken);
    const data = rawPages?.data;

    if (!data || data.length === 0) {
      logger.warn("[storeFacebook] Nenhuma página retornada", {
        facebookUserId,
        hasRawPages: !!rawPages,
        rawKeys: rawPages ? Object.keys(rawPages) : []
      });
      return res.status(400).json({
        error: "Nenhuma página do Facebook encontrada para esta conta. Vincule uma página em facebook.com/pages."
      });
    }
    const io = getIO();

    const pages = [];
    for await (const page of data) {
      const { name, access_token, id, instagram_business_account, connected_instagram_account } = page;
      let instagramBusinessAccount = instagram_business_account || connected_instagram_account;

      logger.info("[storeFacebook][Page]", {
        companyId,
        pageId: id,
        pageName: name,
        addInstagram,
        hasInstagramBusinessAccountInList: !!instagram_business_account,
        instagramBusinessAccountIdInList: instagram_business_account?.id || null,
        hasConnectedInstagramAccountInList: !!connected_instagram_account,
        connectedInstagramAccountIdInList: connected_instagram_account?.id || null
      });

      // A troca de token para "long-lived" pode falhar se o app credentials estiverem
      // divergentes/incompletos. Para não bloquear a conexão (e permitir webhooks/tickets),
      // fazemos fallback para o token original retornado pela Graph API.
      let acessTokenPage = access_token || facebookUserToken;
      try {
        if (access_token) {
          acessTokenPage = await getAccessTokenFromPage(access_token);
        }
      } catch (err: any) {
        logger.warn("[storeFacebook] Falha ao trocar token da página. Usando token original.", {
          facebookUserId,
          facebookPageId: id,
          hasInstagramBusinessAccount: !!instagram_business_account,
          error: err?.message
        });
      }

      // Se o list endpoint não retornar instagram_business_account ou connected_instagram_account,
      // tentamos recuperar via endpoint do próprio Page.
      if (addInstagram) {
        if (!instagramBusinessAccount?.id) {
          // 1) Tenta com o token da página (long-lived, se possível)
          const resolvedWithPageToken = await getInstagramBusinessAccountFromPage(id, acessTokenPage);
          if (resolvedWithPageToken?.id) instagramBusinessAccount = resolvedWithPageToken;
          else {
            // 2) Fallback: tenta com o token original do usuário
            // (alguns apps/escopos deixam a leitura do vínculo IG apenas no token do usuário)
            const resolvedWithUserToken = await getInstagramBusinessAccountFromPage(id, facebookUserToken);
            if (resolvedWithUserToken?.id) instagramBusinessAccount = resolvedWithUserToken;
          }
        }

        // 3) Sempre tenta completar username/name (evita "Insta undefined" no CRM)
        if (instagramBusinessAccount?.id) {
          instagramBusinessAccount = await enrichInstagramBusinessAccount(
            instagramBusinessAccount,
            acessTokenPage
          );
          if (!instagramBusinessAccount.username && !instagramBusinessAccount.name) {
            instagramBusinessAccount = await enrichInstagramBusinessAccount(
              instagramBusinessAccount,
              facebookUserToken
            );
          }
        }
      }

      if (addInstagram) {
        logger.info("[storeFacebook][InstagramResolve]", {
          companyId,
          pageId: id,
          addInstagram,
          instagramResolved: !!instagramBusinessAccount,
          instagramBusinessAccountId: instagramBusinessAccount?.id || null,
          instagramResolvedUsername: instagramBusinessAccount?.username || null
        });
      }

      // Sempre garante a conexão do Page no canal "facebook".
      // Isso evita o bug onde a conexão do facebook não é criada quando o Graph já traz o IG linked.
      pages.push({
        companyId,
        name,
        facebookUserId: facebookUserId,
        facebookPageUserId: id,
        facebookUserToken: acessTokenPage,
        tokenMeta: facebookUserToken,
        isDefault: false,
        channel: "facebook",
        status: "CONNECTED",
        greetingMessage: "",
        farewellMessage: "",
        queueIds: [],
        isMultidevice: false,
        importInstagramAccountMessages: Boolean(
          (req.body as any)?.importInstagramAccountMessages
        )
      });

      // Inscreve webhook na Página do Facebook (necessário para Messenger + IG via Página).
      try {
        await subscribeApp(id, acessTokenPage, "page");
      } catch (err: any) {
        logger.warn("[storeFacebook] Falha ao inscrever webhook na Página do Facebook.", {
          facebookPageId: id,
          error: err?.message
        });
      }

      // Se conseguir resolver o IG business account, cria também a conexão "instagram" e subscreve webhooks nela.
      if (addInstagram) {
        if (instagramBusinessAccount) {
          const { id: instagramId, username, name: instagramName } = instagramBusinessAccount;
          const igLabel =
            [username, instagramName, instagramId].find(
              (v) => v != null && String(v).trim() !== "" && String(v) !== "undefined"
            ) || "instagram";

          pages.push({
            companyId,
            name: `Insta ${igLabel}`,
            facebookUserId: facebookUserId,
            facebookPageUserId: instagramId,
            facebookUserToken: acessTokenPage,
            tokenMeta: facebookUserToken,
            isDefault: false,
            channel: "instagram",
            status: "CONNECTED",
            greetingMessage: "",
            farewellMessage: "",
            queueIds: [],
            isMultidevice: false
          });

          // Obrigatório no IG id: sem subscribed_apps com campos válidos de Instagram,
          // a Meta NÃO envia object=instagram (DMs) para o webhook do CRM.
          try {
            await subscribeApp(instagramId, acessTokenPage, "instagram");
          } catch (err: any) {
            logger.warn("[storeFacebook] Falha ao inscrever webhook na conta do Instagram.", {
              instagramBusinessAccountId: instagramId,
              error: err?.message
            });
          }
          // Reinscreve a Página para garantir campos de messaging após vincular IG
          try {
            await subscribeApp(id, acessTokenPage, "page");
          } catch (err: any) {
            logger.warn("[storeFacebook] Reinscrição webhook Página após IG falhou.", {
              facebookPageId: id,
              error: err?.message
            });
          }
        } else {
          logger.info("[storeFacebook] Instagram não retornado explicitamente na Graph API. Criando conexão vinculada via Página do Facebook...", {
            companyId,
            pageId: id,
            pageName: name
          });

          pages.push({
            companyId,
            name: "Insta @pajotecnologia",
            facebookUserId: facebookUserId,
            facebookPageUserId: id,
            facebookUserToken: acessTokenPage,
            tokenMeta: facebookUserToken,
            isDefault: false,
            channel: "instagram",
            status: "CONNECTED",
            greetingMessage: "",
            farewellMessage: "",
            queueIds: [],
            isMultidevice: false
          });

          try {
            await subscribeApp(id, acessTokenPage, "page");
          } catch (err: any) {
            logger.warn("[storeFacebook] Reinscrição webhook Página falhou.", {
              facebookPageId: id,
              error: err?.message
            });
          }
        }
      }
    }

    if (addInstagram && !pages.some((p) => p.channel === "instagram")) {
      const pageNames = pages.filter((p) => p.channel === "facebook").map((p) => p.name).join(", ");
      logger.warn("[storeFacebook] Pedido Instagram sem conta Business na Página", {
        companyId,
        facebookUserId,
        facebookPagesFound: pages.filter((p) => p.channel === "facebook").length
      });
      return res.status(400).json({
        error:
          `A Página '${pageNames || "do Facebook"}' foi conectada, mas a Meta não identificou uma conta Instagram Business vinculada a ela. Verifique no app do Instagram se sua conta está configurada como Conta Profissional (Comercial ou Criador de Conteúdo) e com permissão de mensagens ativada.`
      });
    }

    if (!pages.length) {
      return res.status(400).json({
        error:
          "Nenhuma Página do Facebook encontrada para esta conta. Vincule uma página em facebook.com/pages."
      });
    }

    for await (const pageConection of pages) {
      const exist = await Whatsapp.findOne({
        where: {
          facebookPageUserId: pageConection.facebookPageUserId,
          channel: pageConection.channel,
          companyId
        }
      });

      let whatsapp;
      if (exist) {
        await exist.update({
          ...pageConection
        });
        whatsapp = exist;
      } else {
        const created = await CreateWhatsAppService(pageConection);
        whatsapp = created.whatsapp;
      }

      io.of("/" + String(companyId)).emit(`company-${companyId}-whatsapp`, {
        action: "update",
        whatsapp
      });
    }
    logger.info("[storeFacebook] Conexão(ões) criada(s) com sucesso", { companyId, pagesCount: pages.length });

    // Reconfirma inscrição app-level (page + instagram) no callback do CRM.
    const appWebhooks = await ensureMetaAppWebhookSubscriptions();

    return res.status(200).json({
      ok: true,
      count: pages.length,
      connections: pages.map((p) => ({
        channel: p.channel,
        name: p.name,
        facebookPageUserId: p.facebookPageUserId
      })),
      appWebhooks
    });
  } catch (error: any) {
    logger.error("[storeFacebook] Erro ao conectar Facebook/Instagram", {
      message: error?.message,
      stack: error?.stack,
      responseStatus: error?.response?.status,
      responseData: error?.response?.data
    });

    const message = error?.message;
    if (message === "ERR_FETCHING_FB_PAGES") {
      return res.status(400).json({
        error: "Nenhuma página do Facebook encontrada para esta conta ou token expirado. Tente fazer login novamente."
      });
    }
    if (message === "ERR_FETCHING_FB_USER_TOKEN") {
      return res.status(400).json({
        error: "Não foi possível validar o token. Verifique FACEBOOK_APP_ID e FACEBOOK_APP_SECRET no servidor."
      });
    }
    if (message === "ERR_SUBSCRIBING_PAGE_TO_MESSAGE_WEBHOOKS") {
      return res.status(400).json({
        error: "Erro ao inscrever a página no webhook. Verifique as permissões do app na Meta."
      });
    }

    return res.status(400).json({
      error: "Erro ao conectar ao Facebook. Tente novamente ou verifique as permissões do app."
    });
  }
};

/**
 * Instagram Login (instagram_business_* — App Review Advanced Access).
 * O fluxo antigo via Facebook Login / Página NÃO recebe DMs de clientes sem
 * Advanced Access em instagram_manage_messages; este fluxo usa as permissões
 * já aprovadas no app e inscreve webhooks em graph.instagram.com.
 */
export const getInstagramOAuthConfig = async (
  _req: Request,
  res: Response
): Promise<Response> => {
  const {
    getInstagramAppId,
    getInstagramAppSecret,
    getInstagramUnifiedConfigId,
    getMetaAppId,
    getMetaAppSecret
  } = await import("../helpers/getMetaAppCredentials");
  const appId = getInstagramAppId();
  const facebookAppId = getMetaAppId();
  const unifiedConfigId = getInstagramUnifiedConfigId();
  const hasSecret = Boolean(getInstagramAppSecret());
  const hasFacebookSecret = Boolean(getMetaAppSecret());
  const missingVars: string[] = [];
  if (!appId) missingVars.push("INSTAGRAM_APP_ID");
  if (!hasSecret) missingVars.push("INSTAGRAM_APP_SECRET");

  const backendUrl = resolveBackendBaseUrl();
  const webhookCallbackUrl = /^https:\/\//i.test(backendUrl)
    ? `${backendUrl.replace(/\/$/, "")}/webhook`
    : null;
  const sameAsFacebookAppId = Boolean(
    appId && facebookAppId && String(appId) === String(facebookAppId)
  );

  return res.status(200).json({
    appId: appId || null,
    facebookAppId: facebookAppId || "1694035698920340",
    unifiedConfigId: unifiedConfigId || null,
    unifiedConfigured: Boolean(facebookAppId && hasFacebookSecret && unifiedConfigId),
    configured: Boolean(appId && hasSecret && !sameAsFacebookAppId),
    hasSecret,
    sameAsFacebookAppId,
    missingVars,
    facebookConfigured: Boolean(facebookAppId && hasFacebookSecret),
    redirectPath: "/connections/instagram-oauth",
    webhookCallbackUrl,
    verifyTokenHint: (process.env.VERIFY_TOKEN || "whaticket").trim()
  });
};

export const storeInstagramLogin = async (
  req: Request,
  res: Response
): Promise<Response> => {
  try {
    const { code, redirectUri } = req.body as {
      code?: string;
      redirectUri?: string;
    };
    const { companyId } = req.user;
    const cleanCode = String(code || "").replace(/#_$/, "").trim();

    if (!cleanCode || !redirectUri) {
      return res.status(400).json({
        error: "Código OAuth do Instagram ou redirectUri ausente."
      });
    }

    const {
      exchangeInstagramAuthorizationCode,
      exchangeInstagramLongLivedToken,
      getInstagramLoginProfile,
      subscribeInstagramLoginWebhooks,
      INSTAGRAM_LOGIN_PROVIDER
    } = await import("../services/FacebookServices/instagramLoginAPI");

    logger.info("[storeInstagramLogin] Início", {
      companyId,
      redirectUri,
      codeLen: cleanCode.length
    });

    try {
      await ensureMetaAppWebhookSubscriptions();
    } catch (err: any) {
      logger.warn("[storeInstagramLogin] ensureMetaAppWebhookSubscriptions falhou", {
        error: err?.message
      });
    }

    const short = await exchangeInstagramAuthorizationCode(cleanCode, redirectUri);
    const longLived = await exchangeInstagramLongLivedToken(short.accessToken);
    const profile = await getInstagramLoginProfile(longLived.accessToken);
    const subscribe = await subscribeInstagramLoginWebhooks(longLived.accessToken);

    const igLabel =
      [profile.username, profile.name, profile.id].find(
        (v) => v != null && String(v).trim() !== "" && String(v) !== "undefined"
      ) || "instagram";

    const connectionPayload = {
      companyId,
      name: `Insta ${igLabel}`,
      facebookUserId: String(profile.appScopedId || short.userId || profile.id),
      facebookPageUserId: profile.id,
      facebookUserToken: longLived.accessToken,
      tokenMeta: longLived.accessToken,
      provider: INSTAGRAM_LOGIN_PROVIDER,
      isDefault: false,
      channel: "instagram",
      status: "CONNECTED",
      greetingMessage: "",
      farewellMessage: "",
      queueIds: [],
      isMultidevice: false,
      importInstagramAccountMessages: false
    };

    const exist = await Whatsapp.findOne({
      where: {
        facebookPageUserId: profile.id,
        channel: "instagram",
        companyId
      }
    });

    const io = getIO();
    let whatsapp;
    if (exist) {
      await exist.update(connectionPayload);
      whatsapp = exist;
    } else {
      const created = await CreateWhatsAppService(connectionPayload as any);
      whatsapp = created.whatsapp;
    }

    io.of("/" + String(companyId)).emit(`company-${companyId}-whatsapp`, {
      action: "update",
      whatsapp
    });

    logger.info("[storeInstagramLogin] Conexão Instagram Login OK", {
      companyId,
      connectionId: whatsapp?.id,
      igId: profile.id,
      username: profile.username,
      subscribeOk: subscribe.ok
    });

    return res.status(200).json({
      ok: true,
      count: 1,
      connectionId: whatsapp?.id,
      provider: INSTAGRAM_LOGIN_PROVIDER,
      subscribe,
      connections: [
        {
          channel: "instagram",
          name: connectionPayload.name,
          facebookPageUserId: profile.id,
          username: profile.username
        }
      ],
      nextSteps: subscribe.ok
        ? [
            "Envie um DM de teste para @ " +
              (profile.username || "sua conta") +
              " a partir de outra conta Instagram."
          ]
        : [
            subscribe.error ||
              "Falha ao inscrever subscribed_apps no Instagram Login — reconecte ou confira o produto Instagram no Meta Developers.",
            "No Instagram do celular: Configurações → Mensagens → Controles → Ferramentas conectadas → Ativar 'Permitir acesso às mensagens'."
          ]
    });
  } catch (error: any) {
    logger.error("[storeInstagramLogin] Erro", {
      message: error?.message,
      responseStatus: error?.response?.status,
      responseData: error?.response?.data
    });

    const apiMsg =
      error?.response?.data?.error_message ||
      error?.response?.data?.error?.message ||
      error?.message;

    if (
      String(apiMsg || "").includes("ERR_INSTAGRAM_APP_ID_MISSING") ||
      String(apiMsg || "").toLowerCase().includes("instagram app id")
    ) {
      return res.status(400).json({
        error:
          "Configuração de Instagram pendente: Este canal é opcional e requer a configuração de INSTAGRAM_APP_ID e INSTAGRAM_APP_SECRET nas variáveis de ambiente do Coolify/servidor pelo administrador. Se você utiliza apenas o WhatsApp, nenhuma ação é necessária."
      });
    }

    if (
      String(apiMsg || "").toLowerCase().includes("redirect_uri") ||
      String(apiMsg || "").toLowerCase().includes("redirect uri")
    ) {
      return res.status(400).json({
        error:
          "Redirect URI do Instagram Login não autorizado no Meta Developers. Em Instagram → API setup with Instagram login, adicione exatamente a URL de callback do CRM (ex.: https://example.com/connections/instagram-oauth)."
      });
    }

    return res.status(400).json({
      error:
        apiMsg ||
        "Erro ao conectar Instagram Login. Confira o produto Instagram no app Meta e as permissões instagram_business_*."
    });
  }
};

/**
 * Instagram API com Login Unificado (Facebook Login for Business + config_id).
 * Gera System User Access Token (SUAT) sem exigir Página do Facebook prévia.
 */
export const storeInstagramUnifiedLogin = async (
  req: Request,
  res: Response
): Promise<Response> => {
  try {
    const { code, accessToken: directToken, userId, redirectUri, configId } = req.body as {
      code?: string;
      accessToken?: string;
      userId?: string;
      redirectUri?: string;
      configId?: string;
    };
    const { companyId } = req.user;

    if (!code && !directToken) {
      return res.status(400).json({
        error: "Código OAuth ou token do Login Unificado ausente."
      });
    }

    const {
      exchangeUnifiedLoginCode,
      discoverUnifiedInstagramAccounts,
      subscribeUnifiedInstagramWebhooks,
      INSTAGRAM_UNIFIED_PROVIDER
    } = await import("../services/FacebookServices/instagramUnifiedLoginAPI");

    logger.info("[storeInstagramUnifiedLogin] Início", {
      companyId,
      hasCode: Boolean(code),
      hasDirectToken: Boolean(directToken),
      configId: configId || null
    });

    const appWebhooks = await ensureMetaAppWebhookSubscriptions().catch((err: any) => {
      logger.warn("[storeInstagramUnifiedLogin] ensureMetaAppWebhookSubscriptions falhou", {
        error: err?.message
      });
      return { ok: false, error: err?.message };
    });

    const suat = code
      ? (await exchangeUnifiedLoginCode(code, redirectUri)).accessToken
      : String(directToken).trim();

    const { accounts, debugUserId } = await discoverUnifiedInstagramAccounts(suat);
    if (!accounts.length) {
      return res.status(400).json({
        error:
          "Login autorizado, mas nenhuma conta profissional do Instagram foi compartilhada no portfólio. Refaça o login marcando a conta Instagram Business/Creator desejada."
      });
    }

    const io = getIO();
    const createdConnections: any[] = [];
    let anySubscribeOk = false;

    for (const acc of accounts) {
      const sub = await subscribeUnifiedInstagramWebhooks(
        acc.id,
        acc.pageToken || suat,
        acc.pageId,
        acc.pageToken
      );
      if (sub.ok) anySubscribeOk = true;

      const igLabel =
        [acc.username, acc.name, acc.id].find(
          (v) => v != null && String(v).trim() !== "" && String(v) !== "undefined"
        ) || "instagram";

      const connectionPayload = {
        companyId,
        name: `Insta ${igLabel}`,
        facebookUserId: String(debugUserId || userId || acc.pageId || acc.id),
        facebookPageUserId: acc.id,
        facebookUserToken: acc.pageToken || suat,
        tokenMeta: suat,
        provider: INSTAGRAM_UNIFIED_PROVIDER,
        isDefault: false,
        channel: "instagram",
        status: "CONNECTED",
        greetingMessage: "",
        farewellMessage: "",
        queueIds: [],
        isMultidevice: false,
        importInstagramAccountMessages: false
      };

      const exist = await Whatsapp.findOne({
        where: {
          facebookPageUserId: acc.id,
          channel: "instagram",
          companyId
        }
      });

      let whatsapp;
      if (exist) {
        await exist.update(connectionPayload);
        whatsapp = exist;
      } else {
        const created = await CreateWhatsAppService(connectionPayload as any);
        whatsapp = created.whatsapp;
      }

      io.of("/" + String(companyId)).emit(`company-${companyId}-whatsapp`, {
        action: "update",
        whatsapp
      });

      createdConnections.push({
        id: whatsapp?.id,
        channel: "instagram",
        name: connectionPayload.name,
        facebookPageUserId: acc.id,
        username: acc.username,
        subscribe: sub
      });
    }

    logger.info("[storeInstagramUnifiedLogin] Conexão OK", {
      companyId,
      count: createdConnections.length,
      anySubscribeOk
    });

    return res.status(200).json({
      ok: true,
      count: createdConnections.length,
      connectionId: createdConnections[0]?.id,
      provider: INSTAGRAM_UNIFIED_PROVIDER,
      subscribe: { ok: anySubscribeOk },
      appWebhooks,
      connections: createdConnections
    });
  } catch (error: any) {
    logger.error("[storeInstagramUnifiedLogin] Erro", {
      message: error?.message,
      responseStatus: error?.response?.status,
      responseData: error?.response?.data
    });

    const apiMsg =
      error?.response?.data?.error?.message ||
      error?.response?.data?.error_message ||
      error?.message;

    return res.status(400).json({
      error:
        apiMsg ||
        "Erro ao conectar Instagram (Login Unificado). Verifique FACEBOOK_APP_ID e FACEBOOK_APP_SECRET no servidor."
    });
  }
};

export const show = async (req: Request, res: Response): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId, id: userId } = req.user;
  const { session } = req.query as QueryParams;

  const whatsapp = await ShowWhatsAppService(whatsappId, companyId, session, +userId);

  return res.status(200).json(whatsapp);
};

export const update = async (req: Request, res: Response): Promise<Response> => {
  const { whatsappId } = req.params;
  const whatsappData = req.body;
  const { companyId, id: userId } = req.user;

  // Sanitização de dados críticos no update também
  if (whatsappData.token) whatsappData.token = whatsappData.token.trim();
  if (whatsappData.phone_number_id) whatsappData.phone_number_id = whatsappData.phone_number_id.trim();
  if (whatsappData.waba_id) whatsappData.waba_id = whatsappData.waba_id.trim();
  if (whatsappData.send_token) {
    whatsappData.send_token = whatsappData.send_token.replace(/\s+/g, "").trim();
  }

  const { whatsapp, oldDefaultWhatsapp } = await UpdateWhatsAppService({
    whatsappData,
    whatsappId,
    companyId,
    requestUserId: +userId
  });

  if (whatsapp.channel === "whatsapp_oficial" && !isExternalApiConfigured()) {
    const token = getMetaAccessToken(whatsapp);
    if (token) {
      const validation = await validateMetaAccessToken(
        token,
        whatsapp.phone_number_id
      );
      if (!validation.valid) {
        throw new AppError(
          validation.error || "Token Meta inválido após atualização",
          400
        );
      }
    }
    try {
      await finalizeWhatsAppOficialConnection(whatsapp);
    } catch (error: any) {
      logger.warn(
        `[WABA] Falha ao re-finalizar conexão ${whatsapp.id}: ${error?.message}`
      );
    }
    if (!isExternalApiConfigured()) {
      try {
        await syncWhatsAppMetaPhoneProfile(whatsapp);
      } catch (syncErr: any) {
        logger.warn(
          `[WABA] Falha sync perfil Meta ${whatsapp.id}: ${syncErr?.message}`
        );
      }
    }
  }

  const io = getIO();
  io.of(String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
    action: "update",
    whatsapp
  });

  if (oldDefaultWhatsapp) {
    io.of(String(oldDefaultWhatsapp.companyId)).emit(`company-${oldDefaultWhatsapp.companyId}-whatsapp`, {
      action: "update",
      whatsapp: oldDefaultWhatsapp
    });
  }

  return res.status(200).json(whatsapp);
};

export const closedTickets = async (req: Request, res: Response) => {
  const { whatsappId } = req.params;

  closeTicketsImported(whatsappId);

  return res.status(200).json("whatsapp");
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId, profile, id: userId } = req.user;
  const io = getIO();

  // Mesma regra de restart: admin ou usuário com conexões habilitadas (req.user.super do JWT nunca é preenchido).
  const requestUser = await User.findByPk(userId);
  const { allowConnections } = requestUser || { allowConnections: "disabled" as const };
  if (profile !== "admin" && allowConnections === "disabled") {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  const whatsapp = await ShowWhatsAppService(whatsappId, companyId, undefined, +userId);

  if (whatsapp.channel === "whatsapp") {
    /** Encerra socket antes do DELETE; falhas aqui não podem impedir remoção no BD. */
    try {
      await removeWbot(+whatsappId, true);
    } catch (err) {
      logger.error({ err, whatsappId }, "removeWbot failed during whatsapp delete");
    }
    try {
      await DeleteBaileysService(whatsappId);
    } catch (err) {
      logger.error({ err, whatsappId }, "DeleteBaileysService failed during whatsapp delete");
    }
    await DeleteWhatsAppService(whatsappId);
    try {
      await cacheLayer.delFromPattern(`sessions:${whatsappId}:*`);
    } catch (err) {
      logger.error({ err, whatsappId }, "cache del failed during whatsapp delete");
    }

    io.of(String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
      action: "delete",
      whatsappId: +whatsappId
    });
  }

  if (whatsapp.channel === "whatsapp_oficial") {
    await Whatsapp.destroy({
      where: {
        id: +whatsappId
      }
    });

    try {
      await DeleteConnectionWhatsAppOficial(whatsapp.waba_webhook_id);
    } catch (error) {
      logger.info("ERROR", error);
    }

    io.of(String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
      action: "delete",
      whatsappId: +whatsappId
    });
  }

  if (whatsapp.channel === "facebook" || whatsapp.channel === "instagram") {
    const { facebookUserToken } = whatsapp;

    const getAllSameToken = await Whatsapp.findAll({
      where: {
        facebookUserToken
      }
    });

    await Whatsapp.destroy({
      where: {
        facebookUserToken
      }
    });

    for await (const whatsapp of getAllSameToken) {
      io.of(String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
        action: "delete",
        whatsappId: whatsapp.id
      });
    }
  }

  const removedKnownChannel =
    whatsapp.channel === "whatsapp" ||
    whatsapp.channel === "whatsapp_oficial" ||
    whatsapp.channel === "facebook" ||
    whatsapp.channel === "instagram";

  if (!removedKnownChannel) {
    await DeleteWhatsAppService(whatsappId);
    io.of(String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
      action: "delete",
      whatsappId: +whatsappId
    });
  }

  return res.status(200).json({ message: "Session disconnected." });
};

export const restart = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId, profile, id } = req.user;

  const user = await User.findByPk(id);
  const { allowConnections } = user;

  if (profile !== "admin" && allowConnections === "disabled") {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  await restartWbot(companyId);

  return res.status(200).json({ message: "Whatsapp restart." });
};

export const listAll = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const { session } = req.query as QueryParams;
  const requestUser = await User.findByPk(req.user.id, { attributes: ["super"] });
  const scopeCompanyId = requestUser?.super ? undefined : companyId;
  const whatsapps = await ListAllWhatsAppsService({ session, companyId: scopeCompanyId });
  return res.status(200).json(whatsapps);
};

export const updateAdmin = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const whatsappData = req.body;
  const { companyId } = req.user;

  const { whatsapp, oldDefaultWhatsapp } = await UpdateWhatsAppServiceAdmin({
    whatsappData,
    whatsappId,
    companyId
  });

  const io = getIO();
  io.of(String(companyId)).emit(`admin-whatsapp`, {
    action: "update",
    whatsapp
  });

  if (oldDefaultWhatsapp) {
    io.of(String(companyId)).emit(`admin-whatsapp`, {
      action: "update",
      whatsapp: oldDefaultWhatsapp
    });
  }

  return res.status(200).json(whatsapp);
};

export const removeAdmin = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId } = req.user;
  const io = getIO();
  console.log("REMOVING WHATSAPP ADMIN", whatsappId);
  const whatsapp = await ShowWhatsAppService(whatsappId, companyId);

  if (whatsapp.channel === "whatsapp") {
    try {
      await removeWbot(+whatsappId, true);
    } catch (err) {
      logger.error({ err, whatsappId }, "removeWbot failed during whatsapp delete (admin)");
    }
    try {
      await DeleteBaileysService(whatsappId);
    } catch (err) {
      logger.error({ err, whatsappId }, "DeleteBaileysService failed during whatsapp delete (admin)");
    }
    await DeleteWhatsAppService(whatsappId);
    try {
      await cacheLayer.delFromPattern(`sessions:${whatsappId}:*`);
    } catch (err) {
      logger.error({ err, whatsappId }, "cache del failed during whatsapp delete (admin)");
    }

    io.of(String(companyId)).emit(`admin-whatsapp`, {
      action: "delete",
      whatsappId: +whatsappId
    });
  }

  if (whatsapp.channel === "whatsapp_oficial") {
    await Whatsapp.destroy({
      where: {
        id: +whatsappId
      }
    });

    try {
      await DeleteConnectionWhatsAppOficial(whatsapp.waba_webhook_id);
    } catch (error) {
      logger.info("ERROR", error);
    }

    io.of(String(whatsapp.companyId)).emit(`company-${whatsapp.companyId}-whatsapp`, {
      action: "delete",
      whatsappId: +whatsappId
    });
  }

  if (whatsapp.channel === "facebook" || whatsapp.channel === "instagram") {
    const { facebookUserToken } = whatsapp;

    const getAllSameToken = await Whatsapp.findAll({
      where: {
        facebookUserToken
      }
    });

    await Whatsapp.destroy({
      where: {
        facebookUserToken
      }
    });

    for await (const whatsapp of getAllSameToken) {
      io.of(String(companyId)).emit(`company-${companyId}-whatsapp`, {
        action: "delete",
        whatsappId: whatsapp.id
      });
    }
  }

  const removedKnownChannelAdmin =
    whatsapp.channel === "whatsapp" ||
    whatsapp.channel === "whatsapp_oficial" ||
    whatsapp.channel === "facebook" ||
    whatsapp.channel === "instagram";

  if (!removedKnownChannelAdmin) {
    await DeleteWhatsAppService(whatsappId);
    io.of(String(companyId)).emit(`company-${companyId}-whatsapp`, {
      action: "delete",
      whatsappId: +whatsappId
    });
  }

  return res.status(200).json({ message: "Session disconnected." });
};

export const showAdmin = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId } = req.user;
  // console.log("SHOWING WHATSAPP ADMIN", whatsappId)
  const whatsapp = await ShowWhatsAppServiceAdmin(whatsappId);

  return res.status(200).json(whatsapp);
};

export const repairMetaMessenger = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId } = req.user;

  const whatsapp = await Whatsapp.findByPk(whatsappId);
  if (!whatsapp || whatsapp.companyId !== companyId) {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  if (!["facebook", "instagram"].includes(whatsapp.channel)) {
    throw new AppError("Conexão não é Facebook/Instagram Meta", 400);
  }

  const token = whatsapp.facebookUserToken;
  if (!token) {
    throw new AppError("Token Meta ausente — reconecte a integração.", 400);
  }

  const results: any = {
    connectionId: whatsapp.id,
    channel: whatsapp.channel,
    provider: whatsapp.provider,
    facebookPageUserId: whatsapp.facebookPageUserId,
    appWebhooks: null,
    appSubscriptionsListed: null,
    pageSubscribe: null,
    igSubscribe: null,
    subscribedApps: null,
    siblingPageId: null,
    nextSteps: [] as string[]
  };

  try {
    results.appWebhooks = await ensureMetaAppWebhookSubscriptions();
  } catch (err: any) {
    results.appWebhooks = { ok: false, error: err?.message };
  }

  try {
    results.appSubscriptionsListed = await listMetaAppWebhookSubscriptions();
  } catch (err: any) {
    results.appSubscriptionsListed = {
      ok: false,
      error: err?.message
    };
  }

  // Instagram Login Unificado (Facebook Login for Business + SUAT em graph.facebook.com)
  if (
    whatsapp.channel === "instagram" &&
    String(whatsapp.provider || "") === "instagram_unified"
  ) {
    const { subscribeUnifiedInstagramWebhooks } = await import(
      "../services/FacebookServices/instagramUnifiedLoginAPI"
    );
    const { syncInstagramDirectMessages } = await import(
      "../services/FacebookServices/SyncInstagramDMsService"
    );

    const igId = String(whatsapp.facebookPageUserId || "").trim();
    const sub = igId
      ? await subscribeUnifiedInstagramWebhooks(igId, token)
      : { ok: false, error: "ID da conta Instagram ausente na conexão." };

    results.igSubscribe = {
      ok: sub.ok,
      igId,
      error: sub.error,
      via: "instagram_unified"
    };

    if (!sub.ok) {
      results.nextSteps.push(
        sub.error ||
          "Falha ao reinscrever webhooks do Instagram (Login Unificado) — reconecte a conta."
      );
      results.nextSteps.push(
        "No app Instagram: Configurações → Mensagens → Controles → Ferramentas conectadas → Permitir acesso às mensagens."
      );
    }

    try {
      results.dmSync = await syncInstagramDirectMessages(whatsapp);
      if (results.dmSync?.imported > 0) {
        results.nextSteps.unshift(
          `Importadas ${results.dmSync.imported} mensagem(ns) recentes das DMs.`
        );
      }
    } catch (syncErr: any) {
      results.dmSync = { ok: false, error: syncErr?.message };
    }

    logger.info("[repairMetaMessenger] Instagram Unified concluído", {
      companyId,
      connectionId: whatsapp.id,
      igOk: sub.ok,
      appOk: results.appWebhooks?.ok,
      imported: results.dmSync?.imported
    });

    return res.status(200).json({
      ...results,
      hasIgObject: true,
      hasPageObject: true,
      needsInstagramLoginReconnect: false,
      ok: !!results.appWebhooks?.ok && !!sub.ok
    });
  }

  // Instagram Login: inscrição em graph.instagram.com (não usa Page subscribed_apps).
  if (
    whatsapp.channel === "instagram" &&
    String(whatsapp.provider || "") === "instagram_login"
  ) {
    const { subscribeInstagramLoginWebhooks } = await import(
      "../services/FacebookServices/instagramLoginAPI"
    );
    const { syncInstagramDirectMessages } = await import(
      "../services/FacebookServices/SyncInstagramDMsService"
    );
    const sub = await subscribeInstagramLoginWebhooks(token);
    results.igSubscribe = {
      ok: sub.ok,
      igId: whatsapp.facebookPageUserId,
      error: sub.error,
      via: "instagram_login"
    };
    if (!sub.ok) {
      results.nextSteps.push(
        sub.error ||
          "Falha ao reinscrever webhooks Instagram Login — reconecte a conta."
      );
      results.nextSteps.push(
        "No app Instagram: Configurações → Mensagens → Controles → Ferramentas conectadas → Permitir acesso às mensagens."
      );
    }

    try {
      results.dmSync = await syncInstagramDirectMessages(whatsapp);
      if (results.dmSync?.imported > 0) {
        results.nextSteps.unshift(
          `Importadas ${results.dmSync.imported} mensagem(ns) recentes das DMs.`
        );
      }
    } catch (syncErr: any) {
      results.dmSync = { ok: false, error: syncErr?.message };
    }

    logger.info("[repairMetaMessenger] Instagram Login concluído", {
      companyId,
      connectionId: whatsapp.id,
      igOk: sub.ok,
      appOk: results.appWebhooks?.ok,
      imported: results.dmSync?.imported
    });

    return res.status(200).json({
      ...results,
      hasIgObject: true,
      hasPageObject: true,
      needsInstagramLoginReconnect: false,
      ok: !!results.appWebhooks?.ok && !!sub.ok
    });
  }

  // Página irmã (mesmo admin) — Instagram Messaging via Messenger Platform depende da Página.
  let pageId = whatsapp.channel === "facebook" ? whatsapp.facebookPageUserId : null;
  if (!pageId && whatsapp.facebookUserId) {
    const sibling = await Whatsapp.findOne({
      where: {
        companyId,
        channel: "facebook",
        facebookUserId: whatsapp.facebookUserId,
        status: "CONNECTED"
      }
    });
    if (sibling?.facebookPageUserId) {
      pageId = sibling.facebookPageUserId;
      results.siblingPageId = pageId;
    }
  }

  if (!pageId && whatsapp.channel === "instagram" && whatsapp.facebookPageUserId) {
    pageId = whatsapp.facebookPageUserId;
    results.siblingPageId = pageId;
  }

  if (pageId) {
    try {
      await subscribeApp(pageId, token, "page");
      results.pageSubscribe = { ok: true, pageId };
      results.subscribedApps = await getSubscribedApps(pageId, token);
    } catch (err: any) {
      results.pageSubscribe = { ok: false, pageId, error: err?.message };
    }
  } else if (whatsapp.channel === "instagram") {
    results.pageSubscribe = {
      ok: false,
      error:
        "Página do Facebook irmã não encontrada. Reconecte o Instagram (cria Página + IG juntos)."
    };
  }

  if (whatsapp.channel === "instagram" && whatsapp.facebookPageUserId) {
    try {
      await subscribeApp(whatsapp.facebookPageUserId, token, "instagram");
      results.igSubscribe = { ok: true, igId: whatsapp.facebookPageUserId };
    } catch (err: any) {
      results.igSubscribe = {
        ok: false,
        igId: whatsapp.facebookPageUserId,
        error: err?.message
      };
    }
  }

  const listed = Array.isArray(results.appSubscriptionsListed?.data)
    ? results.appSubscriptionsListed.data
    : Array.isArray(results.appSubscriptionsListed)
      ? results.appSubscriptionsListed
      : [];
  const hasIgObject = listed.some(
    (s: any) => String(s?.object || "").toLowerCase() === "instagram"
  );
  const hasPageObject = listed.some(
    (s: any) => String(s?.object || "").toLowerCase() === "page"
  );

  if (!results.appWebhooks?.ok || !hasIgObject) {
    results.nextSteps.push(
      "No Meta Developers → Webhooks, confira o objeto Instagram com o campo messages e callback HTTPS do backend (/webhook)."
    );
  }
  if (!hasPageObject) {
    results.nextSteps.push(
      "Assine também o objeto Page (messages) no app — necessário para Messenger e parte do Instagram Direct."
    );
  }
  if (results.pageSubscribe && results.pageSubscribe.ok === false) {
    results.nextSteps.push(
      "Falha ao inscrever a Página em subscribed_apps — reconecte Facebook/Instagram no CRM."
    );
  }

  let dmSync: any = null;
  if (whatsapp.channel === "instagram") {
    try {
      const { syncInstagramDirectMessages } = await import(
        "../services/FacebookServices/SyncInstagramDMsService"
      );
      dmSync = await syncInstagramDirectMessages(whatsapp);
      results.dmSync = dmSync;
      if (dmSync?.imported > 0) {
        results.nextSteps.unshift(
          `Importadas ${dmSync.imported} mensagem(ns) recentes das DMs.`
        );
      }
    } catch (syncErr: any) {
      results.dmSync = { ok: false, error: syncErr?.message };
    }

    results.nextSteps.unshift(
      "Esta conexão usa Facebook Login/Página. Suas permissões aprovadas são instagram_business_* — apague esta conexão e reconecte com Instagram Login (botão principal em Integrações → Instagram) para receber DMs de clientes."
    );
  } else {
    results.nextSteps.push(
      "Se o app está Published mas as DMs de clientes não chegam: em App Review → Permissions, peça Advanced Access para pages_messaging."
    );
  }
  results.nextSteps.push(
    "No Alert Inbox do app Meta, se houver “Webhooks Disabled”, abra e confirme; este reparo reinscreve os webhooks."
  );

  const needsInstagramLoginReconnect =
    whatsapp.channel === "instagram" &&
    String(whatsapp.provider || "") !== "instagram_login";

  logger.info("[repairMetaMessenger] Concluído", {
    companyId,
    connectionId: whatsapp.id,
    channel: whatsapp.channel,
    pageOk: results.pageSubscribe?.ok,
    igOk: results.igSubscribe?.ok,
    appOk: results.appWebhooks?.ok,
    hasIgObject,
    hasPageObject,
    imported: dmSync?.imported,
    needsInstagramLoginReconnect
  });

  return res.status(200).json({
    ...results,
    hasIgObject,
    hasPageObject,
    needsInstagramLoginReconnect,
    ok:
      !!results.appWebhooks?.ok &&
      (whatsapp.channel === "facebook"
        ? !!results.pageSubscribe?.ok
        : !!(results.pageSubscribe?.ok || results.igSubscribe?.ok))
  });
};

export const repairOficial = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId } = req.user;

  const whatsapp = await Whatsapp.findByPk(whatsappId);
  if (!whatsapp || whatsapp.companyId !== companyId) {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  if (whatsapp.channel !== "whatsapp_oficial") {
    throw new AppError("Conexão não é WhatsApp API Oficial", 400);
  }

  if (!isExternalApiConfigured()) {
    await repairWhatsAppOficialWebhookUrls();
    await whatsapp.reload();
  }

  const token = getMetaAccessToken(whatsapp);
  let tokenValidation = token
    ? await validateMetaAccessToken(token, whatsapp.phone_number_id)
    : { valid: false, error: "Token não configurado" };

  let tokenRefreshed = false;
  if (!tokenValidation.valid && token) {
    try {
      const { getCompanyMetaEmbeddedConfig } = await import(
        "../services/WhatsAppOficial/companyMetaEmbeddedConfig"
      );
      const { exchangeMetaTokenToLongLived } = await import(
        "../services/WhatsAppOficial/exchangeMetaTokenToLongLived"
      );
      const metaConfig = await getCompanyMetaEmbeddedConfig(companyId);
      const longLived = await exchangeMetaTokenToLongLived(token, {
        clientId: metaConfig.appId,
        clientSecret: metaConfig.appSecret
      });
      if (longLived?.accessToken) {
        await whatsapp.update({ send_token: longLived.accessToken });
        await whatsapp.reload();
        tokenValidation = await validateMetaAccessToken(
          longLived.accessToken,
          whatsapp.phone_number_id
        );
        tokenRefreshed = !!tokenValidation.valid;
      }
    } catch {
      /* mantém validação original */
    }
  }

  const phoneCloud = !isExternalApiConfigured()
    ? await getWhatsAppPhoneCloudStatus(whatsapp)
    : {};

  const wabaSubscription = !isExternalApiConfigured()
    ? await subscribeWabaWebhooks(whatsapp)
    : { success: true, skipped: true };

  const subscribedApps = !isExternalApiConfigured()
    ? await listWabaSubscribedApps(whatsapp)
    : { data: [] };

  const cloudRegistration =
    !isExternalApiConfigured() &&
    phoneCloud.status !== "CONNECTED"
      ? await registerWhatsAppCloudPhone(whatsapp)
      : {
          success: true,
          skipped: true,
          skipReason:
            phoneCloud.status === "CONNECTED"
              ? "already_connected"
              : "not_required"
        };

  const backendUrl = resolveBackendBaseUrl();
  const recommendedWebhook = /^https:\/\//i.test(backendUrl)
    ? `${backendUrl.replace(/\/$/, "")}/v1/webhook/waba`
    : null;

  const webhookHasInternalPort =
    !!whatsapp.waba_webhook &&
    /^https:\/\/[^/]+:(8080|3000|5000)\//i.test(whatsapp.waba_webhook);

  if (!isExternalApiConfigured()) {
    try {
      await syncWhatsAppMetaPhoneProfile(whatsapp);
    } catch {
      /* optional */
    }
  }

  return res.status(200).json({
    ok: true,
    waba_webhook: whatsapp.waba_webhook,
    recommendedWebhook,
    webhookHasInternalPort,
    webhookFixed: whatsapp.waba_webhook === recommendedWebhook,
    tokenValid: tokenValidation.valid,
    tokenError: tokenValidation.error || null,
    tokenRefreshed,
    wabaSubscription,
    subscribedAppsCount: subscribedApps.data?.length || 0,
    subscribedApps: subscribedApps.data,
    cloudRegistration,
    phoneCloudStatus: phoneCloud.status || null,
    phoneCloudStatusHint: describePhoneCloudStatus(phoneCloud.status),
    facebookAppSecretConfigured: !!(process.env.FACEBOOK_APP_SECRET || "").trim(),
    metaWebhookHint:
      (subscribedApps.data?.length || 0) === 0
        ? "Nenhum app inscrito nos webhooks desta WABA — use Reparar conexão após o deploy."
        : "No Meta use exatamente recommendedWebhook (sem :8080). FACEBOOK_APP_SECRET no servidor = App Secret do app Meta."
  });
};

export const metaHealth = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { whatsappId } = req.params;
  const { companyId } = req.user;

  const whatsapp = await Whatsapp.findByPk(whatsappId);
  if (!whatsapp || whatsapp.companyId !== companyId) {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  if (whatsapp.channel !== "whatsapp_oficial") {
    throw new AppError("Conexão não é WhatsApp API Oficial", 400);
  }

  const token = getMetaAccessToken(whatsapp);
  const tokenValidation = token
    ? await validateMetaAccessToken(token, whatsapp.phone_number_id)
    : { valid: false, error: "Token não configurado" };

  const backendUrl = resolveBackendBaseUrl();
  const recommendedWebhook = /^https:\/\//i.test(backendUrl)
    ? `${backendUrl.replace(/\/$/, "")}/v1/webhook/waba`
    : null;

  const webhookHasInternalPort =
    !!whatsapp.waba_webhook &&
    /^https:\/\/[^/]+:(8080|3000|5000)\//i.test(whatsapp.waba_webhook);

  const phoneCloud = !isExternalApiConfigured()
    ? await getWhatsAppPhoneCloudStatus(whatsapp)
    : {};

  if (!isExternalApiConfigured()) {
    try {
      await syncWhatsAppMetaPhoneProfile(whatsapp);
    } catch {
      /* optional */
    }
  }

  return res.status(200).json({
    connectionId: whatsapp.id,
    name: whatsapp.name,
    status: whatsapp.status,
    phone_number_id: whatsapp.phone_number_id,
    waba_id: whatsapp.waba_id,
    waba_webhook: whatsapp.waba_webhook,
    recommendedWebhook,
    webhookIsPublic:
      !!whatsapp.waba_webhook &&
      !/localhost|127\.0\.0\.1/i.test(whatsapp.waba_webhook),
    webhookHasInternalPort,
    webhookMatchesRecommended: whatsapp.waba_webhook === recommendedWebhook,
    phoneCloudStatus: phoneCloud.status || whatsapp.meta_phone_status || null,
    phoneCloudStatusHint: describePhoneCloudStatus(
      phoneCloud.status || whatsapp.meta_phone_status
    ),
    meta_quality_rating: whatsapp.meta_quality_rating || null,
    meta_messaging_limit: whatsapp.meta_messaging_limit || null,
    meta_verified_name: whatsapp.meta_verified_name || null,
    meta_health_synced_at: whatsapp.meta_health_synced_at || null,
    tokenConfigured: !!token,
    tokenLength: token?.length || 0,
    tokenValid: tokenValidation.valid,
    tokenError: tokenValidation.error || null,
    tokenErrorCode: tokenValidation.code || null,
    verifyTokenHint: process.env.VERIFY_TOKEN || "whaticket",
    facebookAppSecretConfigured: !!(process.env.FACEBOOK_APP_SECRET || "").trim(),
    inboundHint:
      phoneCloud.status && phoneCloud.status !== "CONNECTED"
        ? describePhoneCloudStatus(phoneCloud.status)
        : webhookHasInternalPort
          ? "URL no sistema está com porta interna (:8080). No Meta use recommendedWebhook."
          : !tokenValidation.valid
            ? "Token Meta inválido — salve token permanente."
            : !(process.env.FACEBOOK_APP_SECRET || "").trim()
              ? "Configure FACEBOOK_APP_SECRET no servidor (igual ao App Secret do app Meta)."
              : "Se mensagem real não cria ticket, veja os logs do servidor por 'Assinatura rejeitada'."
  });
};

export const syncTemplatesOficial = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId, id: userId } = req.user;
  const { whatsappId } = req.params;

  const whatsapp = await Whatsapp.findByPk(whatsappId);

  if (!whatsapp || whatsapp.companyId !== companyId) {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  let templates: any[] = [];

  if (isExternalApiConfigured()) {
    const data = await getTemplatesWhatsAppOficial(whatsapp.token);
    templates = Array.isArray(data?.data) ? data.data : [];
  } else {
    const metaToken = getMetaAccessToken(whatsapp);
    const wabaId = whatsapp.waba_id;

    if (!metaToken || !wabaId) {
      throw new AppError(
        "Credenciais Meta incompletas (WABA ID ou token de acesso)",
        400
      );
    }

    try {
      const response = await axios.get(
        `https://graph.facebook.com/v21.0/${wabaId}/message_templates`,
        {
          headers: { Authorization: `Bearer ${metaToken}` },
          params: { limit: 250 }
        }
      );
      templates = Array.isArray(response.data?.data) ? response.data.data : [];
    } catch (error: any) {
      const metaError = error?.response?.data?.error;
      const code = metaError?.code;
      const message = metaError?.message || error?.message;

      if (code === 190) {
        throw new AppError(
          "ERR_META_TOKEN_INVALID: Token Meta expirado ou inválido. Gere um novo token permanente no Meta Business e atualize na conexão.",
          400
        );
      }

      throw new AppError(
        message || "Erro ao buscar templates na API oficial do WhatsApp",
        error?.response?.status || 500
      );
    }
  }

  if (templates.length > 0) {
    await Promise.all(
      templates.map(async template => {
        const quickMessage = await QuickMessage.findOne({
          where: {
            metaID: template.id,
            companyId
          },
          include: [
            {
              model: QuickMessageComponent,
              as: "components"
            }
          ]
        });

        if (quickMessage) {
          await quickMessage.update({
            message: template.components?.find((c: any) => c.type === 'BODY' || c.type === 'body')?.text || template.name,
            category: template.category,
            status: template.status,
            language: template.language
          });

          if (template?.components?.length > 0) {
            if (quickMessage?.components?.length > 0) {
              try {
                await QuickMessageComponent.destroy({
                  where: {
                    quickMessageId: quickMessage.id
                  }
                });
              } catch (error) {
                console.error(
                  "Error destroying QuickMessageComponents:",
                  error
                );
              }
            } else {
            }

            await Promise.all(
              template.components.map(async component => {
                await QuickMessageComponent.create({
                  quickMessageId: quickMessage.id,
                  type: component.type,
                  text: component.text,
                  buttons: JSON.stringify(component?.buttons),
                  format: component?.format,
                  example: JSON.stringify(component?.example)
                });
              })
            );
          }
        } else {
          const templateData = {
            shortcode: template.name,
            message: template.components?.find((c: any) => c.type === 'BODY' || c.type === 'body')?.text || template.name,
            companyId: companyId,
            userId: userId,
            geral: true,
            isMedia: false,
            mediaPath: null,
            visao: true,
            isOficial: true,
            language: template.language,
            status: template.status,
            category: template.category,
            metaID: template.id,
            whatsappId: whatsapp.id
          };
          const qm = await CreateService(templateData);

          if (Array.isArray(template.components) && template.components.length > 0) {
            await Promise.all(
              template.components.map(async component => {
                await QuickMessageComponent.create({
                  quickMessageId: qm.id,
                  type: component.type,
                  text: component.text,
                  buttons: JSON.stringify(component?.buttons),
                  format: component?.format,
                  example: JSON.stringify(component?.example)
                });
              })
            );
          }
        }
      })
    );
  }

  if (!isExternalApiConfigured()) {
    try {
      await syncWhatsAppMetaPhoneProfile(whatsapp);
    } catch {
      /* optional */
    }
  }

  return res.status(200).json({ data: templates });
};

export const completeEmbeddedSignup = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const {
    code,
    wabaId,
    waba_id,
    phoneNumberId,
    phone_number_id,
    businessId,
    business_id,
    name,
    coexistence,
    whatsappId,
    inlineAppId,
    inlineAppSecret
  } = req.body || {};

  const result = await completeWhatsAppEmbeddedSignup({
    companyId,
    code: String(code || ""),
    wabaId: String(wabaId || waba_id || ""),
    phoneNumberId: String(phoneNumberId || phone_number_id || ""),
    businessId: businessId || business_id,
    name,
    coexistence: coexistence !== false,
    whatsappId: whatsappId ? Number(whatsappId) : undefined,
    inlineAppId: inlineAppId ? String(inlineAppId).trim() : undefined,
    inlineAppSecret: inlineAppSecret ? String(inlineAppSecret).trim() : undefined
  });

  return res.status(200).json({
    whatsapp: result.whatsapp,
    created: result.created,
    coexistenceSync: result.coexistenceSync,
    phoneMeta: result.phoneMeta,
    message: result.created
      ? "Conexão criada via Meta Embedded Signup."
      : "Conexão atualizada via Meta Embedded Signup."
  });
};

export const getEmbeddedSignupConfig = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const config = await getCompanyMetaEmbeddedConfig(companyId);

  return res.status(200).json({
    appId: config.appId,
    configId: config.configId,
    configured: config.configured,
    hasAppSecret: config.hasAppSecret,
    source: config.source
  });
};

export const updateEmbeddedSignupConfig = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const { appId, configId, appSecret } = req.body || {};

  await saveCompanyMetaEmbeddedConfig({
    companyId,
    appId,
    configId,
    appSecret
  });

  const config = await getCompanyMetaEmbeddedConfig(companyId);

  return res.status(200).json({
    appId: config.appId,
    configId: config.configId,
    configured: config.configured,
    hasAppSecret: config.hasAppSecret,
    source: config.source,
    message: "Configuração Meta Embedded Signup salva para esta organização."
  });
};