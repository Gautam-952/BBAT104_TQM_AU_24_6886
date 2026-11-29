import express from "express";
import {
  listFacilities,
  createFacilityUnit,
  updateFacilityStatus,
  allocateBed,
  releaseBed,
} from "../controllers/facilityController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const facilityRouter = express.Router();

facilityRouter.use(authenticate);

facilityRouter.get("/", listFacilities);

// Admin-only unit creation & maintenance status toggles (403 for Receptionist/Doctor/Patient)
facilityRouter.post("/", authorizeRoles("Admin"), createFacilityUnit);
facilityRouter.patch("/:id/status", authorizeRoles("Admin"), updateFacilityStatus);

// Receptionist & Admin bed allocation and discharge (403 for Doctor/Patient)
facilityRouter.post(
  "/beds/:bedId/allocate",
  authorizeRoles("Receptionist", "Admin"),
  allocateBed
);
facilityRouter.post(
  "/beds/:bedId/release",
  authorizeRoles("Receptionist", "Admin"),
  releaseBed
);

export default facilityRouter;
