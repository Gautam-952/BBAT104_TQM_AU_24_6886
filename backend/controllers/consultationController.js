import Consultation, { MEDICINE_CATALOG } from "../models/Consultation.js";
import User from "../models/User.js";
import appointmentModel from "../model/appointmentModel.js";
import Facility from "../models/Facility.js";
import { recordAuditLog } from "../models/AuditLog.js";

function normalizeMedicines(medicinesInput) {
  if (!Array.isArray(medicinesInput)) return [];
  return medicinesInput
    .filter((m) => m && (m.name || m.medicine))
    .map((m) => ({
      name: String(m.name || m.medicine).trim(),
      dosage: String(m.dosage || "").trim(),
      durationDays: Math.max(1, Number(m.durationDays || 1)),
      unitPrice: Math.max(0, Number(m.unitPrice ?? 0)),
      quantity: Math.max(1, Number(m.quantity ?? 1)),
    }));
}

/**
 * GET /api/consultations/catalog
 */
export const getMedicineCatalog = (req, res) => {
  return res.status(200).json({ success: true, catalog: MEDICINE_CATALOG });
};

/**
 * POST /api/consultations
 * Doctor only. Enforces appointment state machine: appointment MUST be 'Checked-In'.
 * Transitions appointment status from Checked-In -> Completed.
 */
