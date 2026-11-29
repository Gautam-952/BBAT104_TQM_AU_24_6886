import express from "express";
import {
  getRoleDashboard,
  getOperationalKpis,
} from "../controllers/dashboardController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const dashboardRouter = express.Router();

dashboardRouter.get("/", authenticate, getRoleDashboard);
dashboardRouter.get(
  "/kpis",
  authenticate,
  authorizeRoles("Admin", "Receptionist", "Doctor"),
  getOperationalKpis
);
dashboardRouter.get(
  "/admin",
  authenticate,
  authorizeRoles("Admin"),
  getRoleDashboard
);
dashboardRouter.get(
  "/doctor",
  authenticate,
  authorizeRoles("Doctor"),
  getRoleDashboard
);

export default dashboardRouter;
