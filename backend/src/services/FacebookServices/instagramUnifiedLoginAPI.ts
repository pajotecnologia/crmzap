import axios from "axios";
import logger from "../../utils/logger";
import {
  getMetaAppId,
  getMetaAppSecret
} from "../../helpers/getMetaAppCredentials";
import {
  enrichInstagramBusinessAccount,
  getInstagramBusinessAccountFromPage,
  subscribeApp
} from "./graphAPI";

const FB_GRAPH = "https://graph.facebook.com";
const FB_GRAPH_VERSION = "v21.0";

export const INSTAGRAM_UNIFIED_PROVIDER = "instagram_unified";

export interface UnifiedInstagramAccount {
  id: string;
  username?: string;
  name?: string;
  profilePictureUrl?: string;
  pageId?: string;
  pageToken?: string;
}

function metaApiErrorMessage(err: any): string {
  const api =
    err?.response?.data?.error?.message ||
    err?.response?.data?.error_message ||
    err?.response?.data?.error?.error_user_msg ||
    err?.message;
  return String(api || "Falha na API do Instagram (Login Unificado)").trim();
}

/**
 * Troca o authorization code retornado pelo Login Unificado (FB.login com config_id
 * ou dialog/oauth com response_type=code) por um System User Access Token (SUAT).
 */
