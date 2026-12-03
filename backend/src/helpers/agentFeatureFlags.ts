/**
 * Controle centralizado de funcionalidades ativas por empresa (Configurações de Atendimento)
 * e por agente IA (Prompt).
 *
 * Regra global: quando uma função está INATIVA (seja na empresa ou no agente),
 * todos os processos de IA e do sistema devem ignorá-la completamente.
 */
import CompaniesSettings from "../models/CompaniesSettings";
import Prompt from "../models/Prompt";

export type CompanyFeatureFlags = {
  enableInventory: boolean;
  enableAgentScript: boolean;
  enableAgentActions: boolean;
  enableAgentFaq: boolean;
  enableAgentKnowledge: boolean;
};

export type EffectiveAgentFeatures = {
  inventoryEnabled: boolean;
  scriptEnabled: boolean;
  actionsEnabled: boolean;
  faqEnabled: boolean;
  knowledgeEnabled: boolean;
};

export const DEFAULT_COMPANY_FEATURE_FLAGS: CompanyFeatureFlags = {
  enableInventory: true,
  enableAgentScript: true,
  enableAgentActions: true,
  enableAgentFaq: true,
  enableAgentKnowledge: true
};

const CACHE_TTL_MS = 5000;
const companyFlagsCache = new Map<number, { value: CompanyFeatureFlags; expiresAt: number }>();

export function invalidateCompanyFeatureFlagsCache(companyId?: number | null): void {
  const cid = Number(companyId);
  if (Number.isFinite(cid) && cid > 0) {
    companyFlagsCache.delete(cid);
  } else {
    companyFlagsCache.clear();
  }
}

