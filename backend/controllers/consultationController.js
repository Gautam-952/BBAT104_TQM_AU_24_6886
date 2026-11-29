import Consultation from "../models/Consultation.js";
import User from "../models/User.js";
import appointmentModel from "../model/appointmentModel.js";

/**
 * POST /api/consultations
 * Doctor only (Admin, Receptionist, Patient -> 403 Forbidden).
 */
export const createConsultation = async (req, res) => {
  try {
    const {
      appointmentId,
      patientId,
      symptoms,
      diagnosis,
      clinicalNotes,
      prescriptions,
      followUpDate,
    } = req.body || {};

    if (!patientId || !diagnosis) {
      return res.status(400).json({
        success: false,
        message: "Patient ID and diagnosis are required",
      });
    }

    const patient = await User.findById(patientId).select("-password");
    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    }

    const consultation = await Consultation.create({
      appointmentId: appointmentId || null,
      patientId: patient._id,
      patientName: patient.name,
      patientUhid: patient.uhid || "",
      doctorId: req.user._id,
      doctorProfileId: req.user.doctorId || "",
      doctorName: req.user.name,
      symptoms: symptoms || "",
      diagnosis: String(diagnosis).trim(),
      clinicalNotes: clinicalNotes || "",
      prescriptions: Array.isArray(prescriptions) ? prescriptions : [],
      followUpDate: followUpDate || "",
    });

    if (appointmentId) {
      await appointmentModel.findByIdAndUpdate(appointmentId, {
        isCompleted: true,
        status: "Completed",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Clinical consultation & prescription saved",
      consultation,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/consultations/:id
 * Doctor only.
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

    const { symptoms, diagnosis, clinicalNotes, prescriptions, followUpDate } =
      req.body || {};

    if (symptoms !== undefined) consultation.symptoms = symptoms;
    if (diagnosis !== undefined) consultation.diagnosis = diagnosis;
    if (clinicalNotes !== undefined) consultation.clinicalNotes = clinicalNotes;
    if (Array.isArray(prescriptions)) consultation.prescriptions = prescriptions;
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
 * Read-only consultations & prescriptions for req.user.id.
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
 * Doctor sees clinical records; Patient sees ONLY own prescriptions.
 * Admin & Receptionist are blocked (403 Forbidden) via route authorizeRoles.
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
