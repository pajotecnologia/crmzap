import AppError from "../../errors/AppError";
import ShowUserService from "../UserServices/ShowUserService";
import DeleteTicketService from "./DeleteTicketService";
import ListTicketsService from "./ListTicketsService";
import { canUserBulkCloseTickets } from "../../helpers/ticketVisibility";
import { getIO } from "../../libs/socket";

interface Request {
  companyId: number;
  userId: number;
  queueIds?: number[];
  users?: number[];
  tags?: number[];
  whatsappIds?: number[];
  showAll?: string;
  withUnreadMessages?: string;
  dateStart?: string;
  dateEnd?: string;
  updatedStart?: string;
  updatedEnd?: string;
}

interface Response {
  deleted: number;
}

const BATCH_SIZE = 20;

const BulkDeleteClosedTicketsService = async ({
  companyId,
  userId,
  queueIds = [],
  users = [],
  tags = [],
  whatsappIds = [],
  showAll = "false",
  withUnreadMessages = "false",
  dateStart,
  dateEnd,
  updatedStart,
  updatedEnd
}: Request): Promise<Response> => {
  const user = await ShowUserService(userId, companyId);

  if (!canUserBulkCloseTickets(user)) {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }

  const ticketIds = new Set<number>();
  let pageNumber = 1;
  let hasMore = true;

  while (hasMore) {
    const { tickets, hasMore: pageHasMore } = await ListTicketsService({
      pageNumber: String(pageNumber),
      status: "closed",
      userId,
      companyId,
      queueIds,
      tags,
      users,
      whatsappIds,
      showAll,
      withUnreadMessages,
      dateStart,
      dateEnd,
      updatedStart,
      updatedEnd,
      searchParam: "",
      searchOnMessages: "false"
    });

    tickets.forEach((ticket) => {
      if (ticket.status === "closed") {
        ticketIds.add(ticket.id);
      }
    });

    hasMore = pageHasMore;
    pageNumber += 1;
  }

  const ids = Array.from(ticketIds);
  const io = getIO();
  let deleted = 0;

  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const batch = ids.slice(i, i + BATCH_SIZE);

    for (const ticketId of batch) {
      await DeleteTicketService(String(ticketId), String(userId), companyId, userId);
      io.of(String(companyId)).emit(`company-${companyId}-ticket`, {
        action: "delete",
        ticketId
      });
      deleted += 1;
    }

    if (i + BATCH_SIZE < ids.length) {
      io.of(String(companyId)).emit(`company-${companyId}-ticket`, {
        action: "bulkProgress",
        type: "deleteClosed",
        processed: Math.min(i + BATCH_SIZE, ids.length),
        total: ids.length
      });
    }
  }

  io.of(String(companyId)).emit(`company-${companyId}-ticket`, {
    action: "bulkComplete",
    type: "deleteClosed",
    deleted
  });

  return { deleted };
};

export default BulkDeleteClosedTicketsService;
