import express from "express";
import {
  listPatients,
  getPatientById,
  getPatientClinicalHistory,
  registerPatientByStaff,
} from "../controllers/usersController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const patientsRouter = express.Router();

patientsRouter.get(
  "/",
  authenticate,
  authorizeRoles("Admin", "Receptionist", "Doctor"),
  listPatients
);
patientsRouter.get(
  "/:id/history",
  authenticate,
  authorizeRoles("Doctor"),
  getPatientClinicalHistory
);
patientsRouter.get(
  "/:id",
  authenticate,
  authorizeRoles("Admin", "Receptionist", "Doctor", "Patient"),
  getPatientById
);
patientsRouter.post(
  "/",
  authenticate,
  authorizeRoles("Admin", "Receptionist"),
  registerPatientByStaff
);

export default patientsRouter;
