import { google } from "googleapis";
import { Op } from "sequelize";
import AppError from "../../errors/AppError";
import GoogleWorkspaceConnection from "../../models/GoogleWorkspaceConnection";
import { getAuthorizedGoogleClient } from "./googleOAuthService";
import Activity from "../../models/Activity";

export type GoogleCalendarListItemDto = {
  id: string;
  summary: string;
  backgroundColor: string;
  foregroundColor: string;
  primary: boolean;
};

export type GoogleCalendarEventDto = {
  id: string;
  summary: string;
  description: string;
  location: string;
  htmlLink: string;
  start: string;
  end: string;
  status?: string;
  allDay: boolean;
  calendarId?: string;
  calendarSummary?: string;
  calendarColor?: string;
  backgroundColor?: string;
  foregroundColor?: string;
  colorId?: string;
  eventColor?: string;
  crmEntityType?: string;
  crmEntityId?: number;
};

/** Paleta padrão do Google Calendar para colorId de eventos (1..11) caso colors.get falhe. */
const GOOGLE_EVENT_COLOR_FALLBACK: Record<string, { background: string; foreground: string }> = {
  "1": { background: "#a4bdfc", foreground: "#1d1d1d" },
  "2": { background: "#7ae7bf", foreground: "#1d1d1d" },
  "3": { background: "#dbadff", foreground: "#1d1d1d" },
  "4": { background: "#ff887c", foreground: "#1d1d1d" },
  "5": { background: "#fbd75b", foreground: "#1d1d1d" },
  "6": { background: "#ffb878", foreground: "#1d1d1d" },
  "7": { background: "#46d6db", foreground: "#1d1d1d" },
  "8": { background: "#e1e1e1", foreground: "#1d1d1d" },
  "9": { background: "#5484ed", foreground: "#ffffff" },
  "10": { background: "#51b749", foreground: "#ffffff" },
  "11": { background: "#dc2127", foreground: "#ffffff" }
};

const ALL_DAY_TZ_OFFSET = "-03:00";

