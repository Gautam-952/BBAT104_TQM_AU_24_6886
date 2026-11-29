import express from "express";
import {
  listBills,
  getBillById,
  createBill,
  payBill,
} from "../controllers/billingController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const billingRouter = express.Router();

billingRouter.use(authenticate);

// Doctor explicitly blocked (403 Forbidden) from all billing routes
billingRouter.get(
  "/",
  authorizeRoles("Admin", "Receptionist", "Patient"),
  listBills
);
billingRouter.get(
  "/:id",
  authorizeRoles("Admin", "Receptionist", "Patient"),
  getBillById
);
billingRouter.post("/", authorizeRoles("Admin", "Receptionist"), createBill);
billingRouter.put(
  "/:id/pay",
  authorizeRoles("Admin", "Receptionist", "Patient"),
  payBill
);

export default billingRouter;
