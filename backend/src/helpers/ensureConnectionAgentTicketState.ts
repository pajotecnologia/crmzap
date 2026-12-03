import Ticket from "../models/Ticket";
import { whatsappHasConnectionAgent } from "../providers/anthropic/services/resolveConnectionAgent";
import Whatsapp from "../models/Whatsapp";
import UpdateTicketService from "../services/TicketServices/UpdateTicketService";
import { isTicketInQueueWithAgent } from "../services/QueueService/QueueFollowUpService";
import {
  isHumanAttendantTicket,
  isTicketTransferredToHuman
} from "./ticketHumanAccept";

/** Prepara ticket para o agente responder (modo bot; preserva fila quando o agente atua na fila). */
export async function ensureConnectionAgentTicketState(
  ticket: Ticket,
  whatsapp: Whatsapp,
  companyId: number
): Promise<void> {
  if (isHumanAttendantTicket(ticket) || isTicketTransferredToHuman(ticket)) return;

  const inQueueWithAgent = await isTicketInQueueWithAgent(ticket);
  if (!whatsappHasConnectionAgent(whatsapp) && !inQueueWithAgent) return;

  const patch: Record<string, unknown> = {};
  if (ticket.useIntegration !== true) patch.useIntegration = true;
  if (ticket.isBot !== true) patch.isBot = true;
  if (ticket.queueId != null && !inQueueWithAgent) patch.queueId = null;
  if (ticket.userId != null) patch.userId = null;

  if (Object.keys(patch).length) {
    await UpdateTicketService({
      ticketData: patch as any,
      ticketId: ticket.id,
      companyId
    });
    if (patch.useIntegration === true) ticket.setDataValue("useIntegration", true);
    if (patch.isBot === true) ticket.setDataValue("isBot", true);
    if (patch.queueId === null) ticket.setDataValue("queueId", null);
    if (patch.userId === null) ticket.setDataValue("userId", null);
  }
}
