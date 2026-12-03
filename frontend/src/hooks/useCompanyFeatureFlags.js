import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../context/Auth/AuthContext";
import useCompanySettings from "./useSettings/companySettings";

export const DEFAULT_COMPANY_FEATURE_FLAGS = {
  enableInventory: true,
  enableAgentScript: true,
  enableAgentActions: true,
  enableAgentFaq: true,
  enableAgentKnowledge: true
};

const FEATURE_EVENT = "company-feature-flags-updated";

function toBool(value, fallback = true) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const s = String(value).trim().toLowerCase();
  if (["false", "0", "no", "off", "disabled", "inativo"].includes(s)) return false;
  if (["true", "1", "yes", "on", "enabled", "ativo"].includes(s)) return true;
  return fallback;
}

export function extractCompanyFeatureFlags(settings) {
  if (!settings || typeof settings !== "object") {
    return { ...DEFAULT_COMPANY_FEATURE_FLAGS };
  }
  return {
    enableInventory: toBool(settings.enableInventory, true),
    enableAgentScript: toBool(settings.enableAgentScript, true),
    enableAgentActions: toBool(settings.enableAgentActions, true),
    enableAgentFaq: toBool(settings.enableAgentFaq, true),
    enableAgentKnowledge: toBool(settings.enableAgentKnowledge, true)
  };
}

export function emitCompanyFeatureFlagsUpdated(patch) {
  if (typeof window === "undefined" || !patch) return;
  window.dispatchEvent(new CustomEvent(FEATURE_EVENT, { detail: patch }));
}

export default function useCompanyFeatureFlags() {
  const { user } = useContext(AuthContext);
  const { getAll } = useCompanySettings();
  const [flags, setFlags] = useState(DEFAULT_COMPANY_FEATURE_FLAGS);
  const [loaded, setLoaded] = useState(false);

  const companyId = user?.companyId;

  useEffect(() => {
    let cancelled = false;
    if (!companyId) {
      setFlags({ ...DEFAULT_COMPANY_FEATURE_FLAGS });
      setLoaded(true);
      return undefined;
    }
    (async () => {
      try {
        const settings = await getAll(companyId);
        if (!cancelled) {
          setFlags(extractCompanyFeatureFlags(settings));
          setLoaded(true);
        }
      } catch {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [companyId, getAll]);

  useEffect(() => {
    const onUpdated = (e) => {
      const detail = e?.detail;
      if (!detail || typeof detail !== "object") return;
      setFlags((prev) => extractCompanyFeatureFlags({ ...prev, ...detail }));
    };
    window.addEventListener(FEATURE_EVENT, onUpdated);
    return () => window.removeEventListener(FEATURE_EVENT, onUpdated);
  }, []);

  return { flags, loaded };
}
