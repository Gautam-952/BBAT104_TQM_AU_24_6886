import express from "express";
import {
  listAppointments,
  listMyAppointments,
  getBookedSlots,
  getAppointmentById,
  createAppointment,
  checkInAppointment,
  completeAppointment,
  cancelAppointment,
} from "../controllers/appointmentController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const appointmentsRouter = express.Router();

// Privacy-safe slot availability endpoint (public-to-authenticated, zero PII)
appointmentsRouter.get("/booked-slots", getBookedSlots);

appointmentsRouter.use(authenticate);

appointmentsRouter.get(
  "/my",
  authorizeRoles("Patient"),
  listMyAppointments
);
appointmentsRouter.get(
  "/",
  authorizeRoles("Admin", "Receptionist", "Doctor", "Patient"),
  listAppointments
);
appointmentsRouter.get(
  "/:id",
  authorizeRoles("Admin", "Receptionist", "Doctor", "Patient"),
  getAppointmentById
);
appointmentsRouter.post(
  "/",
  authorizeRoles("Admin", "Receptionist", "Patient"),
  createAppointment
);
appointmentsRouter.patch(
  "/:id/checkin",
  authorizeRoles("Admin", "Receptionist"),
  checkInAppointment
);
appointmentsRouter.put(
  "/:id/check-in",
  authorizeRoles("Admin", "Receptionist"),
  checkInAppointment
);
appointmentsRouter.put(
  "/:id/complete",
  authorizeRoles("Doctor"),
  completeAppointment
);
appointmentsRouter.put(
  "/:id/cancel",
  authorizeRoles("Admin", "Receptionist", "Doctor", "Patient"),
  cancelAppointment
);
appointmentsRouter.patch(
  "/:id/cancel",
  authorizeRoles("Admin", "Receptionist", "Doctor", "Patient"),
  cancelAppointment
);

export default appointmentsRouter;
