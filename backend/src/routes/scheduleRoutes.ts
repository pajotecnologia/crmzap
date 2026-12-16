import express from "express";
import isAuth from "../middleware/isAuth";

import * as ScheduleController from "../controllers/ScheduleController";
import multer from "multer";
import uploadConfig from "../config/upload";

const upload = multer(uploadConfig);

const scheduleRoutes = express.Router();

scheduleRoutes.get("/schedules", isAuth, ScheduleController.index);
scheduleRoutes.get(
  "/schedules/google-calendar/events",
  isAuth,
  ScheduleController.googleCalendarEvents
);
scheduleRoutes.post(
  "/schedules/google-calendar/import",
  isAuth,
  ScheduleController.importGoogleCalendarEvent
);
scheduleRoutes.put(
  "/schedules/google-calendar/events/:eventId",
  isAuth,
  ScheduleController.updateGoogleCalendarEvent
);
scheduleRoutes.delete(
  "/schedules/google-calendar/events/:eventId",
  isAuth,
  ScheduleController.deleteGoogleCalendarEvent
);

scheduleRoutes.post("/schedules", isAuth, ScheduleController.store);

scheduleRoutes.put("/schedules/:scheduleId", isAuth, ScheduleController.update);

scheduleRoutes.get("/schedules/:scheduleId", isAuth, ScheduleController.show);

scheduleRoutes.delete("/schedules/:scheduleId", isAuth, ScheduleController.remove);

scheduleRoutes.post("/schedules/:id/media-upload", isAuth, upload.array("file"), ScheduleController.mediaUpload);

scheduleRoutes.delete("/schedules/:id/media-upload", isAuth, ScheduleController.deleteMedia);

export default scheduleRoutes;