function parseBoolFlag(value: unknown, fallback = true): boolean {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const s = String(value).trim().toLowerCase();
  if (["false", "0", "no", "off", "disabled", "inativo"].includes(s)) return false;
  if (["true", "1", "yes", "on", "enabled", "ativo"].includes(s)) return true;
  return fallback;
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

export async function getCompanyFeatureFlags(
  companyId?: number | null
): Promise<CompanyFeatureFlags> {
  const cid = Number(companyId);
  if (!Number.isFinite(cid) || cid <= 0) {
    return { ...DEFAULT_COMPANY_FEATURE_FLAGS };
  }

  const cached = companyFlagsCache.get(cid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const row = await CompaniesSettings.findOne({
      where: { companyId: cid },
      attributes: [
        "enableInventory",
        "enableAgentScript",
        "enableAgentActions",
        "enableAgentFaq",
        "enableAgentKnowledge"
      ]
    });
    const plain = row ? (row.get ? row.get({ plain: true }) : (row as any)) : null;
    const resolved: CompanyFeatureFlags = plain
      ? {
          enableInventory: parseBoolFlag(plain.enableInventory, true),
          enableAgentScript: parseBoolFlag(plain.enableAgentScript, true),
          enableAgentActions: parseBoolFlag(plain.enableAgentActions, true),
          enableAgentFaq: parseBoolFlag(plain.enableAgentFaq, true),
          enableAgentKnowledge: parseBoolFlag(plain.enableAgentKnowledge, true)
        }
      : { ...DEFAULT_COMPANY_FEATURE_FLAGS };

    companyFlagsCache.set(cid, {
      value: resolved,
      expiresAt: Date.now() + CACHE_TTL_MS
    });
    return resolved;
  } catch {
    // Fallback defensivo (testes unitários com mock ou banco antes da migration)
    return { ...DEFAULT_COMPANY_FEATURE_FLAGS };
  }
}

export function isAgentInventoryFlagEnabled(prompt?: Prompt | Record<string, any> | null): boolean {
  if (!prompt) return true;
  const cerebro = parseJsonObject((prompt as any).cerebro);
  const inv = cerebro.guimoV2Inventory;
  if (inv && typeof inv === "object" && !Array.isArray(inv)) {
    return (inv as any).enabled !== false;
  }
  return true;
}

export function isAgentFaqFlagEnabled(prompt?: Prompt | Record<string, any> | null): boolean {
  if (!prompt) return true;
  if ((prompt as any).faqEnabled === false) return false;
  const cerebro = parseJsonObject((prompt as any).cerebro);
  if (cerebro.includeQnaInPrompt === false) return false;
  return true;
}

export function isAgentKnowledgeFlagEnabled(prompt?: Prompt | Record<string, any> | null): boolean {
  if (!prompt) return true;
  if ((prompt as any).knowledgeEnabled === false) return false;
  const cerebro = parseJsonObject((prompt as any).cerebro);
  if (cerebro.includeKnowledgeInPrompt === false) return false;
  const kn = cerebro.guimoV2Knowledge;
  if (kn && typeof kn === "object" && !Array.isArray(kn) && (kn as any).enabled === false) {
    return false;
  }
  return true;
}

export function resolveEffectiveAgentFeatures(
  prompt?: Prompt | Record<string, any> | null,
  companyFlags?: Partial<CompanyFeatureFlags> | null
): EffectiveAgentFeatures {
  const cf = { ...DEFAULT_COMPANY_FEATURE_FLAGS, ...(companyFlags || {}) };
  return {
    inventoryEnabled: cf.enableInventory !== false && isAgentInventoryFlagEnabled(prompt),
    scriptEnabled: cf.enableAgentScript !== false,
    actionsEnabled: cf.enableAgentActions !== false,
    faqEnabled: cf.enableAgentFaq !== false && isAgentFaqFlagEnabled(prompt),
    knowledgeEnabled: cf.enableAgentKnowledge !== false && isAgentKnowledgeFlagEnabled(prompt)
  };
}

export async function resolveEffectiveAgentFeaturesForCompany(
  prompt?: Prompt | Record<string, any> | null,
  companyId?: number | null
): Promise<EffectiveAgentFeatures> {
  const cid = Number(companyId ?? (prompt as any)?.companyId);
  const companyFlags = await getCompanyFeatureFlags(cid);
  return resolveEffectiveAgentFeatures(prompt, companyFlags);
}

/** Identifica slugs ou types de ações inteligentes ligadas ao módulo de Inventário. */
export function isInventoryActionIdentifier(slugOrType?: string | null): boolean {
  const norm = String(slugOrType || "")
    .toLowerCase()
    .replace(/[_-]/g, "");
  if (!norm) return false;
  return (
    norm.includes("consultarproduto") ||
    norm.includes("passarpreco") ||
    norm.includes("consultarestoque") ||
    norm.includes("enviarlinkproduto") ||
    norm.includes("registrarintencaocompra") ||
    norm === "preco" ||
    norm === "inventario"
  );
}

/**
 * Remove seções e diretivas do texto `prompt.prompt` pertencentes a funções desativadas
 * (para que prompts já salvos no banco também ignorem totalmente módulos inativos).
 */
export function sanitizeStoredPromptTextByFeatures(
  promptText: string,
  features: EffectiveAgentFeatures
): string {
  let text = String(promptText || "");
  if (!text) return "";

  if (!features.inventoryEnabled) {
    text = text.replace(/^[ \t]*[-*]?\s*Invent[aá]rio\s*:.*(?:\r?\n|$)/gim, "");
    text = text.replace(
      /(?:^|\r?\n)##\s*Invent[aá]rio do agente[\s\S]*?(?=\r?\n##\s+|$)/gi,
      ""
    );
  }
  if (!features.faqEnabled) {
    text = text.replace(/(?:^|\r?\n)##\s*FAQ\b[\s\S]*?(?=\r?\n##\s+|$)/gi, "");
  }
  if (!features.knowledgeEnabled) {
    text = text.replace(
      /(?:^|\r?\n)##\s*Base de conhecimento(?:\s*\(resumo\))?[\s\S]*?(?=\r?\n##\s+|$)/gi,
      ""
    );
  }
  if (!features.scriptEnabled) {
    text = text.replace(
      /(?:^|\r?\n)##\s*Roteiro\b[\s\S]*?(?=\r?\n##\s+|$)/gi,
      ""
    );
    text = text.replace(
      /(?:^|\r?\n)##\s*Contexto do roteiro[\s\S]*?(?=\r?\n##\s+|$)/gi,
      ""
    );
  }
  if (!features.actionsEnabled) {
    text = text.replace(
      /(?:^|\r?\n)##\s*A[cç][õo]es inteligentes[\s\S]*?(?=\r?\n##\s+|$)/gi,
      ""
    );
  }

  return text.replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Filtra os blocos JSON brutos (cargo/cerebro/produtividade) enviados à LLM
 * para nunca vazar dados de FAQ, Conhecimento, Inventário ou Ações desativadas.
 */
export function sanitizeRawAgentBlobsForLlm(
  prompt: Prompt | Record<string, any> | null | undefined,
  features: EffectiveAgentFeatures
): {
  cargo: Record<string, unknown> | null;
  cerebro: Record<string, unknown> | null;
  produtividade: Record<string, unknown> | null;
  midias: unknown;
} {
  const cargoRaw = parseJsonObject((prompt as any)?.cargo);
  const cerebroRaw = parseJsonObject((prompt as any)?.cerebro);
  const prodRaw = parseJsonObject((prompt as any)?.produtividade);

  const cargo = { ...cargoRaw };
  if (!features.scriptEnabled) {
    delete cargo.guimoV2Attendance;
  }

  const cerebro: Record<string, unknown> = { ...cerebroRaw };
  if (!features.inventoryEnabled) {
    delete cerebro.guimoV2Inventory;
  }
  if (!features.faqEnabled) {
    delete cerebro.qna;
    cerebro.includeQnaInPrompt = false;
  }
  if (!features.knowledgeEnabled) {
    delete cerebro.manualContext;
    delete cerebro.websites;
    delete cerebro.fileListId;
    delete cerebro.guimoV2Knowledge;
    cerebro.includeKnowledgeInPrompt = false;
    cerebro.listUploadedFileNamesInPrompt = false;
  }

  const produtividade: Record<string, unknown> = { ...prodRaw };
  if (!features.actionsEnabled) {
    delete produtividade.actions;
  } else if (!features.inventoryEnabled && produtividade.actions && typeof produtividade.actions === "object") {
    const acts = { ...(produtividade.actions as Record<string, unknown>) };
    if (Array.isArray(acts.enabled)) {
      acts.enabled = acts.enabled.filter((item) => !isInventoryActionIdentifier(String(item || "")));
    }
    if (Array.isArray(acts.guimoSmartActions)) {
      acts.guimoSmartActions = acts.guimoSmartActions.filter(
        (a: any) => !isInventoryActionIdentifier(a?.slug || a?.type || a?.name)
      );
    }
    produtividade.actions = acts;
  }

  return {
    cargo: Object.keys(cargo).length ? cargo : null,
    cerebro: Object.keys(cerebro).length ? cerebro : null,
    produtividade: Object.keys(produtividade).length ? produtividade : null,
    midias: (prompt as any)?.midias || null
  };
}