export async function exchangeUnifiedLoginCode(
  code: string,
  redirectUri?: string
): Promise<{ accessToken: string; tokenType?: string; expiresIn?: number }> {
  const clientId = getMetaAppId();
  const clientSecret = getMetaAppSecret();
  if (!clientId || !clientSecret) {
    throw new Error("ERR_META_APP_CREDENTIALS");
  }

  const cleanCode = String(code || "").replace(/#_$/, "").trim();
  if (!cleanCode) {
    throw new Error("ERR_INSTAGRAM_UNIFIED_CODE_MISSING");
  }

  // Códigos vindos do FB.login JS SDK não devem enviar redirect_uri; códigos de redirect
  // precisam exatamente do mesmo redirect_uri. Tentamos o caminho primário e fallback.
  const attempts: Array<Record<string, string>> = redirectUri
    ? [
        {
          client_id: clientId,
          client_secret: clientSecret,
          code: cleanCode
        },
        {
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          code: cleanCode
        }
      ]
    : [
        {
          client_id: clientId,
          client_secret: clientSecret,
          code: cleanCode
        }
      ];

  let lastError: any = null;
  for (const params of attempts) {
    try {
      const { data } = await axios.get(
        `${FB_GRAPH}/${FB_GRAPH_VERSION}/oauth/access_token`,
        { params, timeout: 30000 }
      );
      if (data?.access_token) {
        return {
          accessToken: String(data.access_token).trim(),
          tokenType: data.token_type,
          expiresIn: data.expires_in
        };
      }
    } catch (err: any) {
      lastError = err;
      logger.warn("[exchangeUnifiedLoginCode] Tentativa falhou", {
        hasRedirectUri: Boolean(params.redirect_uri),
        apiError: metaApiErrorMessage(err)
      });
    }
  }

  throw new Error(metaApiErrorMessage(lastError) || "ERR_INSTAGRAM_UNIFIED_CODE_EXCHANGE");
}

/**
 * Descobre as contas profissionais do Instagram vinculadas ao token (SUAT) do Login Unificado.
 * Combina /me/assigned_instagram_accounts, debug_token granular_scopes e /me/accounts.
 */
export async function discoverUnifiedInstagramAccounts(
  accessToken: string
): Promise<{ accounts: UnifiedInstagramAccount[]; debugUserId?: string }> {
  const byId = new Map<string, UnifiedInstagramAccount>();
  let debugUserId: string | undefined;

  const mergeAccount = (acc: UnifiedInstagramAccount) => {
    const id = String(acc?.id || "").trim();
    if (!id) return;
    const prev = byId.get(id) || { id };
    byId.set(id, {
      id,
      username: acc.username || prev.username,
      name: acc.name || prev.name,
      profilePictureUrl: acc.profilePictureUrl || prev.profilePictureUrl,
      pageId: acc.pageId || prev.pageId,
      pageToken: acc.pageToken || prev.pageToken
    });
  };

  // 1) Endpoint oficial do Login Unificado: /me/assigned_instagram_accounts
  try {
    const { data } = await axios.get(
      `${FB_GRAPH}/${FB_GRAPH_VERSION}/me/assigned_instagram_accounts`,
      {
        params: {
          fields: "id,username,name,profile_picture_url",
          access_token: accessToken
        },
        timeout: 20000
      }
    );
    const list = Array.isArray(data?.data) ? data.data : [];
    for (const item of list) {
      if (item?.id) {
        mergeAccount({
          id: String(item.id),
          username: item.username,
          name: item.name,
          profilePictureUrl: item.profile_picture_url
        });
      }
    }
    logger.info("[discoverUnifiedInstagramAccounts] assigned_instagram_accounts", {
      count: list.length
    });
  } catch (err: any) {
    logger.warn("[discoverUnifiedInstagramAccounts] assigned_instagram_accounts falhou", {
      apiError: metaApiErrorMessage(err)
    });
  }

  // 2) debug_token -> granular_scopes (descobre IG IDs ou Page IDs mesmo quando endpoints de lista vêm vazios)
  try {
    const appId = getMetaAppId();
    const appSecret = getMetaAppSecret();
    if (appId && appSecret) {
      const { data: debugRes } = await axios.get(
        `${FB_GRAPH}/${FB_GRAPH_VERSION}/debug_token`,
        {
          params: {
            input_token: accessToken,
            access_token: `${appId}|${appSecret}`
          },
          timeout: 20000
        }
      );
      const debugData = debugRes?.data;
      if (debugData?.user_id) {
        debugUserId = String(debugData.user_id);
      }

      const granularScopes = Array.isArray(debugData?.granular_scopes)
        ? debugData.granular_scopes
        : [];
      const igTargetIds = new Set<string>();
      const pageOrOtherTargetIds = new Set<string>();

      for (const gs of granularScopes) {
        const scopeName = String(gs?.scope || "").toLowerCase();
        const targets = Array.isArray(gs?.target_ids) ? gs.target_ids : [];
        for (const tid of targets) {
          if (!tid) continue;
          if (scopeName.startsWith("instagram_")) {
            igTargetIds.add(String(tid));
          } else {
            pageOrOtherTargetIds.add(String(tid));
          }
        }
      }

      for (const igId of igTargetIds) {
        try {
          const { data: igData } = await axios.get(
            `${FB_GRAPH}/${FB_GRAPH_VERSION}/${igId}`,
            {
              params: {
                fields: "id,username,name,profile_picture_url",
                access_token: accessToken
              },
              timeout: 15000
            }
          );
          mergeAccount({
            id: String(igData?.id || igId),
            username: igData?.username,
            name: igData?.name,
            profilePictureUrl: igData?.profile_picture_url
          });
        } catch {
          mergeAccount({ id: igId });
        }
      }

      for (const tid of pageOrOtherTargetIds) {
        if (byId.has(tid)) continue;
        try {
          const resolved = await getInstagramBusinessAccountFromPage(tid, accessToken);
          if (resolved?.id) {
            mergeAccount({
              id: String(resolved.id),
              username: resolved.username,
              name: resolved.name,
              profilePictureUrl: resolved.profile_picture_url,
              pageId: tid
            });
          }
        } catch {
          // ignore
        }
      }
    }
  } catch (err: any) {
    logger.warn("[discoverUnifiedInstagramAccounts] debug_token falhou", {
      apiError: metaApiErrorMessage(err)
    });
  }

  // 3) Fallback via /me/accounts (quando há Página do Facebook vinculada)
  if (byId.size === 0) {
    try {
      const { data: pagesRes } = await axios.get(
        `${FB_GRAPH}/${FB_GRAPH_VERSION}/me/accounts`,
        {
          params: {
            fields:
              "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url},connected_instagram_account{id,username,name,profile_picture_url}",
            access_token: accessToken
          },
          timeout: 20000
        }
      );
      const pages = Array.isArray(pagesRes?.data) ? pagesRes.data : [];
      for (const page of pages) {
        let ig =
          page?.instagram_business_account || page?.connected_instagram_account;
        if (!ig?.id && page?.id) {
          ig = await getInstagramBusinessAccountFromPage(
            String(page.id),
            String(page.access_token || accessToken)
          );
        }
        if (ig?.id) {
          mergeAccount({
            id: String(ig.id),
            username: ig.username,
            name: ig.name,
            profilePictureUrl: ig.profile_picture_url,
            pageId: page?.id ? String(page.id) : undefined,
            pageToken: page?.access_token ? String(page.access_token) : undefined
          });
        }
      }
    } catch (err: any) {
      logger.warn("[discoverUnifiedInstagramAccounts] me/accounts falhou", {
        apiError: metaApiErrorMessage(err)
      });
    }
  }

  // Enriquecer contas que vieram sem username/name
  const accounts: UnifiedInstagramAccount[] = [];
  for (const acc of byId.values()) {
    const enriched = await enrichInstagramBusinessAccount(
      acc,
      acc.pageToken || accessToken
    );
    accounts.push({
      ...acc,
      username: enriched?.username || acc.username,
      name: enriched?.name || acc.name,
      profilePictureUrl: enriched?.profile_picture_url || acc.profilePictureUrl
    });
  }

  return { accounts, debugUserId };
}

export async function subscribeUnifiedInstagramWebhooks(
  igAccountId: string,
  accessToken: string,
  pageId?: string,
  pageToken?: string
): Promise<{ ok: boolean; error?: string }> {
  let ok = false;
  let lastError: string | undefined;

  try {
    await subscribeApp(igAccountId, accessToken, "instagram");
    ok = true;
  } catch (err: any) {
    lastError = metaApiErrorMessage(err);
    logger.warn("[subscribeUnifiedInstagramWebhooks] Falha IG subscribed_apps", {
      igAccountId,
      error: lastError
    });
  }

  if (pageId) {
    try {
      await subscribeApp(pageId, pageToken || accessToken, "page");
    } catch (err: any) {
      logger.warn("[subscribeUnifiedInstagramWebhooks] Falha Page subscribed_apps", {
        pageId,
        error: metaApiErrorMessage(err)
      });
    }
  }

  return { ok, error: ok ? undefined : lastError };
}

async function postUnifiedMessages(
  igUserId: string,
  token: string,
  payload: Record<string, unknown>
): Promise<any> {
  const igId = String(igUserId || "").trim();
  const endpoints = igId && igId !== "me"
    ? [
        `${FB_GRAPH}/${FB_GRAPH_VERSION}/${igId}/messages`,
        `${FB_GRAPH}/${FB_GRAPH_VERSION}/me/messages`
      ]
    : [`${FB_GRAPH}/${FB_GRAPH_VERSION}/me/messages`];

  let lastError: any = null;
  for (const url of endpoints) {
    try {
      const { data } = await axios.post(url, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        timeout: 30000
      });
      return data;
    } catch (err: any) {
      lastError = err;
      logger.warn("[postUnifiedMessages] Bearer falhou", {
        url,
        apiError: metaApiErrorMessage(err)
      });
    }

    try {
      const { data } = await axios.post(url, payload, {
        params: { access_token: token },
        timeout: 30000
      });
      return data;
    } catch (err: any) {
      lastError = err;
    }
  }

  const msg = metaApiErrorMessage(lastError);
  const e = new Error(msg);
  (e as any).response = lastError?.response;
  throw e;
}

