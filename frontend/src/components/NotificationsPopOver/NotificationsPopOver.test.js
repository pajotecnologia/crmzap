import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { createTheme, ThemeProvider } from "@material-ui/core/styles";
import NotificationsPopOver from "./index";
import { AuthContext } from "../../context/Auth/AuthContext";
import { TicketsContext } from "../../context/Tickets/TicketsContext";
import { playNotificationSound } from "../../utils/playNotificationSound";

const mockLocation = { pathname: "/dashboard" };
const mockHistoryPush = jest.fn();

jest.mock("react-router-dom", () => ({
  useHistory: () => ({
    location: mockLocation,
    push: mockHistoryPush,
  }),
}));

jest.mock("../../assets/sound.mp3", () => "sound.mp3");
jest.mock("../../assets/chat_notify.mp3", () => "chat_notify.mp3");
jest.mock("../../assets/favicon.ico", () => "favicon.ico");
jest.mock("react-favicon", () => () => null);
jest.mock("../TicketListItemCustom", () => () => null);
jest.mock("../../hooks/useTickets", () => () => ({ tickets: [] }));
jest.mock("../../hooks/useSettings/companySettings", () => () => ({
  get: jest.fn(() => Promise.resolve({ showNotificationPending: false })),
}));
jest.mock("../../services/socket", () => ({
  resolveSocketCompanyId: ({ user }) => user?.companyId || null,
}));
jest.mock("../../translate/i18n", () => ({
  i18n: { t: (k) => k },
}));
jest.mock("../../utils/playNotificationSound", () => ({
  playNotificationSound: jest.fn(() => true),
  registerNotificationSound: jest.fn(),
}));

const theme = createTheme();

function createMockSocket() {
  const handlers = {};
  return {
    on: jest.fn((event, cb) => {
      handlers[event] = handlers[event] || [];
      handlers[event].push(cb);
    }),
    off: jest.fn((event, cb) => {
      if (!handlers[event]) return;
      handlers[event] = handlers[event].filter((fn) => fn !== cb);
    }),
    emit: jest.fn(),
    trigger(event, payload) {
      (handlers[event] || []).forEach((cb) => cb(payload));
    },
  };
}

function renderPopover({ user, socket }) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  act(() => {
    ReactDOM.render(
      <ThemeProvider theme={theme}>
        <AuthContext.Provider value={{ user, socket }}>
          <TicketsContext.Provider value={{ setTabOpen: jest.fn() }}>
            <NotificationsPopOver hideTriggerButton />
          </TicketsContext.Provider>
        </AuthContext.Provider>
      </ThemeProvider>,
      container
    );
  });
  return container;
}

