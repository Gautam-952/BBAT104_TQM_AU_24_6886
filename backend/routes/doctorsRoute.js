import express from "express";
import doctorModel from "../model/doctorModel.js";
import { doctorList } from "../controllers/doctorController.js";
import { addDoctor as adminAddDoctor } from "../controllers/adminController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const doctorsRouter = express.Router();

// Read-only directory for all users/patients
doctorsRouter.get("/", doctorList);
doctorsRouter.get("/:id", async (req, res) => {
  try {
    const doc = await doctorModel
      .findById(req.params.id)
      .select(["-password", "-email"])
      .lean();
    if (!doc) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    return res.status(200).json({ success: true, doctor: doc });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Mutating doctor routes locked to Admin only (403 for Patient, Doctor, Receptionist)
doctorsRouter.post("/", authenticate, authorizeRoles("Admin"), adminAddDoctor);
doctorsRouter.put(
  "/:id",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const updated = await doctorModel
        .findByIdAndUpdate(req.params.id, req.body, {
          new: true,
          runValidators: true,
        })
        .select("-password");
      if (!updated) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found" });
      }
      return res.status(200).json({ success: true, doctor: updated });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }
);
doctorsRouter.delete(
  "/:id",
  authenticate,
  authorizeRoles("Admin"),
  async (req, res) => {
    try {
      const deleted = await doctorModel.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found" });
      }
      return res
        .status(200)
        .json({ success: true, message: "Doctor removed" });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
);

export default doctorsRouter;