export function parseEventTimes(ev: {
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}): { start: string; end: string; allDay: boolean } {
  const startRaw = ev.start?.dateTime || ev.start?.date;
  const endRaw = ev.end?.dateTime || ev.end?.date;
  const allDay = Boolean(ev.start?.date && !ev.start?.dateTime);

  const parseValue = (raw?: string): Date | null => {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return new Date(`${trimmed}T00:00:00${ALL_DAY_TZ_OFFSET}`);
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const startDate = parseValue(startRaw) || new Date();
  let endDate = parseValue(endRaw);

  if (allDay) {
    if (!endDate || endDate.getTime() <= startDate.getTime()) {
      endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
    }
  } else if (!endDate || endDate.getTime() <= startDate.getTime()) {
    endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
  }

  return {
    start: startDate.toISOString(),
    end: endDate.toISOString(),
    allDay
  };
}

export async function resolveGoogleCalendarConnection(
  companyId: number,
  connectionId?: number
): Promise<GoogleWorkspaceConnection | null> {
  if (connectionId) {
    return GoogleWorkspaceConnection.findOne({
      where: {
        id: connectionId,
        companyId,
        service: "google_calendar",
        isActive: true
      }
    });
  }
  return GoogleWorkspaceConnection.findOne({
    where: { companyId, service: "google_calendar", isActive: true },
    order: [["createdAt", "DESC"]]
  });
}

export async function listGoogleCalendarEvents(params: {
  connectionId: number;
  companyId: number;
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
}) {
  const connection = await GoogleWorkspaceConnection.findOne({
    where: {
      id: params.connectionId,
      companyId: params.companyId,
      service: "google_calendar",
      isActive: true
    }
  });
  if (!connection) {
    throw new AppError("Conexão Google Calendar não encontrada.", 404);
  }

  return listEventsForConnection(connection, params);
}

export async function listGoogleCalendarEventsForCompany(params: {
  companyId: number;
  connectionId?: number;
  timeMin: string;
  timeMax: string;
  maxResults?: number;
}): Promise<{
  connected: boolean;
  connectionId?: number;
  accountEmail?: string;
  accountName?: string;
  calendars: GoogleCalendarListItemDto[];
  events: GoogleCalendarEventDto[];
}> {
  const connection = await resolveGoogleCalendarConnection(
    params.companyId,
    params.connectionId
  );

  if (!connection) {
    return { connected: false, calendars: [], events: [] };
  }

  const result = await listEventsForConnection(connection, {
    companyId: params.companyId,
    connectionId: connection.id,
    timeMin: params.timeMin,
    timeMax: params.timeMax,
    maxResults: params.maxResults || 250
  });

  return {
    connected: true,
    connectionId: connection.id,
    accountEmail: connection.accountEmail,
    accountName: connection.accountName,
    calendars: result.calendars,
    events: result.events
  };
}

async function listEventsForConnection(
  connection: GoogleWorkspaceConnection,
  params: {
    companyId: number;
    connectionId: number;
    timeMin?: string;
    timeMax?: string;
    maxResults?: number;
  }
) {
  const auth = await getAuthorizedGoogleClient(connection);
  const calendar = google.calendar({ version: "v3", auth });

  // Busca todas as agendas da conta Google com nome e cor,
  // ignorando calendários de feriados e aniversários/contatos do sistema.
  const calendarsMap = new Map<string, GoogleCalendarListItemDto>();
  try {
    const calList = await calendar.calendarList.list({
      minAccessRole: "reader"
    });
    for (const cal of calList.data.items || []) {
      const id = String(cal.id || "").trim();
      if (!id) continue;
      if (
        id.includes("#holiday@group.v.calendar.google.com") ||
        id.includes("#contacts@group.v.calendar.google.com") ||
        id.includes("#other@group.v.calendar.google.com")
      ) {
        continue;
      }
      calendarsMap.set(id, {
        id,
        summary: String(cal.summaryOverride || cal.summary || id),
        backgroundColor: String(cal.backgroundColor || "#4285F4"),
        foregroundColor: String(cal.foregroundColor || "#FFFFFF"),
        primary: Boolean(cal.primary)
      });
    }
  } catch {
    // Fallback seguro abaixo para "primary"
  }

  if (calendarsMap.size === 0) {
    calendarsMap.set("primary", {
      id: "primary",
      summary: connection.accountEmail || "Agenda principal",
      backgroundColor: "#4285F4",
      foregroundColor: "#FFFFFF",
      primary: true
    });
  }

  const calendars = Array.from(calendarsMap.values()).sort((a, b) => {
    if (a.primary && !b.primary) return -1;
    if (!a.primary && b.primary) return 1;
    return a.summary.localeCompare(b.summary, "pt-BR");
  });

  let eventPalette: Record<string, { background: string; foreground: string }> = {
    ...GOOGLE_EVENT_COLOR_FALLBACK
  };
  try {
    const colorsRes = await calendar.colors.get();
    const evColors = colorsRes.data?.event;
    if (evColors && typeof evColors === "object") {
      for (const [key, val] of Object.entries(evColors)) {
        if (val?.background) {
          eventPalette[key] = {
            background: val.background,
            foreground: val.foreground || "#1d1d1d"
          };
        }
      }
    }
  } catch {
    // Usa paleta padrão GOOGLE_EVENT_COLOR_FALLBACK
  }

  const perCalendarMax = params.maxResults || 250;
  const collected = new Map<string, GoogleCalendarEventDto>();

  for (const cal of calendars) {
    try {
      const { data } = await calendar.events.list({
        calendarId: cal.id,
        timeMin: params.timeMin,
        timeMax: params.timeMax,
        maxResults: perCalendarMax,
        singleEvents: true,
        orderBy: "startTime"
      });

      for (const ev of data.items || []) {
        if (ev.status === "cancelled") continue;
        const evId = String(ev.id || "");
        const dedupKey = `${cal.id}::${evId}`;
        if (!evId || collected.has(dedupKey)) continue;
        const { start, end, allDay } = parseEventTimes(ev);
        const evColorId = ev.colorId ? String(ev.colorId) : undefined;
        const overrideColor = evColorId ? eventPalette[evColorId] : undefined;
        const backgroundColor = overrideColor?.background || cal.backgroundColor;
        const foregroundColor = overrideColor?.foreground || cal.foregroundColor;
        const rawDescription = String(ev.description || "");
        const crmSyncMatch = rawDescription.match(
          /\[google-calendar-sync:(\w+):(\d+)\]/i
        );

        collected.set(dedupKey, {
          id: evId,
          summary: ev.summary || "(Sem título)",
          description: rawDescription,
          location: ev.location || "",
          htmlLink: ev.htmlLink || "",
          start,
          end,
          status: ev.status,
          allDay,
          calendarId: cal.id,
          calendarSummary: cal.summary,
          calendarColor: cal.backgroundColor,
          backgroundColor,
          foregroundColor,
          colorId: evColorId,
          eventColor: backgroundColor,
          crmEntityType: crmSyncMatch ? crmSyncMatch[1].toLowerCase() : undefined,
          crmEntityId: crmSyncMatch ? Number(crmSyncMatch[2]) : undefined
        });
      }
    } catch {
      // Se uma agenda secundária falhar, preserva as demais (ex.: primary)
    }
  }

  const events = Array.from(collected.values()).sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
  );

  return {
    accountEmail: connection.accountEmail,
    calendars,
    events
  };
}

