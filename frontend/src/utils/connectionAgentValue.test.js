import {
  connectionAgentLabel,
  mergeConnectionAgentOptions
} from "./connectionAgentValue";

describe("connectionAgentValue", () => {
  it("merges connectionAgents and prompts without dropping entries from either source", () => {
    const merged = mergeConnectionAgentOptions(
      [
        { id: 1, name: "Agente Claude", model: "claude-3-7-sonnet-latest", provider: "anthropic", connectionValue: "anthropic:1" },
        { id: 3, name: "Comercial", model: "gpt-5.5", provider: "openai", connectionValue: "prompt:3" }
      ],
      [
        { id: 3, name: "Comercial", model: "gpt-5.5" },
        { id: 4, name: "Suporte Gemini", model: "gemini-2.5-flash" },
        { id: 5, name: "Vendas Grok", model: "grok-4-1-fast" }
      ]
    );

    expect(merged.map((m) => m.connectionValue)).toEqual([
      "anthropic:1",
      "prompt:3",
      "prompt:4",
      "prompt:5"
    ]);
    expect(merged.find((m) => m.connectionValue === "prompt:4")?.provider).toBe("gemini");
    expect(merged.find((m) => m.connectionValue === "prompt:5")?.provider).toBe("grok");
  });

  it("formats connectionAgentLabel with provider and model", () => {
    expect(
      connectionAgentLabel({ name: "Novo agente", model: "gpt-5.5", provider: "openai" })
    ).toBe("Novo agente (OpenAI · gpt-5.5)");
    expect(
      connectionAgentLabel({ name: "Assistente", model: "grok-4-1-fast", provider: "grok" })
    ).toBe("Assistente (Grok · grok-4-1-fast)");
  });
});
