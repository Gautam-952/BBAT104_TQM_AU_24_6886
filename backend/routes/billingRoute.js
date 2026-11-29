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

// Only Receptionist or Admin can create bills and process/collect payments
billingRouter.post("/", authorizeRoles("Receptionist", "Admin"), createBill);
billingRouter.put("/:id/pay", authorizeRoles("Receptionist", "Admin"), payBill);
billingRouter.patch(
  "/:id/pay",
  authorizeRoles("Receptionist", "Admin"),
  payBill
);

export default billingRouter;