const GOOGLE_MARKER = "[google-calendar:";

export function googleCalendarMarker(eventId: string): string {
  return `${GOOGLE_MARKER}${eventId}]`;
}

export async function importGoogleCalendarEventAsActivity(params: {
  companyId: number;
  userId: number;
  connectionId?: number;
  googleEventId: string;
}): Promise<Activity> {
  const connection = await resolveGoogleCalendarConnection(
    params.companyId,
    params.connectionId
  );
  if (!connection) {
    throw new AppError(
      "Conecte o Google Calendário em Integrações antes de importar.",
      400
    );
  }

  const marker = googleCalendarMarker(params.googleEventId);
  const existing = await Activity.findOne({
    where: {
      companyId: params.companyId,
      description: { [Op.like]: `%${marker}%` }
    }
  });
  if (existing) {
    return existing;
  }

  const { events } = await listEventsForConnection(connection, {
    companyId: params.companyId,
    connectionId: connection.id,
    timeMin: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString(),
    timeMax: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    maxResults: 500
  });

  const ev = events.find(e => e.id === params.googleEventId);
  if (!ev) {
    throw new AppError("Evento não encontrado no Google Calendar.", 404);
  }

  const description = [ev.description, marker].filter(Boolean).join("\n\n");

  const activity = await Activity.create({
    title: ev.summary,
    description,
    type: "event",
    status: "pending",
    date: new Date(ev.start),
    location: ev.location || "",
    link: ev.htmlLink || "",
    eventColor: ev.backgroundColor || ev.calendarColor || "#4285F4",
    companyId: params.companyId,
    userId: params.userId,
    owner: connection.accountEmail
  } as any);

  return activity;
}

const DEFAULT_TZ = "America/Sao_Paulo";

function scopeReconnectHint(service: string): string {
  return ` Reconecte em Integrações → ${service} para autorizar permissões de escrita (OAuth atualizado).`;
}

export async function createGoogleCalendarEventForCompany(params: {
  companyId: number;
  userId: number;
  connectionId?: number;
  summary: string;
  description?: string;
  location?: string;
  start: string;
  end?: string;
  timeZone?: string;
}): Promise<{
  googleEventId: string;
  htmlLink: string;
  activityId: number;
  accountEmail: string;
  start: string;
  end: string;
}> {
  const connection = await resolveGoogleCalendarConnection(
    params.companyId,
    params.connectionId
  );
  if (!connection) {
    throw new AppError(
      "Google Calendário não conectado. Conecte em Integrações → Google Calendário.",
      400
    );
  }

  const summary = String(params.summary || "").trim();
  if (!summary) {
    throw new AppError("Informe o título do evento.", 400);
  }

  const startDate = new Date(params.start);
  if (Number.isNaN(startDate.getTime())) {
    throw new AppError("Data/hora de início inválida (use ISO 8601).", 400);
  }

  let endDate: Date;
  if (params.end) {
    endDate = new Date(params.end);
    if (Number.isNaN(endDate.getTime())) {
      throw new AppError("Data/hora de fim inválida (use ISO 8601).", 400);
    }
  } else {
    endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  }

  const timeZone = params.timeZone || DEFAULT_TZ;
  const auth = await getAuthorizedGoogleClient(connection);
  const calendar = google.calendar({ version: "v3", auth });

  let inserted: { data: { id?: string | null; htmlLink?: string | null } };
  try {
    inserted = await calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary,
        description: params.description || "",
        location: params.location || "",
        start: { dateTime: startDate.toISOString(), timeZone },
        end: { dateTime: endDate.toISOString(), timeZone }
      }
    });
  } catch (err: any) {
    const msg = String(err?.message || err || "");
    if (/insufficient|scope|403|permission/i.test(msg)) {
      throw new AppError(
        `Sem permissão para criar eventos no Google Calendar.${scopeReconnectHint("Google Calendário")}`,
        403
      );
    }
    throw err;
  }

  const googleEventId = String(inserted.data.id || "");
  if (!googleEventId) {
    throw new AppError("Google não retornou ID do evento criado.", 502);
  }

  const htmlLink = String(inserted.data.htmlLink || "");
  const marker = googleCalendarMarker(googleEventId);
  const description = [params.description, marker].filter(Boolean).join("\n\n");

  const activity = await Activity.create({
    title: summary,
    description,
    type: "event",
    status: "pending",
    date: startDate,
    dateEnd: endDate,
    location: params.location || "",
    link: htmlLink,
    eventColor: "#4285F4",
    companyId: params.companyId,
    userId: params.userId,
    owner: connection.accountEmail
  } as any);

  return {
    googleEventId,
    htmlLink,
    activityId: activity.id,
    accountEmail: connection.accountEmail,
    start: startDate.toISOString(),
    end: endDate.toISOString()
  };
}

