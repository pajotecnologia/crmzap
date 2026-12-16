import Activity from "../../models/Activity";
import AppError from "../../errors/AppError";
import {
  deleteGoogleCalendarSyncEvent,
  extractGoogleEventIdFromText
} from "../GoogleWorkspaceServices/googleCalendarSyncService";

const DeleteService = async (
  id: string | number,
  companyId?: number
): Promise<void> => {
  const where: { id: string | number; companyId?: number } = { id };
  if (companyId != null) where.companyId = companyId;

  const record = await Activity.findOne({ where });

  if (!record) {
    throw new AppError("ERR_NO_ACTIVITY_FOUND", 404);
  }

  const googleEventId = extractGoogleEventIdFromText(record.description);
  const recordCompanyId = Number(record.companyId);

  await record.destroy();

  if (googleEventId && recordCompanyId) {
    deleteGoogleCalendarSyncEvent(recordCompanyId, googleEventId).catch(() => {});
  }
};

export default DeleteService;

