/** Valor unificado no seletor de agente da conexão (WhatsApp, Telegram, etc.). */
export function toConnectionAgentValue(agent) {
  if (!agent) return "__none__";
  if (agent.connectionValue) return agent.connectionValue;
  if (agent.provider === "anthropic" && agent.id != null) {
    return `anthropic:${agent.id}`;
  }
  if (agent.id != null) return `prompt:${agent.id}`;
  return "__none__";
}

export function inferAgentProviderFromModel(model) {
  const m = String(model || "").trim().toLowerCase();
  if (!m) return "openai";
  if (m.includes("claude")) return "anthropic";
  if (m.includes("gemini")) return "gemini";
  if (m.includes("grok")) return "grok";
  return "openai";
}

export function mergeConnectionAgentOptions(connectionAgents = [], prompts = []) {
  const byValue = new Map();

  for (const agent of Array.isArray(connectionAgents) ? connectionAgents : []) {
    if (!agent) continue;
    const val = toConnectionAgentValue(agent);
    if (!val || val === "__none__") continue;
    byValue.set(val, {
      ...agent,
      connectionValue: val,
      provider: agent.provider || inferAgentProviderFromModel(agent.model)
    });
  }

  for (const p of Array.isArray(prompts) ? prompts : []) {
    if (!p) continue;
    const id = p.id != null ? p.id : p.promptId;
    if (id == null) continue;
    const val = p.connectionValue || `prompt:${id}`;
    if (!byValue.has(val)) {
      byValue.set(val, {
        ...p,
        id,
        connectionValue: val,
        provider: p.provider || inferAgentProviderFromModel(p.model)
      });
    }
  }

  return Array.from(byValue.values()).sort((a, b) =>
    String(a?.name || "").localeCompare(String(b?.name || ""), "pt-BR", {
      sensitivity: "base"
    })
  );
}

export function connectionAgentLabel(agent) {
  if (!agent) return "";
  const model = agent.model ? ` · ${agent.model}` : "";
  const provider = agent.provider || inferAgentProviderFromModel(agent.model);
  const badge =
    provider === "anthropic"
      ? "Claude"
      : provider === "gemini"
        ? "Gemini"
        : provider === "grok"
          ? "Grok"
          : "OpenAI";
  return `${agent.name} (${badge}${model})`;
}

export function parseConnectionAgentValueForSave(selected) {
  if (!selected || selected === "__none__") {
    return { connectionAgent: "__none__", agentDisabled: true };
  }
  return { connectionAgent: String(selected), agentDisabled: false };
}

export function whatsappAgentValueFromRecord(data) {
  if (data?.agentDisabled === true) return "__none__";
  const anthropicId = data?.anthropicMultiAgentId;
  if (anthropicId != null && String(anthropicId).trim() !== "") {
    return `anthropic:${anthropicId}`;
  }
  const promptId = data?.promptId;
  if (promptId != null && String(promptId).trim() !== "" && !Number.isNaN(Number(promptId))) {
    return `prompt:${promptId}`;
  }
  return "__none__";
}