function throwIfGoogleScopeDenied(err: any, actionLabel: string): never {
  const msg = String(err?.message || err || "");
  if (/insufficient|scope|403|permission/i.test(msg)) {
    throw new AppError(
      `Sem permissão para ${actionLabel} no Google Calendar.${scopeReconnectHint("Google Calendário")}`,
      403
    );
  }
  throw err;
}

export async function updateGoogleCalendarEventForCompany(params: {
  companyId: number;
  connectionId?: number;
  eventId: string;
  calendarId?: string;
  summary: string;
  description?: string;
  location?: string;
  start: string;
  end?: string;
  timeZone?: string;
}): Promise<GoogleCalendarEventDto> {
  const connection = await resolveGoogleCalendarConnection(
    params.companyId,
    params.connectionId
  );
  if (!connection) {
    throw new AppError(
      "Google Calendário não conectado. Conecte em Integrações → Google Calendário.",
      400
    );
  }

  const eventId = String(params.eventId || "").trim();
  if (!eventId) {
    throw new AppError("Informe o ID do evento Google.", 400);
  }

  const summary = String(params.summary || "").trim();
  if (!summary) {
    throw new AppError("Informe o título do evento.", 400);
  }

  const startDate = new Date(params.start);
  if (Number.isNaN(startDate.getTime())) {
    throw new AppError("Data/hora de início inválida (use ISO 8601).", 400);
  }

  const endDate = params.end
    ? new Date(params.end)
    : new Date(startDate.getTime() + 60 * 60 * 1000);
  if (Number.isNaN(endDate.getTime())) {
    throw new AppError("Data/hora de fim inválida (use ISO 8601).", 400);
  }

  const timeZone = params.timeZone || DEFAULT_TZ;
  const calendarId = String(params.calendarId || "").trim() || "primary";
  const auth = await getAuthorizedGoogleClient(connection);
  const calendar = google.calendar({ version: "v3", auth });

  let updatedData: any;
  try {
    const res = await calendar.events.patch({
      calendarId,
      eventId,
      requestBody: {
        summary,
        description: params.description ?? "",
        location: params.location ?? "",
        start: { dateTime: startDate.toISOString(), timeZone },
        end: { dateTime: endDate.toISOString(), timeZone }
      }
    });
    updatedData = res.data;
  } catch (err: any) {
    throwIfGoogleScopeDenied(err, "editar eventos");
  }

  const parsedTimes = parseEventTimes(updatedData || {
    start: { dateTime: startDate.toISOString() },
    end: { dateTime: endDate.toISOString() }
  });

  return {
    id: String(updatedData?.id || eventId),
    summary: String(updatedData?.summary || summary),
    description: String(updatedData?.description ?? params.description ?? ""),
    location: String(updatedData?.location ?? params.location ?? ""),
    htmlLink: String(updatedData?.htmlLink || ""),
    start: parsedTimes.start,
    end: parsedTimes.end,
    status: updatedData?.status,
    allDay: parsedTimes.allDay,
    calendarId
  };
}

export async function deleteGoogleCalendarEventForCompany(params: {
  companyId: number;
  connectionId?: number;
  eventId: string;
  calendarId?: string;
}): Promise<{ deleted: boolean }> {
  const connection = await resolveGoogleCalendarConnection(
    params.companyId,
    params.connectionId
  );
  if (!connection) {
    throw new AppError(
      "Google Calendário não conectado. Conecte em Integrações → Google Calendário.",
      400
    );
  }

  const eventId = String(params.eventId || "").trim();
  if (!eventId) {
    throw new AppError("Informe o ID do evento Google.", 400);
  }

  const calendarId = String(params.calendarId || "").trim() || "primary";
  const auth = await getAuthorizedGoogleClient(connection);
  const calendar = google.calendar({ version: "v3", auth });

  try {
    await calendar.events.delete({
      calendarId,
      eventId
    });
  } catch (err: any) {
    const status = err?.code || err?.response?.status;
    if (status === 404 || status === 410) {
      return { deleted: true };
    }
    throwIfGoogleScopeDenied(err, "excluir eventos");
  }

  return { deleted: true };
}
