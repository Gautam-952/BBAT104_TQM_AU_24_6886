import express from "express";
import {
  createConsultation,
  updateConsultation,
  deleteConsultation,
  listConsultations,
  listMyConsultations,
  getPatientConsultations,
  getConsultationById,
  getMedicineCatalog,
} from "../controllers/consultationController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const consultationRouter = express.Router();

consultationRouter.use(authenticate);

consultationRouter.get("/catalog", getMedicineCatalog);

// Admin & Receptionist explicitly blocked (403 Forbidden) from clinical notes & prescriptions
consultationRouter.post("/", authorizeRoles("Doctor"), createConsultation);
consultationRouter.put("/:id", authorizeRoles("Doctor"), updateConsultation);
consultationRouter.delete("/:id", authorizeRoles("Doctor"), deleteConsultation);

consultationRouter.get("/my", authorizeRoles("Patient"), listMyConsultations);
consultationRouter.get(
  "/",
  authorizeRoles("Doctor", "Patient"),
  listConsultations
);
consultationRouter.get(
  "/patient/:patientId",
  authorizeRoles("Doctor", "Patient"),
  getPatientConsultations
);
consultationRouter.get(
  "/:id",
  authorizeRoles("Doctor", "Patient"),
  getConsultationById
);

export default consultationRouter;
