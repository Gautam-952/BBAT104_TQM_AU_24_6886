import express from "express";
import { listAuditLogs } from "../controllers/auditController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const auditRouter = express.Router();

auditRouter.use(authenticate, authorizeRoles("Admin"));

auditRouter.get("/", listAuditLogs);

export default auditRouter;
