import express from "express";
import doctorModel from "../model/doctorModel.js";
import User from "../models/User.js";
import Facility from "../models/Facility.js";
import { doctorList } from "../controllers/doctorController.js";
import { addDoctor as adminAddDoctor } from "../controllers/adminController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const doctorsRouter = express.Router();

// Read-only directory for all users/patients (public)
doctorsRouter.get("/", doctorList);
doctorsRouter.get("/:id", async (req, res) => {
  try {
    const doc = await doctorModel
      .findById(req.params.id)
      .select("-password")
      .lean();
    if (!doc) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    const linkedUser = await User.findOne({
      role: "Doctor",
      $or: [{ doctorId: doc._id }, { email: String(doc.email).toLowerCase() }],
    })
      .select("phone")
      .lean();
    return res.status(200).json({
      success: true,
      doctor: {
        ...doc,
        available: doc.available !== false,
        fees: doc.fees ?? doc.fee ?? 600,
        fee: doc.fee ?? doc.fees ?? 600,
        phone: doc.phone || linkedUser?.phone || "",
      },
    });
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
      const updatePayload = { ...req.body };
      if (updatePayload.fee !== undefined && updatePayload.fees === undefined) {
        updatePayload.fees = Number(updatePayload.fee);
      } else if (
        updatePayload.fees !== undefined &&
        updatePayload.fee === undefined
      ) {
        updatePayload.fee = Number(updatePayload.fees);
      }

      const updated = await doctorModel
        .findByIdAndUpdate(req.params.id, updatePayload, {
          new: true,
          runValidators: true,
        })
        .select("-password");
      if (!updated) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found" });
      }

      const userSync = {};
      if (updatePayload.name) userSync.name = updated.name;
      if (updatePayload.phone) userSync.phone = updatePayload.phone;
      if (Object.keys(userSync).length > 0) {
        await User.updateOne(
          { role: "Doctor", doctorId: updated._id },
          { $set: userSync }
        );
      }

      if (updatePayload.speciality) {
        await Facility.updateOne(
          { category: "Doctor Cabin", assignedDoctorId: updated._id },
          { $set: { label: `${updated.speciality} OPD Cabin` } }
        );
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
      await Facility.deleteMany({
        category: "Doctor Cabin",
        assignedDoctorId: deleted._id,
      });
      await User.deleteMany({
        role: "Doctor",
        $or: [{ doctorId: deleted._id }, { email: deleted.email }],
      });
      return res
        .status(200)
        .json({ success: true, message: "Doctor, user account & cabin removed" });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
);

export default doctorsRouter;
