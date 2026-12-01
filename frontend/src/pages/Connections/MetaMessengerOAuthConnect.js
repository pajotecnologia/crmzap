import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  CircularProgress,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Divider,
} from "@material-ui/core";
import InfoIcon from "@material-ui/icons/Info";
import FacebookLogin from "react-facebook-login/dist/facebook-login-render-props";
import { toast } from "react-toastify";
import api from "../../services/api";
import toastError from "../../errors/toastError";
import { i18n } from "../../translate/i18n";
import {
  META_FACEBOOK_LOGIN_SCOPE,
  META_INSTAGRAM_LOGIN_SCOPE,
  META_INSTAGRAM_BUSINESS_LOGIN_SCOPES,
} from "../../config/metaOAuthScopes";
import {
  IG_OAUTH_RESULT_KEY,
  buildInstagramAuthorizeUrl,
  openInstagramOAuthPopup,
  subscribeInstagramOAuthCallback,
} from "./instagramOAuthPopup";

const DEFAULT_FACEBOOK_APP_ID =
  (process.env.REACT_APP_FACEBOOK_APP_ID || "").trim() || "1694035698920340";

const DEFAULT_INSTAGRAM_UNIFIED_CONFIG_ID = (
  process.env.REACT_APP_INSTAGRAM_UNIFIED_CONFIG_ID || ""
).trim();

/** Instagram App ID do produto Instagram Login (não é o Facebook App ID). */
const ENV_INSTAGRAM_APP_ID = (
  process.env.REACT_APP_INSTAGRAM_APP_ID ||
  process.env.REACT_APP_INSTAGRAM_CLIENT_ID ||
  ""
).trim();

let unifiedFbSdkPromise = null;
function loadFacebookBusinessSdk(appId) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("SDK indisponível no servidor."));
  }
  if (!appId) {
    return Promise.reject(new Error("FACEBOOK_APP_ID ausente."));
  }
  if (window.FB && window.__metaIgUnifiedAppId === appId) {
    return Promise.resolve(window.FB);
  }
  if (unifiedFbSdkPromise && window.__metaIgUnifiedAppId === appId) {
    return unifiedFbSdkPromise;
  }

  window.__metaIgUnifiedAppId = appId;
  unifiedFbSdkPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Timeout ao carregar Facebook SDK."));
    }, 20000);

    const prevInit = window.fbAsyncInit;
    window.fbAsyncInit = function fbAsyncInit() {
      clearTimeout(timeout);
      try {
        if (typeof prevInit === "function" && prevInit !== window.fbAsyncInit) {
          try {
            prevInit();
          } catch {
            // ignore
          }
        }
        window.FB.init({
          appId,
          cookie: true,
          xfbml: false,
          version: "v21.0",
        });
        resolve(window.FB);
      } catch (err) {
        reject(err);
      }
    };

    if (window.FB && typeof window.FB.init === "function") {
      clearTimeout(timeout);
      try {
        window.FB.init({
          appId,
          cookie: true,
          xfbml: false,
          version: "v21.0",
        });
        resolve(window.FB);
      } catch (err) {
        reject(err);
      }
      return;
    }

    const existing = document.getElementById("facebook-jssdk");
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/pt_BR/sdk.js";
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      clearTimeout(timeout);
      reject(new Error("Falha ao carregar Facebook SDK."));
    };
    document.body.appendChild(script);
  });

  return unifiedFbSdkPromise;
}

function noPageMessage() {
  return (
    i18n.t("connections.facebook.noPageError") ||
    "É necessário ter uma Página do Facebook (página pública de fãs) para conectar. Crie uma em facebook.com/pages e tente novamente."
  );
}

function loginCancelledMessage() {
  return (
    i18n.t("connections.facebook.loginCancelledOrFailed") ||
    "Login cancelado ou não concluído. Tente novamente e aceite as permissões ao abrir a janela do Facebook."
  );
}

async function repairMetaConnection(channel, preferredId) {
  try {
    let targetId = preferredId ? Number(preferredId) : null;
    if (!targetId) {
      const list = await api.get("/whatsapp/");
      const items = Array.isArray(list?.data)
        ? list.data
        : list?.data?.whatsapps || list?.data?.records || [];
      const conn = items.find(
        (w) =>
          w?.channel === channel &&
          String(w?.status || "").toUpperCase() === "CONNECTED"
      );
      targetId = conn?.id || null;
    }
    if (targetId) {
      await api.post(`/whatsapp/${targetId}/repair-meta-messenger`);
    }
  } catch (repairErr) {
    console.warn("[Connections] repair-meta-messenger falhou", repairErr);
  }
}

