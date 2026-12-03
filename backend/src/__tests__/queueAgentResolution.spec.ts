jest.mock("../utils/logger", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));

jest.mock("openai", () => ({
  __esModule: true,
  default: jest.fn()
}));

const mockQueueFindOne = jest.fn();
jest.mock("../models/Queue", () => ({
  __esModule: true,
  default: { findOne: (...args: any[]) => mockQueueFindOne(...args) }
}));

const mockPromptFindOne = jest.fn();
jest.mock("../models/Prompt", () => ({
  __esModule: true,
  default: { findOne: (...args: any[]) => mockPromptFindOne(...args) }
}));

const mockTicketFindByPk = jest.fn();
jest.mock("../models/Ticket", () => ({
  __esModule: true,
  default: { findByPk: (...args: any[]) => mockTicketFindByPk(...args) }
}));

jest.mock("../models/Contact", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Message", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Whatsapp", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Company", () => ({ __esModule: true, default: {} }));
jest.mock("../services/WbotServices/SendWhatsAppMessage", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WhatsAppOficial/SendWhatsAppOficialMessage", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WhatsappService/ShowWhatsAppService", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/SettingServices/ListSettingsServiceOne", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../libs/socket", () => ({
  getIO: jest.fn(() => ({ of: () => ({ emit: jest.fn() }) }))
}));

const mockShowTicketService = jest.fn();
jest.mock("../services/TicketServices/ShowTicketService", () => ({
  __esModule: true,
  default: (...args: any[]) => mockShowTicketService(...args)
}));

const mockUpdateTicketService = jest.fn();
jest.mock("../services/TicketServices/UpdateTicketService", () => ({
  __esModule: true,
  default: (...args: any[]) => mockUpdateTicketService(...args)
}));

const mockResolveConnectionAgentFromWhatsapp = jest.fn();
const mockResolvePromptWithLlmProvider = jest.fn();
const mockWhatsappHasConnectionAgent = jest.fn();
jest.mock("../providers/anthropic/services/resolveConnectionAgent", () => ({
  resolveConnectionAgentFromWhatsapp: (...args: any[]) => mockResolveConnectionAgentFromWhatsapp(...args),
  resolvePromptWithLlmProvider: (...args: any[]) => mockResolvePromptWithLlmProvider(...args),
  whatsappHasConnectionAgent: (...args: any[]) => mockWhatsappHasConnectionAgent(...args)
}));

jest.mock("../providers/gemini/runtime/GeminiAgentResponseService", () => ({
  createGeminiAgentResponse: jest.fn()
}));
jest.mock("../providers/gemini/utils/isGeminiModel", () => ({
  resolveGeminiModelId: jest.fn()
}));
jest.mock("../providers/anthropic/runtime/AnthropicAgentResponseService", () => ({
  createAnthropicAgentResponse: jest.fn()
}));
jest.mock("../providers/anthropic/utils/anthropicModelResolve", () => ({
  resolveAnthropicModelId: jest.fn()
}));
jest.mock("../providers/grok/runtime/GrokAgentResponseService", () => ({
  createGrokAgentResponse: jest.fn()
}));
jest.mock("../providers/grok/utils/isGrokModel", () => ({
  resolveGrokModelId: jest.fn()
}));
jest.mock("../helpers/promptJsonOwner", () => ({
  resolveOwnedPromptBlobsForRuntime: jest.fn()
}));
jest.mock("../helpers/agentFeatureFlags", () => ({
  resolveEffectiveAgentFeaturesForCompany: jest.fn(),
  sanitizeStoredPromptTextByFeatures: jest.fn((t: string) => t)
}));
jest.mock("../helpers/queueFollowUpConfig", () => ({
  evaluateQueueFollowUpReadiness: jest.fn(),
  mergeTicketQueueFollowUpState: jest.fn(),
  normalizeQueueFollowUpFields: jest.fn(),
  readTicketQueueFollowUpState: jest.fn()
}));

import {
  isTicketInQueueWithAgent,
  resolveEffectiveAgentForTicket,
  whatsappOrFollowUpQueueHasAgent
} from "../services/QueueService/QueueFollowUpService";
import { ensureConnectionAgentTicketState } from "../helpers/ensureConnectionAgentTicketState";
import { markTicketUnderAgentAttendance } from "../services/TicketServices/markTicketUnderAgentAttendance";
import { buildHumanTransferTicketDataWebhook } from "../helpers/ticketHumanAccept";

describe("Fluxo agente vinculado à fila (ex.: Luís na fila Geral sem agente na conexão)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWhatsappHasConnectionAgent.mockReturnValue(false);
    mockResolveConnectionAgentFromWhatsapp.mockResolvedValue(null);
    mockUpdateTicketService.mockResolvedValue({ ticket: {} });
    mockShowTicketService.mockResolvedValue({ id: 100 });
  });

  it("assume automaticamente tickets da fila Geral mesmo sem Follow-up e sem agente na conexão", async () => {
    const whatsappNoAgent = { id: 1, promptId: null, anthropicMultiAgentId: null } as any;
    const ticketInGeral = {
      id: 100,
      companyId: 1,
      queueId: 10,
      userId: null,
      status: "pending",
      isBot: false,
      useIntegration: false,
      dataWebhook: null,
      setDataValue: jest.fn()
    } as any;

    mockQueueFindOne.mockImplementation(async ({ where }: any) => {
      if (where?.followUpEnabled) return null;
      if (where?.id === 10) return { id: 10, name: "Geral" };
      return null;
    });
    mockPromptFindOne.mockImplementation(async ({ where }: any) => {
      if (Number(where?.queueId) === 10) {
        return { id: 7, name: "Luís", queueId: 10, companyId: 1 };
      }
      return null;
    });
    mockResolvePromptWithLlmProvider.mockResolvedValue({
      prompt: { id: 7, name: "Luís", queueId: 10, model: "gpt-5.5" },
      ref: { kind: "prompt", promptId: 7 },
      llmProvider: "openai"
    });

    expect(await whatsappOrFollowUpQueueHasAgent(whatsappNoAgent, ticketInGeral)).toBe(true);
    expect(await isTicketInQueueWithAgent(ticketInGeral)).toBe(true);

    const eff = await resolveEffectiveAgentForTicket(ticketInGeral, whatsappNoAgent, 1);
    expect(eff.resolved?.prompt?.id).toBe(7);
    expect(eff.fromQueuePrompt).toBe(true);

    // Prepara estado do ticket e preserva queueId = 10 (não zera a fila!)
    await ensureConnectionAgentTicketState(ticketInGeral, whatsappNoAgent, 1);
    expect(mockUpdateTicketService).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketId: 100,
        companyId: 1,
        ticketData: {
          useIntegration: true,
          isBot: true,
          queueId: undefined
        }
      })
    );
    const callPatch = mockUpdateTicketService.mock.calls[0][0].ticketData;
    expect("queueId" in callPatch).toBe(false);
  });

  it("não assume tickets em outra fila sem agente vinculado", async () => {
    const whatsappNoAgent = { id: 1, promptId: null, anthropicMultiAgentId: null } as any;
    const ticketInOutraFila = {
      id: 101,
      companyId: 1,
      queueId: 99,
      userId: null,
      status: "pending",
      isBot: false,
      useIntegration: false,
      dataWebhook: null
    } as any;

    mockQueueFindOne.mockResolvedValue(null);
    mockPromptFindOne.mockResolvedValue(null);

    expect(await whatsappOrFollowUpQueueHasAgent(whatsappNoAgent, ticketInOutraFila)).toBe(false);
    const eff = await resolveEffectiveAgentForTicket(ticketInOutraFila, whatsappNoAgent, 1);
    expect(eff.resolved).toBeNull();
  });

  it("bloqueia reativação de IA após transferência para fila humana (Aguardando contato)", async () => {
    const whatsappWithAgent = { id: 1, promptId: 7, anthropicMultiAgentId: null } as any;
    mockWhatsappHasConnectionAgent.mockReturnValue(true);

    const transferredTicket = {
      id: 102,
      companyId: 1,
      queueId: 20, // Aguardando contato
      userId: null,
      status: "pending",
      isBot: false,
      useIntegration: false,
      dataWebhook: buildHumanTransferTicketDataWebhook(null, { queueId: 20, userId: null }),
      update: jest.fn()
    } as any;

    expect(await whatsappOrFollowUpQueueHasAgent(whatsappWithAgent, transferredTicket)).toBe(false);
    const eff = await resolveEffectiveAgentForTicket(transferredTicket, whatsappWithAgent, 1);
    expect(eff.resolved).toBeNull();

    // Se a mensagem de despedida da transferência for gravada com fromAgent=true, não volta para open/isBot!
    mockTicketFindByPk.mockResolvedValue(transferredTicket);
    await markTicketUnderAgentAttendance(transferredTicket);
    expect(transferredTicket.update).not.toHaveBeenCalled();
  });
});
