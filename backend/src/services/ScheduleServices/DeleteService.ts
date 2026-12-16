import Schedule from "../../models/Schedule";
import AppError from "../../errors/AppError";
import {
  deleteGoogleCalendarSyncEvent,
  extractGoogleEventIdFromText
} from "../GoogleWorkspaceServices/googleCalendarSyncService";

const DeleteService = async (id: string | number, companyId: number): Promise<void> => {
  const schedule = await Schedule.findOne({
    where: { id, companyId }
  });

  if (!schedule) {
    throw new AppError("ERR_NO_SCHEDULE_FOUND", 404);
  }

  const googleEventId = extractGoogleEventIdFromText(schedule.body);

  await schedule.destroy();

  if (googleEventId) {
    deleteGoogleCalendarSyncEvent(companyId, googleEventId).catch(() => {});
  }
};

export default DeleteService;