export default function MetaMessengerOAuthConnect({
  channel = "facebook",
  disabled = false,
  onSuccess,
  buttonLabel,
  className,
  size = "medium",
  fullWidth = false,
}) {
  const [fbAppId, setFbAppId] = useState(DEFAULT_FACEBOOK_APP_ID);
  const [busy, setBusy] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [instagramAppId, setInstagramAppId] = useState(ENV_INSTAGRAM_APP_ID);
  const [unifiedConfigId, setUnifiedConfigId] = useState(
    DEFAULT_INSTAGRAM_UNIFIED_CONFIG_ID
  );
  const [igConfig, setIgConfig] = useState({
    loaded: false,
    configured: Boolean(ENV_INSTAGRAM_APP_ID),
    unifiedConfigured: Boolean(DEFAULT_INSTAGRAM_UNIFIED_CONFIG_ID),
    hasSecret: false,
    sameAsFacebookAppId: false,
    missingVars: [],
    webhookCallbackUrl: null,
    verifyTokenHint: "whaticket",
  });
  const unsubRef = useRef(null);
  const isInstagram = channel === "instagram";
  const label =
    buttonLabel ||
    (isInstagram ? "Conectar Instagram" : "Conectar com Facebook");

  useEffect(() => {
    return () => {
      if (typeof unsubRef.current === "function") unsubRef.current();
    };
  }, []);

  const applyOAuthConfigData = (data) => {
    if (!data) return null;
    const nextFbAppId = data?.facebookAppId
      ? String(data.facebookAppId).trim()
      : fbAppId;
    if (nextFbAppId) {
      setFbAppId(nextFbAppId);
    }
    const nextIgAppId = data?.appId ? String(data.appId).trim() : "";
    if (nextIgAppId) {
      setInstagramAppId(nextIgAppId);
    }
    const nextUnifiedConfigId = data?.unifiedConfigId
      ? String(data.unifiedConfigId).trim()
      : "";
    if (nextUnifiedConfigId) {
      setUnifiedConfigId(nextUnifiedConfigId);
    }
    const sameAsFb = Boolean(
      data?.sameAsFacebookAppId ||
        (nextIgAppId && nextFbAppId && nextIgAppId === nextFbAppId)
    );
    setIgConfig({
      loaded: true,
      configured: Boolean(data?.configured),
      unifiedConfigured: Boolean(data?.unifiedConfigured || nextUnifiedConfigId),
      hasSecret: Boolean(data?.hasSecret),
      sameAsFacebookAppId: sameAsFb,
      missingVars: Array.isArray(data?.missingVars) ? data.missingVars : [],
      webhookCallbackUrl: data?.webhookCallbackUrl || null,
      verifyTokenHint: data?.verifyTokenHint || "whaticket",
    });
    return {
      appId: nextIgAppId,
      facebookAppId: nextFbAppId,
      unifiedConfigId: nextUnifiedConfigId,
      sameAsFacebookAppId: sameAsFb,
    };
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/instagram/oauth-config");
        if (!cancelled) {
          applyOAuthConfigData(data);
        }
      } catch (err) {
        console.warn("[Connections] /instagram/oauth-config", err);
        if (!cancelled) {
          setIgConfig((prev) => ({ ...prev, loaded: true }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isInstagram]);

  if (!isInstagram && !fbAppId) {
    return (
      <Typography variant="body2" color="textSecondary">
        Configure REACT_APP_FACEBOOK_APP_ID no .env do frontend.
      </Typography>
    );
  }

  /**
   * Instagram API com Login Unificado (Facebook Login for Business + config_id).
   */
  const startInstagramUnifiedLogin = async (appIdArg, configIdArg) => {
    const activeAppId = String(appIdArg || fbAppId || "").trim();
    const activeConfigId = String(configIdArg || unifiedConfigId || "").trim();
    if (!activeAppId || !activeConfigId) {
      setInfoModalOpen(true);
      return;
    }

    setBusy(true);
    try {
      const FB = await loadFacebookBusinessSdk(activeAppId);
      FB.login(
        (response) => {
          const code = response?.authResponse?.code;
          const accessToken = response?.authResponse?.accessToken;
          const userId = response?.authResponse?.userID;

          if (!code && !accessToken) {
            setBusy(false);
            toast.error(loginCancelledMessage(), { autoClose: 7000 });
            return;
          }

          api
            .post("/instagram/unified-login", {
              ...(code ? { code } : {}),
              ...(accessToken ? { accessToken } : {}),
              userId,
              configId: activeConfigId,
            })
            .then(async ({ data }) => {
              const count = Number(data?.count) || 0;
              if (!count) {
                toast.error(
                  "Login autorizado, mas nenhuma conta Instagram profissional foi vinculada."
                );
                return;
              }
              toast.success(
                data?.subscribe?.ok
                  ? "Instagram conectado via Login Unificado! Envie uma DM de teste de outra conta."
                  : "Instagram conectado via Login Unificado. Clique em Reparar DMs se necessário.",
                { autoClose: 10000 }
              );
              if (typeof onSuccess === "function") {
                try {
                  await onSuccess(data);
                } catch {
                  // ignore
                }
              }
              await repairMetaConnection("instagram", data?.connectionId);
              if (typeof onSuccess === "function") {
                try {
                  await onSuccess(data);
                } catch {
                  // ignore
                }
              }
            })
            .catch((error) => {
              const backendError = error?.response?.data?.error;
              if (backendError) {
                toast.error(backendError, { autoClose: 10000 });
              } else {
                toastError(error);
              }
            })
            .finally(() => setBusy(false));
        },
        {
          config_id: activeConfigId,
          response_type: "code",
          override_default_response_type: true,
        }
      );
    } catch (sdkErr) {
      setBusy(false);
      toast.error(
        sdkErr?.message || "Não foi possível abrir a janela do Login Meta."
      );
    }
  };

  const handleInstagramPrimaryClick = async () => {
    let activeFbAppId = String(fbAppId || "").trim();
    let activeUnifiedId = String(unifiedConfigId || "").trim();
    let activeIgAppId = String(instagramAppId || "").trim();
    let isSameAsFb = Boolean(igConfig.sameAsFacebookAppId);

    if (!igConfig.loaded || !activeUnifiedId) {
      try {
        const { data } = await api.get("/instagram/oauth-config");
        const fetched = applyOAuthConfigData(data);
        if (fetched) {
          activeFbAppId = fetched.facebookAppId || activeFbAppId;
          activeUnifiedId = fetched.unifiedConfigId || activeUnifiedId;
          activeIgAppId = fetched.appId || activeIgAppId;
          isSameAsFb = fetched.sameAsFacebookAppId;
        }
      } catch {
        // segue com o estado atual
      }
    }

    if (activeUnifiedId && activeFbAppId) {
      await startInstagramUnifiedLogin(activeFbAppId, activeUnifiedId);
      return;
    }

    if (activeIgAppId && !isSameAsFb) {
      await startInstagramLoginPopup(activeIgAppId);
      return;
    }

    setInfoModalOpen(true);
  };

  /**
   * Instagram Login em popup — abre /oauth/authorize direto (force_reauth).
   * Popup troca o code e cria a conexão; o pai só atualiza a lista.
   */
  const startInstagramLoginPopup = async (clientIdOverride, forceOpen = false) => {
    let clientId = String(clientIdOverride || instagramAppId || "").trim();
    let isSameAsFb = Boolean(igConfig.sameAsFacebookAppId);
    if (!clientId) {
      try {
        const { data } = await api.get("/instagram/oauth-config");
        const fetched = applyOAuthConfigData(data);
        clientId = String(fetched?.appId || "").trim();
        isSameAsFb = Boolean(fetched?.sameAsFacebookAppId);
      } catch {
        // segue para abrir modal de instruções/diagnóstico
      }
    }
    if (!clientId || (isSameAsFb && !forceOpen)) {
      setInfoModalOpen(true);
      return;
    }

    const redirectUri = `${window.location.origin}/connections/instagram-oauth`;
    const url = buildInstagramAuthorizeUrl(
      clientId,
      redirectUri,
      META_INSTAGRAM_BUSINESS_LOGIN_SCOPES
    );
    setBusy(true);

    if (typeof unsubRef.current === "function") unsubRef.current();

    let popupRef = null;
    let finished = false;
    let storagePoll = null;
    let popupWatch = null;
    let storageGraceTimer = null;

    const cleanupTimers = () => {
      if (storagePoll) clearInterval(storagePoll);
      if (popupWatch) clearInterval(popupWatch);
      if (storageGraceTimer) clearTimeout(storageGraceTimer);
      storagePoll = null;
      popupWatch = null;
      storageGraceTimer = null;
    };

    const closePopupSafe = () => {
      try {
        if (popupRef && !popupRef.closed) {
          popupRef.close();
        }
      } catch {
        // ignore
      }
    };

    const finishOk = async (data) => {
      if (finished) return;
      finished = true;
      cleanupTimers();
      closePopupSafe();
      toast.success(
        data?.subscribe?.ok
          ? "Instagram Login conectado. Envie um DM de teste de outra conta."
          : "Instagram conectado. Confira webhooks / Reparar DMs se a DM não aparecer.",
        { autoClose: 10000 }
      );
      if (typeof onSuccess === "function") {
        try {
          await onSuccess(data);
        } catch {
          // ignore navigation errors
        }
      }
      await repairMetaConnection("instagram", data?.connectionId);
      setBusy(false);
      try {
        localStorage.removeItem("vbsolution_ig_oauth_popup_active");
        localStorage.removeItem(IG_OAUTH_RESULT_KEY);
      } catch {
        // ignore
      }
    };

    const finishErr = (msg) => {
      if (finished) return;
      finished = true;
      cleanupTimers();
      closePopupSafe();
      toast.error(msg || loginCancelledMessage(), { autoClose: 9000 });
      setBusy(false);
      try {
        localStorage.removeItem("vbsolution_ig_oauth_popup_active");
        localStorage.removeItem(IG_OAUTH_RESULT_KEY);
      } catch {
        // ignore
      }
    };

    unsubRef.current = subscribeInstagramOAuthCallback(async (payload) => {
      try {
        if (payload?.error || payload?.ok === false) {
          finishErr(payload?.error || loginCancelledMessage());
          return;
        }
        // Popup já criou a conexão (fluxo definitivo).
        if (payload?.ok === true) {
          await finishOk(payload.data || payload);
          return;
        }
        // Legado: só code — pai troca (fallback).
        if (payload?.code) {
          const { data } = await api.post("/instagram/login", {
            code: payload.code,
            redirectUri,
          });
          await finishOk(data);
          return;
        }
        finishErr(loginCancelledMessage());
      } catch (error) {
        if (!finished) {
          toastError(error);
          finished = true;
          cleanupTimers();
          closePopupSafe();
          setBusy(false);
        }
      }
    });

    try {
      localStorage.removeItem(IG_OAUTH_RESULT_KEY);
    } catch {
      // ignore
    }

    // Fallback COOP: NÃO cancelar o poll quando o popup fecha — o resultado
    // pode chegar no localStorage milissegundos depois do close.
    storagePoll = setInterval(() => {
      if (finished) {
        cleanupTimers();
        return;
      }
      try {
        const raw = localStorage.getItem(IG_OAUTH_RESULT_KEY);
        if (!raw) return;
        localStorage.removeItem(IG_OAUTH_RESULT_KEY);
        const payload = JSON.parse(raw);
        window.dispatchEvent(
          new MessageEvent("message", {
            data: { type: "instagram-oauth-callback", ...payload },
            origin: window.location.origin,
          })
        );
      } catch {
        // ignore
      }
    }, 400);

    const opened = openInstagramOAuthPopup(url);
    if (!opened?.ok) {
      cleanupTimers();
      setBusy(false);
      toast.error(
        "Popup bloqueado. Permita popups para este site e tente de novo.",
        { autoClose: 9000 }
      );
      return;
    }

    toast.info(
      "Janela do Instagram: autorize o app e escolha a conta Business. Depois a conexão é criada automaticamente.",
      { autoClose: 9000 }
    );

    popupRef = opened.popup || null;

    popupWatch = setInterval(() => {
      if (!opened.popup?.closed) return;
      clearInterval(popupWatch);
      popupWatch = null;
      // Mantém o poll do localStorage por mais 8s após fechar (race fix).
      storageGraceTimer = setTimeout(() => {
        if (!finished) {
          cleanupTimers();
          setBusy(false);
          try {
            localStorage.removeItem("vbsolution_ig_oauth_popup_active");
          } catch {
            // ignore
          }
        }
      }, 8000);
    }, 500);
  };

  const handleFacebookStyleCallback = (response) => {
    if (!response?.accessToken) {
      setBusy(false);
      toast.error(loginCancelledMessage(), { autoClose: 7000 });
      return;
    }

    setBusy(true);
    api
      .post("/facebook", {
        facebookUserId: response.userID || response.id,
        facebookUserToken: response.accessToken,
        ...(isInstagram ? { addInstagram: true } : {}),
      })
      .then(async ({ data }) => {
        const count = Array.isArray(data) ? data.length : data?.count || 0;
        if (!count) {
          toast.error(
            isInstagram
              ? "Login ok, mas o Instagram Business não foi encontrado na Página. Vincule o IG em Facebook → Linked accounts."
              : "Login ok, mas nenhuma Página do Facebook foi salva. Verifique se a conta é admin de uma fan page."
          );
          return;
        }
        toast.success(
          isInstagram
            ? "Conexão via Página salva. Para DMs de clientes com permissões instagram_business_*, prefira Instagram Login."
            : "Facebook conectado.",
          { autoClose: 9000 }
        );
        if (typeof onSuccess === "function") onSuccess(data);
        await repairMetaConnection(isInstagram ? "instagram" : "facebook");
        if (typeof onSuccess === "function") onSuccess(data);
      })
      .catch((error) => {
        const backendError = error?.response?.data?.error;
        if (backendError) {
          toast.error(backendError, { autoClose: 9000 });
        } else {
          toastError(error);
        }
      })
      .finally(() => setBusy(false));
  };

  const loginScope = isInstagram
    ? META_INSTAGRAM_LOGIN_SCOPE
    : META_FACEBOOK_LOGIN_SCOPE;

  const renderFacebookLoginButton = (customLabel, variant = "contained", extraStyle = {}) => (
    <FacebookLogin
      appId={fbAppId}
      autoLoad={false}
      fields="name,email,picture"
      version="20.0"
      authType="rerequest"
      disableMobileRedirect
      redirectUri={
        typeof window !== "undefined" ? window.location.origin : undefined
      }
      scope={loginScope}
      callback={handleFacebookStyleCallback}
      render={(renderProps) => (
        <Button
          color="primary"
          variant={variant}
          disableElevation
          size={variant === "text" ? "small" : size}
          fullWidth={variant === "text" ? false : fullWidth}
          className={variant === "text" ? undefined : className}
          style={extraStyle}
          disabled={disabled || busy || renderProps.isProcessing}
          onClick={(e) => {
            setBusy(true);
            renderProps.onClick(e);
          }}
          startIcon={
            busy && variant !== "text" ? (
              <CircularProgress size={16} color="inherit" />
            ) : null
          }
        >
          {busy && variant !== "text"
            ? "Aguardando autorização…"
            : customLabel || label}
        </Button>
      )}
    />
  );

  return (
    <>
      {isInstagram ? (
        <Box display="flex" flexDirection="column" alignItems="center">
          <Button
            color="primary"
            variant="contained"
            disableElevation
            size={size}
            fullWidth={fullWidth}
            className={className}
            disabled={disabled || busy}
            onClick={handleInstagramPrimaryClick}
            startIcon={
              busy ? <CircularProgress size={16} color="inherit" /> : null
            }
          >
            {busy ? "Aguardando autorização…" : label}
          </Button>

          <Box mt={1} display="flex" flexDirection="column" alignItems="center" style={{ gap: 4 }}>
            <Typography
              variant="caption"
              color="textSecondary"
              style={{
                cursor: "pointer",
                textDecoration: "underline",
                fontSize: "0.75rem",
                display: "inline-block",
              }}
              onClick={() => setInfoModalOpen(true)}
            >
              Como funciona a conexão do Instagram? Clique para ver detalhes
            </Typography>
            {fbAppId
              ? renderFacebookLoginButton(
                  "Conectar via Página do Facebook (alternativo)",
                  "text",
                  {
                    textTransform: "none",
                    fontSize: "0.75rem",
                    opacity: 0.8,
                  }
                )
              : null}
          </Box>
        </Box>
      ) : (
        renderFacebookLoginButton()
      )}

      <Dialog
        open={infoModalOpen}
        onClose={() => setInfoModalOpen(false)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="instagram-config-info-title"
      >
        <DialogTitle id="instagram-config-info-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <InfoIcon color="primary" />
          Conexão Oficial do Instagram (Meta)
        </DialogTitle>
        <DialogContent dividers>
          {unifiedConfigId && fbAppId ? (
            <Box
              p={1.5}
              mb={2}
              style={{
                backgroundColor: "#eff6ff",
                borderRadius: 8,
                border: "1px solid #bfdbfe",
              }}
            >
              <Typography variant="subtitle2" style={{ color: "#1e40af", fontWeight: 700, marginBottom: 4 }}>
                Login Unificado Meta Ativo (config_id: {unifiedConfigId})
              </Typography>
              <Typography variant="body2" style={{ color: "#1e3a8a", fontSize: "0.84rem" }}>
                Seu app utiliza a <strong>API do Instagram com Login Unificado</strong> (App ID{" "}
                <code>{fbAppId}</code>, Configuração <code>{unifiedConfigId}</code>). Clique em{" "}
                <strong>Conectar Instagram</strong> para autorizar sua conta Business/Creator diretamente pelo fluxo oficial da Meta.
              </Typography>
            </Box>
          ) : igConfig.loaded && (!instagramAppId || igConfig.sameAsFacebookAppId) ? (
            <Box
              p={1.5}
              mb={2}
              style={{
                backgroundColor: "#fff7ed",
                borderRadius: 8,
                border: "1px solid #fdba74",
              }}
            >
              <Typography variant="subtitle2" style={{ color: "#9a3412", fontWeight: 700, marginBottom: 4 }}>
                {igConfig.sameAsFacebookAppId
                  ? "INSTAGRAM_APP_ID igual ao FACEBOOK_APP_ID no Coolify"
                  : "Configuração pendente no servidor (Coolify)"}
              </Typography>
              <Typography variant="body2" style={{ color: "#7c2d12", fontSize: "0.84rem" }}>
                {igConfig.sameAsFacebookAppId ? (
                  <>
                    O servidor retornou <code>INSTAGRAM_APP_ID={instagramAppId}</code>, que é o mesmo ID do App Facebook (<code>FACEBOOK_APP_ID</code>). Configure <code>INSTAGRAM_UNIFIED_CONFIG_ID</code> (Login Unificado) ou um <code>INSTAGRAM_APP_ID</code> específico.
                  </>
                ) : (
                  <>
                    Configure no Coolify <code>INSTAGRAM_UNIFIED_CONFIG_ID</code> (Login Unificado) ou <code>INSTAGRAM_APP_ID</code> e <code>INSTAGRAM_APP_SECRET</code>.
                  </>
                )}
              </Typography>
            </Box>
          ) : null}

          <Box mb={2}>
            <Typography variant="subtitle1" style={{ fontWeight: 600, color: "#1976d2", marginBottom: 6 }}>
              Requisitos para receber e responder DMs
            </Typography>
            <Typography variant="body2" color="textSecondary" paragraph>
              Sua conta do Instagram deve ser <strong>Profissional (Comercial ou Criador de Conteúdo)</strong> com permissão de acesso às mensagens ativada.
            </Typography>
          </Box>

          <Divider style={{ margin: "12px 0" }} />

          <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 8 }}>
            Checklist rápido:
          </Typography>

          <Box component="ol" style={{ paddingLeft: 20, margin: "0 0 16px 0", fontSize: "0.875rem", lineHeight: 1.6, color: "#374151" }}>
            <li style={{ marginBottom: 8 }}>
              <strong>1. Conta Profissional no Instagram:</strong><br />
              No app do Instagram: <em>Configurações → Tipo de conta e ferramentas → Mudar para conta profissional</em>.
            </li>
            <li style={{ marginBottom: 8 }}>
              <strong>2. Permitir Acesso às Mensagens no celular:</strong><br />
              <em>Configurações → Mensagens e respostas a stories → Controles de mensagens → Ferramentas conectadas → Permitir acesso às mensagens</em> (<strong>Ativado</strong>).
            </li>
            <li style={{ marginBottom: 8 }}>
              <strong>3. Webhook no Meta Developers:</strong><br />
              Callback URL:{" "}
              <code style={{ wordBreak: "break-all" }}>
                {igConfig.webhookCallbackUrl || "<BACKEND_URL>/webhook"}
              </code>
              <br />
              Verify Token: <code>{igConfig.verifyTokenHint || "whaticket"}</code> (campos <code>messages</code> e <code>comments</code>).
            </li>
          </Box>

          <Box p={1.5} style={{ backgroundColor: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0", marginBottom: 12 }}>
            <Typography variant="caption" style={{ color: "#166534", display: "block" }}>
              💡 <strong>Dica para teste imediato:</strong> Se o app Meta estiver em desenvolvimento, adicione tanto a conta conectada quanto a conta que enviará a DM em <em>Funções do App → Testadores do Instagram</em> e aceite o convite.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInfoModalOpen(false)} color="primary" variant="contained">
            Entendido
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
