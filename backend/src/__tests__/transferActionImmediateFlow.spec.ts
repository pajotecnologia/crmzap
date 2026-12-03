jest.mock("../utils/logger", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));

const mockTicketState: any = {
  id: 500,
  companyId: 1,
  queueId: 10, // começa na fila Geral
  userId: null,
  status: "open",
  isBot: true,
  useIntegration: true,
  isGroup: false,
  dataWebhook: { agentState: { lastHandledAction: null } },
  update: jest.fn(async function (this: any, patch: any) {
    Object.assign(this, patch);
  }),
  setDataValue: jest.fn(function (this: any, k: string, v: any) {
    this[k] = v;
  })
};

jest.mock("../models/Ticket", () => ({
  __esModule: true,
  default: {
    findByPk: jest.fn(async () => mockTicketState)
  }
}));
jest.mock("../models/Contact", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Prompt", () => ({ __esModule: true, default: {} }));

const mockSmartActions: any[] = [
  {
    id: 42,
    promptId: 7,
    companyId: 1,
    type: "transferir",
    slug: "transferirchamado",
    name: "Transferir Chamado",
    enabled: true,
    agentTriggerPatterns: ["vou encaminhar seu atendimento", "vou te transferir"],
    userTriggerPatterns: ["quero falar com setor comercial"],
    responseMessage: "Você foi transferido para um atendente humano. Em instantes alguém continuará.",
    variables: {
      queueId: 20 // Fila "Aguardando contato"
    }
  }
];

jest.mock("../models/PromptSmartAction", () => ({
  __esModule: true,
  default: {
    findAll: jest.fn(async () => mockSmartActions),
    findOne: jest.fn(async () => mockSmartActions[0])
  }
}));
jest.mock("../models/ConvertedLead", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Activity", () => ({ __esModule: true, default: {} }));
jest.mock("../models/User", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("../models/Queue", () => ({
  __esModule: true,
  default: {
    findByPk: jest.fn(async (id: number) =>
      id === 20 ? { id: 20, name: "Aguardando contato", companyId: 1 } : { id: 10, name: "Geral", companyId: 1 }
    ),
    findOne: jest.fn(async ({ where }: any) =>
      Number(where?.id) === 20
        ? { id: 20, name: "Aguardando contato", companyId: 1 }
        : Number(where?.id) === 10
          ? { id: 10, name: "Geral", companyId: 1 }
          : null
    )
  }
}));
jest.mock("../models/Whatsapp", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("../models/Message", () => ({ __esModule: true, default: { findAll: jest.fn(async () => []) } }));
jest.mock("../models/LeadPipeline", () => ({ __esModule: true, default: {} }));
jest.mock("../models/LeadPipelineStage", () => ({ __esModule: true, default: {} }));
jest.mock("../services/ConvertedLeadServices/CreateService", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/ScheduleServices/CreateService", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/ContactServices/CreateOrUpdateContactService", () => ({
  __esModule: true,
  default: jest.fn()
}));
jest.mock("../services/TicketServices/CreateLogTicketService", () => ({
  __esModule: true,
  default: jest.fn(async () => ({}))
}));

const mockUpdateTicket = jest.fn();
jest.mock("../services/TicketServices/UpdateTicketService", () => ({
  __esModule: true,
  default: (...args: any[]) => mockUpdateTicket(...args)
}));

jest.mock("../libs/socket", () => ({
  getIO: jest.fn(() => ({ of: () => ({ emit: jest.fn() }) }))
}));
jest.mock("../helpers/agentFeatureFlags", () => ({
  isInventoryActionIdentifier: jest.fn(() => false),
  resolveEffectiveAgentFeaturesForCompany: jest.fn(async () => ({
    actionsEnabled: true,
    inventoryEnabled: true,
    scriptEnabled: true,
    faqEnabled: true,
    knowledgeEnabled: true
  }))
}));

import {
  executeSmartAction,
  maybeExecuteImmediateAgentTransferFromReply
} from "../services/PromptServices/PromptSmartActionExecutorService";
import { resolvePendingIntents } from "../services/PromptServices/PendingIntentResolver";
import { isTicketTransferredToHuman } from "../helpers/ticketHumanAccept";

const FAKE_PROMPT = { id: 7, name: "Luís", queueId: 10, companyId: 1 } as any;
const FAKE_CONTACT = { id: 88, name: "Cliente Teste", number: "5511999999999" } as any;

describe("Simulação E2E de Transferência Imediata (Ação + Palavra-chave + Aguardando contato)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateTicket.mockImplementation(async ({ ticketData }: any) => {
      Object.assign(mockTicketState, ticketData);
      return { ticket: mockTicketState };
    });
    mockTicketState.queueId = 10;
    mockTicketState.userId = null;
    mockTicketState.status = "open";
    mockTicketState.isBot = true;
    mockTicketState.useIntegration = true;
    mockTicketState.dataWebhook = { agentState: { lastHandledAction: null } };
  });

  it("1) Preserva a fila da ação (Aguardando contato = 20) mesmo se a LLM passar queueId 0 ou 10", async () => {
    const res = await executeSmartAction(
      "transferirChamado",
      FAKE_PROMPT,
      mockTicketState,
      FAKE_CONTACT,
      {
        queueId: 0, // LLM tentou zerar
        transferAuthorized: true
      },
      { smartActionId: 42, scriptSlug: "transferirchamado" }
    );

    expect(res.success).toBe(true);
    expect(mockUpdateTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketId: 500,
        ticketData: expect.objectContaining({
          queueId: 20, // foi para Aguardando contato, não ficou na fila Geral (10)!
          userId: null,
          status: "pending",
          isBot: false,
          useIntegration: false,
          isTransfered: true
        })
      })
    );
    expect(isTicketTransferredToHuman(mockTicketState)).toBe(true);
  });

  it("2) Dispara transferência IMEDIATA quando a resposta do agente contém a palavra-chave configurada ('vou encaminhar seu atendimento')", async () => {
    const out = await maybeExecuteImmediateAgentTransferFromReply({
      prompt: FAKE_PROMPT,
      ticket: mockTicketState,
      contact: FAKE_CONTACT,
      reply: "Perfeito! Vou encaminhar seu atendimento para nossa equipe agora."
    });

    expect(out.transferred).toBe(true);
    expect(mockTicketState.queueId).toBe(20);
    expect(mockTicketState.status).toBe("pending");
    expect(mockTicketState.userId).toBeNull();
    expect(mockTicketState.isBot).toBe(false);
    expect(isTicketTransferredToHuman(mockTicketState)).toBe(true);
  });

  it("3) Não transfere antes da hora se o agente apenas fez uma pergunta de confirmação ('Deseja que eu transfira?')", async () => {
    const out = await maybeExecuteImmediateAgentTransferFromReply({
      prompt: FAKE_PROMPT,
      ticket: mockTicketState,
      contact: FAKE_CONTACT,
      reply: "Deseja que eu encaminhe seu atendimento para um atendente?"
    });

    expect(out.transferred).toBe(false);
    expect(mockUpdateTicket).not.toHaveBeenCalled();
    expect(mockTicketState.queueId).toBe(10);
    expect(mockTicketState.status).toBe("open");
  });

  it("4) Dispara transferência imediata quando o cliente envia palavra-chave personalizada da ação ('quero falar com setor comercial')", async () => {
    const res = await resolvePendingIntents(
      mockTicketState,
      FAKE_CONTACT,
      FAKE_PROMPT,
      "Oi, quero falar com setor comercial por favor"
    );

    expect(res.handled).toBe(true);
    expect(res.satisfiedKinds).toContain("transfer");
    expect(res.message).toBe(
      "Você foi transferido para um atendente humano. Em instantes alguém continuará."
    );
    expect(mockTicketState.queueId).toBe(20);
    expect(mockTicketState.status).toBe("pending");
    expect(mockTicketState.userId).toBeNull();
    expect(mockTicketState.isBot).toBe(false);
  });
});
