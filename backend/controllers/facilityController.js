import Facility from "../models/Facility.js";
import User from "../models/User.js";
import appointmentModel from "../model/appointmentModel.js";
import { recordAuditLog } from "../models/AuditLog.js";

/**
 * GET /api/facilities
 * Returns all Doctor Cabins, Ward Beds, and Admin Cabins + live occupancy summary.
 */
export const listFacilities = async (req, res) => {
  try {
    const { category, status, wardType } = req.query;
    const filter = {};
    if (category && category !== "All") filter.category = category;
    if (status && status !== "All") filter.status = status;
    if (wardType && wardType !== "All") filter.wardType = wardType;

    const units = await Facility.find(filter)
      .populate("assignedDoctorId", "name speciality cabinCode")
      .populate("occupantPatientId", "name uhid phone")
      .sort({ category: 1, unitCode: 1 })
      .lean();

    const sanitizedUnits =
      req.user.role === "Patient"
        ? units.map((u) => ({
            ...u,
            occupantPatientId:
              u.occupantPatientId &&
              String(u.occupantPatientId._id) === req.user.id
                ? u.occupantPatientId
                : null,
          }))
        : units;

    const allUnits = await Facility.find({}).lean();
    const countGroup = (cat) => {
      const grp = allUnits.filter((u) => u.category === cat);
      return {
        total: grp.length,
        occupied: grp.filter((u) => u.status === "Occupied").length,
        available: grp.filter((u) => u.status === "Available").length,
        maintenance: grp.filter((u) => u.status === "Maintenance").length,
      };
    };

    return res.status(200).json({
      success: true,
      units: sanitizedUnits,
      summary: {
        doctorCabins: countGroup("Doctor Cabin"),
        wardBeds: countGroup("Ward Bed"),
        adminCabins: countGroup("Admin Cabin"),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/facilities (Admin only)
 */
export const createFacilityUnit = async (req, res) => {
  try {
    const { unitCode, label, category, wardType, dailyRate } = req.body || {};
    if (!unitCode || !category || !wardType) {
      return res.status(400).json({
        success: false,
        message: "unitCode, category, and wardType are required",
      });
    }

    const cleanCode = String(unitCode).trim().toUpperCase();
    if (await Facility.findOne({ unitCode: cleanCode })) {
      return res.status(409).json({
        success: false,
        message: `Unit ${cleanCode} already exists`,
      });
    }

    const unit = await Facility.create({
      unitCode: cleanCode,
      label: label ? String(label).trim() : "",
      category,
      wardType,
      dailyRate: Number(dailyRate || 0),
    });

    return res.status(201).json({
      success: true,
      message: `Facility unit ${unit.unitCode} created`,
      unit,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/facilities/:id/status (Admin only)
 */
export const updateFacilityStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!["Available", "Maintenance"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Admin toggle supports 'Available' or 'Maintenance' only",
      });
    }

    const unit = await Facility.findById(req.params.id);
    if (!unit) {
      return res
        .status(404)
        .json({ success: false, message: "Facility unit not found" });
    }
    if (unit.status === "Occupied") {
      return res.status(409).json({
        success: false,
        message: `Cannot change status while ${unit.unitCode} is Occupied`,
      });
    }

    unit.status = status;
    await unit.save();

    return res.status(200).json({
      success: true,
      message: `${unit.unitCode} marked as ${status}`,
      unit,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/facilities/beds/:bedId/allocate (Receptionist, Admin only)
 * Poka-Yoke: blocks double-occupancy on bed AND prevents patient holding 2 active beds.
 */
export const allocateBed = async (req, res) => {
  try {
    const { bedId } = req.params;
    const { patientId, appointmentId } = req.body || {};

    const bed = await Facility.findById(bedId);
    if (!bed) {
      return res
        .status(404)
        .json({ success: false, message: "Ward Bed not found" });
    }
    if (bed.category !== "Ward Bed") {
      return res.status(400).json({
        success: false,
        message: `${bed.unitCode} is a ${bed.category}, not an inpatient Ward Bed`,
      });
    }
    if (bed.status !== "Available") {
      return res.status(409).json({
        success: false,
        message: `Poka-Yoke Bed Conflict: Bed ${bed.unitCode} is currently ${bed.status}`,
      });
    }

    let linkedAppt = null;
    if (appointmentId) {
      linkedAppt = await appointmentModel.findById(appointmentId);
      if (!linkedAppt) {
        return res
          .status(404)
          .json({ success: false, message: "Linked appointment not found" });
      }
    }

    const targetPatientId =
      patientId || linkedAppt?.patientId || linkedAppt?.userId;
    if (!targetPatientId) {
      return res.status(400).json({
        success: false,
        message: "patientId or appointmentId is required to allocate a bed",
      });
    }

    const patient = await User.findById(targetPatientId).select("-password");
    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    }

    const existingActiveBed = await Facility.findOne({
      category: "Ward Bed",
      occupantPatientId: patient._id,
      status: "Occupied",
    });
    if (existingActiveBed) {
      return res.status(409).json({
        success: false,
        message: `Poka-Yoke Guard: Patient already occupies Ward Bed ${existingActiveBed.unitCode}`,
      });
    }

    bed.status = "Occupied";
    bed.occupantPatientId = patient._id;
    bed.occupantAppointmentId = linkedAppt?._id || null;
    bed.assignedAt = new Date();
    await bed.save();

    if (!linkedAppt) {
      linkedAppt = await appointmentModel
        .findOne({
          patientId: patient._id,
          admissionStatus: "Pending Bed Allocation",
        })
        .sort({ date: -1 });
    }

    if (linkedAppt) {
      linkedAppt.assignedBedId = bed._id;
      linkedAppt.assignedBedCode = bed.unitCode;
      linkedAppt.admissionStatus = "Admitted";
      await linkedAppt.save();
    }

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "BED_ALLOCATED",
      entityType: "Facility",
      entityId: bed._id,
      details: {
        bedCode: bed.unitCode,
        wardType: bed.wardType,
        patientUhid: patient.uhid,
        appointmentId: linkedAppt ? String(linkedAppt._id) : null,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Bed ${bed.unitCode} (${bed.wardType}) allocated to ${patient.name}`,
      bed,
      appointment: linkedAppt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/facilities/beds/:bedId/release (Receptionist, Admin only)
 */
export const releaseBed = async (req, res) => {
  try {
    const bed = await Facility.findById(req.params.bedId);
    if (!bed) {
      return res
        .status(404)
        .json({ success: false, message: "Ward Bed not found" });
    }

    if (bed.occupantAppointmentId) {
      await appointmentModel.findByIdAndUpdate(bed.occupantAppointmentId, {
        admissionStatus: "Discharged",
      });
    }

    bed.status = "Available";
    bed.occupantPatientId = null;
    bed.occupantAppointmentId = null;
    bed.assignedAt = null;
    await bed.save();

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "BED_DISCHARGED",
      entityType: "Facility",
      entityId: bed._id,
      details: { bedCode: bed.unitCode, wardType: bed.wardType },
    });

    return res.status(200).json({
      success: true,
      message: `Bed ${bed.unitCode} released back to Available`,
      bed,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