export const createConsultation = async (req, res) => {
  try {
    const {
      appointmentId,
      patientId,
      symptoms,
      diagnosis,
      clinicalNotes,
      medicines,
      prescriptions,
      admissionRecommended,
      recommendedWard,
      followUpDate,
    } = req.body || {};

    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({
        success: false,
        message: "Diagnosis is required",
      });
    }

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message:
          "A Checked-In appointmentId is required to submit a consultation",
      });
    }

    const appt = await appointmentModel.findById(appointmentId);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    if (
      req.user.doctorId &&
      String(appt.docId) !== String(req.user.doctorId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Appointment is not assigned to you",
      });
    }

    if (appt.status !== "Checked-In") {
      return res.status(400).json({
        success: false,
        message: `Invalid state transition: Appointment must be 'Checked-In' before submitting consultation (current: '${appt.status}')`,
      });
    }

    const targetPatientId = patientId || appt.patientId || appt.userId;
    const patient = await User.findById(targetPatientId).select("-password");
    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    }

    const structuredMeds = normalizeMedicines(medicines || prescriptions || []);
    const needsAdmission = Boolean(admissionRecommended);
    const cleanWard = needsAdmission
      ? recommendedWard || "General Ward"
      : null;

    const consultation = await Consultation.create({
      appointmentId: appt._id,
      patientId: patient._id,
      patientName: patient.name,
      patientUhid: patient.uhid || "",
      doctorId: req.user._id,
      doctorProfileId: req.user.doctorId || "",
      doctorName: req.user.name,
      symptoms: symptoms || "",
      diagnosis: String(diagnosis).trim(),
      clinicalNotes: clinicalNotes || "",
      medicines: structuredMeds,
      admissionRecommended: needsAdmission,
      recommendedWard: cleanWard,
      followUpDate: followUpDate || "",
    });

    appt.status = "Completed";
    appt.isCompleted = true;
    appt.completedAt = new Date();
    if (needsAdmission) {
      appt.admissionStatus = "Pending Bed Allocation";
    }
    await appt.save();

    // Automatically free the Doctor Cabin back to Available
    await Facility.updateMany(
      {
        category: "Doctor Cabin",
        $or: [
          { assignedDoctorId: appt.docId },
          { occupantAppointmentId: appt._id },
        ],
        status: "Occupied",
      },
      {
        $set: {
          status: "Available",
          occupantPatientId: null,
          occupantAppointmentId: null,
          assignedAt: null,
        },
      }
    );

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "CONSULTATION_COMPLETED",
      entityType: "Consultation",
      entityId: consultation._id,
      details: {
        appointmentId: String(appt._id),
        patientUhid: patient.uhid,
        diagnosis: consultation.diagnosis,
        admissionRecommended: needsAdmission,
      },
    });

    return res.status(201).json({
      success: true,
      message: needsAdmission
        ? "Consultation saved, Cabin released & Bed Allocation requested"
        : "Consultation saved, Cabin released & appointment marked Completed",
      consultation,
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/consultations/:id
 * Doctor only; blocked once appointment is Billed.
 */
export const updateConsultation = async (req, res) => {
  try {
    const consultation = await Consultation.findById(req.params.id);
    if (!consultation) {
      return res
        .status(404)
        .json({ success: false, message: "Consultation not found" });
    }

    if (String(consultation.doctorId) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only update your own clinical notes",
      });
    }

    if (consultation.appointmentId) {
      const appt = await appointmentModel.findById(consultation.appointmentId);
      if (appt?.status === "Billed") {
        return res.status(400).json({
          success: false,
          message: "Cannot modify consultation after the bill has been generated",
        });
      }
    }

    const {
      symptoms,
      diagnosis,
      clinicalNotes,
      medicines,
      prescriptions,
      followUpDate,
    } = req.body || {};

    if (symptoms !== undefined) consultation.symptoms = symptoms;
    if (diagnosis !== undefined) consultation.diagnosis = diagnosis;
    if (clinicalNotes !== undefined) consultation.clinicalNotes = clinicalNotes;
    if (Array.isArray(medicines) || Array.isArray(prescriptions)) {
      consultation.medicines = normalizeMedicines(medicines || prescriptions);
    }
    if (followUpDate !== undefined) consultation.followUpDate = followUpDate;

    await consultation.save();

    return res.status(200).json({
      success: true,
      message: "Consultation updated successfully",
      consultation,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/consultations/my (Patient only)
 */
export const listMyConsultations = async (req, res) => {
  try {
    const { search } = req.query;
    let consultations = await Consultation.find({ patientId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      consultations = consultations.filter(
        (c) =>
          (c.diagnosis || "").toLowerCase().includes(q) ||
          (c.doctorName || "").toLowerCase().includes(q) ||
          (c.symptoms || "").toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, consultations });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/consultations/:id (Doctor only)
 */
export const deleteConsultation = async (req, res) => {
  try {
    const consultation = await Consultation.findById(req.params.id);
    if (!consultation) {
      return res
        .status(404)
        .json({ success: false, message: "Consultation not found" });
    }
    if (String(consultation.doctorId) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only delete your own consultations",
      });
    }
    await consultation.deleteOne();
    return res
      .status(200)
      .json({ success: true, message: "Consultation deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/consultations
 */
export const listConsultations = async (req, res) => {
  try {
    const { patientId, search } = req.query;
    const filter = {};

    if (req.user.role === "Patient") {
      if (patientId && patientId !== req.user.id) {
        return res.status(403).json({
          success: false,
          message:
            "Forbidden: Patients cannot view other patients' consultations",
        });
      }
      filter.patientId = req.user._id;
    } else if (req.user.role === "Doctor") {
      if (patientId) {
        filter.patientId = patientId;
      } else {
        filter.doctorId = req.user._id;
      }
    }

    let consultations = await Consultation.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      consultations = consultations.filter(
        (c) =>
          (c.patientName || "").toLowerCase().includes(q) ||
          (c.patientUhid || "").toLowerCase().includes(q) ||
          (c.diagnosis || "").toLowerCase().includes(q) ||
          (c.doctorName || "").toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, consultations });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/consultations/patient/:patientId
 */
export const getPatientConsultations = async (req, res) => {
  try {
    const { patientId } = req.params;
    if (req.user.role === "Patient" && req.user.id !== patientId) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot view another patient's medical history",
      });
    }

    const consultations = await Consultation.find({ patientId })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, consultations });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/consultations/:id
 */
export const getConsultationById = async (req, res) => {
  try {
    const consultation = await Consultation.findById(req.params.id).lean();
    if (!consultation) {
      return res
        .status(404)
        .json({ success: false, message: "Consultation not found" });
    }
    if (
      req.user.role === "Patient" &&
      String(consultation.patientId) !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot access another patient's prescription",
      });
    }
    return res.status(200).json({ success: true, consultation });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
