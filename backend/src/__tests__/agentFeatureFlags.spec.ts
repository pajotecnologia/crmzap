import {
  isInventoryActionIdentifier,
  resolveEffectiveAgentFeatures,
  sanitizeRawAgentBlobsForLlm,
  sanitizeStoredPromptTextByFeatures
} from "../helpers/agentFeatureFlags";
import { buildV2StructuredPromptText } from "../helpers/promptV2Payload";
import { classifyCustomerSideQuest } from "../helpers/customerSideQuestIntent";

describe("agentFeatureFlags — desativação total de módulos", () => {
  it("combina flags da empresa (Configuração Atendimento) e flags do agente", () => {
    const prompt = {
      faqEnabled: true,
      knowledgeEnabled: true,
      cerebro: { guimoV2Inventory: { enabled: true } }
    };

    const companyInvOff = resolveEffectiveAgentFeatures(prompt, {
      enableInventory: false,
      enableAgentFaq: true,
      enableAgentKnowledge: true,
      enableAgentActions: true,
      enableAgentScript: true
    });
    expect(companyInvOff.inventoryEnabled).toBe(false);
    expect(companyInvOff.faqEnabled).toBe(true);

    const agentInvOff = resolveEffectiveAgentFeatures(
      { ...prompt, cerebro: { guimoV2Inventory: { enabled: false } } },
      { enableInventory: true }
    );
    expect(agentInvOff.inventoryEnabled).toBe(false);
  });

  it("remove diretivas e seções de inventário/FAQ/conhecimento do prompt salvo", () => {
    const sample = [
      "- Linhas com /comando...",
      "- Inventário: perguntas de preço, estoque, catálogo ou link de compra devem usar as ferramentas reais.",
      "- Marcação de etapas...",
      "",
      "## Regras gerais",
      "Seja educado.",
      "",
      "## FAQ",
      "1. P: Preço?\n   R: 100",
      "",
      "## Base de conhecimento (resumo)",
      "Manual: texto",
      "",
      "## Inventário do agente",
      '{"enabled": true}'
    ].join("\n");

    const cleaned = sanitizeStoredPromptTextByFeatures(sample, {
      inventoryEnabled: false,
      scriptEnabled: true,
      actionsEnabled: true,
      faqEnabled: false,
      knowledgeEnabled: false
    });

    expect(cleaned).not.toMatch(/Invent[aá]rio/i);
    expect(cleaned).not.toMatch(/consultarprodutos/i);
    expect(cleaned).not.toMatch(/## FAQ/i);
    expect(cleaned).not.toMatch(/Base de conhecimento/i);
    expect(cleaned).toContain("Seja educado.");
  });

  it("filtra blocos brutos de cerebro/produtividade quando funções estão inativas", () => {
    const blobs = sanitizeRawAgentBlobsForLlm(
      {
        cargo: { agente: "Vendedor", guimoV2Attendance: { scriptContext: "x" } },
        cerebro: {
          qna: [{ pergunta: "a", resposta: "b" }],
          manualContext: "doc",
          websites: ["https://x.com"],
          fileListId: 5,
          guimoV2Inventory: { enabled: true, productIds: [1, 2] }
        },
        produtividade: {
          actions: {
            enabled: ["Agendamento", "passarpreco"],
            guimoSmartActions: [
              { slug: "agendamento", type: "agendamento" },
              { slug: "passarpreco", type: "preco" }
            ]
          }
        }
      },
      {
        inventoryEnabled: false,
        scriptEnabled: true,
        actionsEnabled: true,
        faqEnabled: false,
        knowledgeEnabled: false
      }
    );

    expect(blobs.cerebro?.guimoV2Inventory).toBeUndefined();
    expect(blobs.cerebro?.qna).toBeUndefined();
    expect(blobs.cerebro?.manualContext).toBeUndefined();
    expect(blobs.cerebro?.websites).toBeUndefined();
    expect(blobs.cerebro?.fileListId).toBeUndefined();
    expect((blobs.produtividade?.actions as any)?.enabled).toEqual(["Agendamento"]);
    expect((blobs.produtividade?.actions as any)?.guimoSmartActions).toHaveLength(1);
  });

  it("não injeta diretiva nem seção Inventário ao gerar prompt V2 com inventory.enabled=false", () => {
    const text = buildV2StructuredPromptText(
      {
        schemaVersion: 2,
        integration: { apiKey: "k", model: "gpt-4o-mini" },
        agent: { name: "Teste" },
        generalRules: "Regra teste",
        attendance: { script: "Olá" },
        faq: [{ question: "Q", answer: "A" }],
        faqEnabled: false,
        knowledge: { enabled: false, manualText: "Segredo" },
        knowledgeEnabled: false,
        inventory: { enabled: false, productIds: [1, 2] },
        smartActions: [
          { name: "Passar preço", slug: "passarpreco", type: "preco" },
          { name: "Agendamento", slug: "agendamento", type: "agendamento" }
        ]
      },
      1
    );

    expect(text).not.toMatch(/Invent[aá]rio/i);
    expect(text).not.toContain("passarpreco");
    expect(text).not.toContain("## FAQ");
    expect(text).not.toContain("Base de conhecimento");
    expect(text).toContain("agendamento");
  });

  it("não classifica side-quest como inventory quando inventoryEnabled=false", () => {
    expect(classifyCustomerSideQuest("quanto custa a camisa?", { inventoryEnabled: true })).toBe("inventory");
    expect(classifyCustomerSideQuest("quanto custa a camisa?", { inventoryEnabled: false })).not.toBe("inventory");
  });

  it("identifica corretamente ações de inventário", () => {
    expect(isInventoryActionIdentifier("passarpreco")).toBe(true);
    expect(isInventoryActionIdentifier("consultar_produtos")).toBe(true);
    expect(isInventoryActionIdentifier("agendamento")).toBe(false);
  });
});
