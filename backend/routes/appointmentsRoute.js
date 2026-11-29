import express from "express";
import {
  listAppointments,
  listDoctorAppointments,
  listMyAppointments,
  getBookedSlots,
  getAppointmentById,
  createAppointment,
  publicBookAppointment,
  checkInAppointment,
  rescheduleAppointment,
  completeAppointment,
  cancelAppointment,
} from "../controllers/appointmentController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const appointmentsRouter = express.Router();

// Privacy-safe slot availability & public guest booking (auto-registers patient)
appointmentsRouter.get("/booked-slots", getBookedSlots);
appointmentsRouter.post("/public-book", publicBookAppointment);

appointmentsRouter.use(authenticate);

appointmentsRouter.get(
  "/my",
  authorizeRoles("Patient"),
  listMyAppointments
);
appointmentsRouter.get(
  "/doctor",
  authorizeRoles("Doctor"),
  listDoctorAppointments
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
appointmentsRouter.patch(
  "/:id/reschedule",
  authorizeRoles("Admin", "Receptionist", "Patient"),
  rescheduleAppointment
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