describe("NotificationsPopOver", () => {
  let originalNotification;

  beforeEach(() => {
    jest.clearAllMocks();
    originalNotification = global.Notification;
    mockLocation.pathname = "/dashboard";
  });

  afterEach(() => {
    global.Notification = originalNotification;
    document.body.innerHTML = "";
  });

  it("toca som ao receber appMessage mesmo quando new Notification lança erro e contact falta", async () => {
    const FailingNotification = jest.fn(() => {
      throw new TypeError("Illegal constructor");
    });
    FailingNotification.permission = "granted";
    FailingNotification.requestPermission = jest.fn();
    global.Notification = FailingNotification;

    const socket = createMockSocket();
    const user = {
      id: 10,
      companyId: 1,
      allTicket: "enabled",
      allowGroup: false,
      queues: [],
    };

    renderPopover({ user, socket });
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      socket.trigger("company-1-appMessage", {
        action: "create",
        message: { id: 99, ticketId: 50, fromMe: false, read: false, body: "Oi" },
        ticket: { id: 50, uuid: "abc", status: "open", queueId: null, userId: 10 },
        contact: null,
      });
    });

    expect(playNotificationSound).toHaveBeenCalledWith("sound.mp3", 1);
  });

  it("toca som de chat interno quando chega new-message de outro usuário", async () => {
    global.Notification = undefined;
    const socket = createMockSocket();
    const user = {
      id: 10,
      companyId: 1,
      allTicket: "disable",
      allowGroup: false,
      queues: [],
    };

    renderPopover({ user, socket });
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      socket.trigger("company-1-chat", {
        action: "new-message",
        newMessage: {
          id: 5,
          chatId: 7,
          senderId: 22,
          message: "Olá equipe",
          sender: { name: "João" },
        },
        chat: {
          id: 7,
          uuid: "chat-7",
          users: [{ userId: 10 }, { userId: 22 }],
        },
      });
    });

    expect(playNotificationSound).toHaveBeenCalledWith("chat_notify.mp3", 1);
  });

  it("toca som quando chega atendimento automatizado (IA/bot sem fila e pendente)", async () => {
    global.Notification = undefined;
    const socket = createMockSocket();
    const user = {
      id: 10,
      companyId: 1,
      allTicket: "disable",
      allowGroup: false,
      queues: [],
    };

    renderPopover({ user, socket });
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      socket.trigger("company-1-appMessage", {
        action: "create",
        message: { id: 201, ticketId: 77, fromMe: false, read: false, body: "Quero saber os planos" },
        ticket: {
          id: 77,
          uuid: "bot-77",
          status: "pending",
          isBot: true,
          useIntegration: true,
          queueId: null,
          userId: null,
        },
        contact: { id: 3, name: "Lead IA" },
      });
    });

    expect(playNotificationSound).toHaveBeenCalledWith("sound.mp3", 1);
  });

  it("toca som quando chega atendimento em chatbot/flowbuilder de outra fila e deduplica mesmo message.id", async () => {
    global.Notification = undefined;
    const socket = createMockSocket();
    const user = {
      id: 10,
      companyId: 1,
      allTicket: "disable",
      allowGroup: false,
      queues: [],
    };

    renderPopover({ user, socket });
    await act(async () => {
      await Promise.resolve();
    });

    const payload = {
      action: "create",
      message: { id: 305, ticketId: 88, fromMe: false, read: false, body: "Oi" },
      ticket: {
        id: 88,
        uuid: "flow-88",
        status: "chatbot",
        flowWebhook: true,
        queueId: 99,
        userId: null,
      },
      contact: { id: 4, name: "Lead Fluxo" },
    };

    act(() => {
      socket.trigger("company-1-appMessage", payload);
      socket.trigger("company-1-appMessage", payload);
    });

    expect(playNotificationSound).toHaveBeenCalledTimes(1);
    expect(playNotificationSound).toHaveBeenCalledWith("sound.mp3", 1);
  });

  it("toca som na primeira mensagem pendente sem fila antes do fluxo marcar isBot, mas silencia se for de outro atendente", async () => {
    global.Notification = undefined;
    const socket = createMockSocket();
    const user = {
      id: 10,
      companyId: 1,
      allTicket: "disable",
      allowGroup: false,
      queues: [],
    };

    renderPopover({ user, socket });
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      socket.trigger("company-1-appMessage", {
        action: "create",
        message: { id: 401, ticketId: 91, fromMe: false, read: false, body: "Olá" },
        ticket: { id: 91, uuid: "new-91", status: "pending", isBot: false, queueId: null, userId: null },
        contact: { id: 5, name: "Novo Contato" },
      });
      socket.trigger("company-1-appMessage", {
        action: "create",
        message: { id: 402, ticketId: 92, fromMe: false, read: false, body: "Oi João" },
        ticket: { id: 92, uuid: "other-92", status: "open", isBot: false, queueId: null, userId: 999 },
        contact: { id: 6, name: "Cliente de Outro" },
      });
    });

    expect(playNotificationSound).toHaveBeenCalledTimes(1);
    expect(playNotificationSound).toHaveBeenCalledWith("sound.mp3", 1);
  });
});
