const mockScheduleFindAll = jest.fn();
const mockFindConflictingScheduleSlot = jest.fn();
const mockListGoogleCalendarEventsForCompany = jest.fn();

jest.mock("../utils/logger", () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn()
  }
}));

jest.mock("../models/Schedule", () => ({
  __esModule: true,
  default: {
    findAll: mockScheduleFindAll
  }
}));

jest.mock("../helpers/scheduleSlotConflict", () => ({
  __esModule: true,
  findConflictingScheduleSlot: mockFindConflictingScheduleSlot
}));

jest.mock("../services/GoogleWorkspaceServices/googleCalendarEventsService", () => ({
  __esModule: true,
  listGoogleCalendarEventsForCompany: mockListGoogleCalendarEventsForCompany
}));

import {
  findCombinedScheduleConflict,
  parseGoogleEventInterval,
  queryAgendaAvailability
} from "../helpers/agendaAvailability";

function makeScheduleRow(sendAtIso: string) {
  return {
    getDataValue: (key: string) => (key === "sendAt" ? new Date(sendAtIso) : undefined)
  };
}

describe("agendaAvailability (CRM + Google Calendar)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockScheduleFindAll.mockResolvedValue([]);
    mockFindConflictingScheduleSlot.mockResolvedValue(null);
    mockListGoogleCalendarEventsForCompany.mockResolvedValue({
      connected: false,
      events: []
    });
  });

  it("parseGoogleEventInterval converte evento allDay YYYY-MM-DD no fuso -03:00", () => {
    const parsed = parseGoogleEventInterval({
      id: "ev-all-day",
      summary: "Feriado",
      description: "",
      location: "",
      htmlLink: "",
      start: "2026-12-15",
      end: "2026-12-16",
      allDay: true,
      status: "confirmed"
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.startMs).toBe(new Date("2026-12-15T00:00:00-03:00").getTime());
    expect(parsed?.endMs).toBe(new Date("2026-12-16T00:00:00-03:00").getTime());
    expect(parsed?.source).toBe("google_calendar");
  });

  it("parseGoogleEventInterval ignora eventos cancelados", () => {
    const parsed = parseGoogleEventInterval({
      id: "ev-cancelled",
      summary: "Cancelado",
      description: "",
      location: "",
      htmlLink: "",
      start: "2026-12-15T14:00:00-03:00",
      end: "2026-12-15T15:00:00-03:00",
      allDay: false,
      status: "cancelled"
    });

    expect(parsed).toBeNull();
  });

  it("findCombinedScheduleConflict detecta conflito no CRM antes mesmo do Google", async () => {
    mockFindConflictingScheduleSlot.mockResolvedValue(
      makeScheduleRow("2026-12-15T14:00:00-03:00")
    );

    const res = await findCombinedScheduleConflict(
      1,
      new Date("2026-12-15T14:00:00-03:00"),
      30
    );

    expect(res.conflict).toBe(true);
    expect(res.source).toBe("crm");
    expect(mockListGoogleCalendarEventsForCompany).not.toHaveBeenCalled();
  });

  it("findCombinedScheduleConflict detecta conflito com evento real do Google Calendar", async () => {
    mockListGoogleCalendarEventsForCompany.mockResolvedValue({
      connected: true,
      accountEmail: "agenda@empresa.com",
      events: [
        {
          id: "gcal-1",
          summary: "Reunião Externa",
          start: "2026-12-15T14:00:00-03:00",
          end: "2026-12-15T15:00:00-03:00",
          allDay: false,
          status: "confirmed"
        }
      ]
    });

    const res = await findCombinedScheduleConflict(
      1,
      new Date("2026-12-15T14:30:00-03:00"),
      30
    );

    expect(res.conflict).toBe(true);
    expect(res.source).toBe("google_calendar");
    expect(res.summary).toBe("Reunião Externa");
  });

  it("findCombinedScheduleConflict detecta bloqueio de dia inteiro no Google Calendar", async () => {
    mockListGoogleCalendarEventsForCompany.mockResolvedValue({
      connected: true,
      events: [
        {
          id: "gcal-allday",
          summary: "Bloqueio dia inteiro",
          start: "2026-12-15",
          end: "2026-12-16",
          allDay: true,
          status: "confirmed"
        }
      ]
    });

    const res = await findCombinedScheduleConflict(
      1,
      new Date("2026-12-15T10:00:00-03:00"),
      30
    );

    expect(res.conflict).toBe(true);
    expect(res.source).toBe("google_calendar");
  });

  it("findCombinedScheduleConflict degrada graciosamente se Google Calendar falhar", async () => {
    mockListGoogleCalendarEventsForCompany.mockRejectedValue(
      new Error("Google API timeout")
    );

    const res = await findCombinedScheduleConflict(
      1,
      new Date("2026-12-15T10:00:00-03:00"),
      30
    );

    expect(res.conflict).toBe(false);
  });

  it("queryAgendaAvailability combina CRM + Google Calendar e identifica horário ocupado vs livre", async () => {
    mockScheduleFindAll.mockResolvedValue([
      makeScheduleRow("2026-12-15T10:00:00-03:00")
    ]);
    mockListGoogleCalendarEventsForCompany.mockResolvedValue({
      connected: true,
      accountEmail: "contato@clinica.com",
      events: [
        {
          id: "gcal-busy",
          summary: "Consulta Médica",
          start: "2026-12-15T14:00:00-03:00",
          end: "2026-12-15T15:00:00-03:00",
          allDay: false,
          status: "confirmed"
        },
        {
          id: "gcal-cancelled",
          summary: "Cancelada",
          start: "2026-12-15T16:00:00-03:00",
          end: "2026-12-15T17:00:00-03:00",
          allDay: false,
          status: "cancelled"
        }
      ]
    });

    const busyCheck = await queryAgendaAvailability({
      companyId: 1,
      targetDate: "2026-12-15",
      rawText: "tem horário dia 15/12 às 14h?",
      now: new Date("2026-12-10T09:00:00-03:00")
    });

    expect(busyCheck.googleCalendarConnected).toBe(true);
    expect(busyCheck.requestedTime).toBe("14:00");
    expect(busyCheck.requestedTimeAvailable).toBe(false);
    expect(busyCheck.busySlots).toEqual([
      { start: "10:00", end: "10:30", source: "crm" },
      { start: "14:00", end: "15:00", source: "google_calendar" }
    ]);
    expect(busyCheck.availableRanges).toEqual([
      { start: "08:00", end: "10:00" },
      { start: "10:30", end: "14:00" },
      { start: "15:00", end: "18:00" }
    ]);
    expect(busyCheck.message).toContain("14:00");
    expect(busyCheck.message).toContain("não está disponível");

    const freeCheck = await queryAgendaAvailability({
      companyId: 1,
      targetDate: "2026-12-15",
      rawText: "e às 16h está livre?",
      now: new Date("2026-12-10T09:00:00-03:00")
    });

    expect(freeCheck.requestedTime).toBe("16:00");
    expect(freeCheck.requestedTimeAvailable).toBe(true);
    expect(freeCheck.message).toContain("disponível");
  });

  it("queryAgendaAvailability descarta horários passados quando consulta é para hoje", async () => {
    const res = await queryAgendaAvailability({
      companyId: 1,
      rawText: "quais horários livres hoje?",
      now: new Date("2026-12-15T15:10:00-03:00")
    });

    expect(res.date).toBe("2026-12-15");
    expect(res.availableRanges).toEqual([{ start: "15:30", end: "18:00" }]);
    expect(res.suggestedTimes[0]).toBe("15:30");
  });
});
