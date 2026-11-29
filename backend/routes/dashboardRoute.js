import express from "express";
import { getRoleDashboard } from "../controllers/dashboardController.js";
import { authenticate } from "../middleware/auth.js";

const dashboardRouter = express.Router();

dashboardRouter.get("/", authenticate, getRoleDashboard);

export default dashboardRouter;