export async function sendInstagramUnifiedText(
  igUserId: string,
  recipientId: string | number,
  text: string,
  accessToken: string,
  tag?: string | null
): Promise<any> {
  const payload: Record<string, unknown> = {
    recipient: { id: String(recipientId) },
    message: { text: String(text) }
  };
  if (tag) {
    payload.messaging_type = "MESSAGE_TAG";
    payload.tag = tag;
  }
  return postUnifiedMessages(igUserId, accessToken, payload);
}

export async function sendInstagramUnifiedAttachment(
  igUserId: string,
  recipientId: string | number,
  url: string,
  type: string,
  accessToken: string,
  tag?: string | null
): Promise<any> {
  const payload: Record<string, unknown> = {
    recipient: { id: String(recipientId) },
    message: {
      attachment: {
        type,
        payload: { url }
      }
    }
  };
  if (tag) {
    payload.messaging_type = "MESSAGE_TAG";
    payload.tag = tag;
  }
  return postUnifiedMessages(igUserId, accessToken, payload);
}

export async function sendInstagramUnifiedPrivateReply(
  igUserId: string,
  commentId: string,
  text: string,
  accessToken: string
): Promise<any> {
  return postUnifiedMessages(igUserId, accessToken, {
    recipient: { comment_id: String(commentId) },
    message: { text: String(text) }
  });
}
