import validator from "validator";
import appointmentModel from "../model/appointmentModel.js";
import doctorModel from "../model/doctorModel.js";
import User from "../models/User.js";
import Consultation from "../models/Consultation.js";
import Bill from "../models/Bill.js";
import Facility from "../models/Facility.js";
import { recordAuditLog } from "../models/AuditLog.js";
import { signUserToken } from "../middleware/auth.js";
import { sanitizeUser } from "./authController.js";
import {
  isValidName,
  isValidIndianPhone,
  normalizeName,
  normalizePhone,
  NAME_ERROR_MSG,
  PHONE_ERROR_MSG,
} from "../utils/validators.js";

function parseSlotDate(slotDate) {
  if (!slotDate) return null;
  const str = String(slotDate).trim();
  if (str.includes("_")) {
    const [d, m, y] = str.split("_").map((n) => parseInt(n, 10));
    if (!d || !m || !y) return null;
    return new Date(y, m - 1, d);
  }
  if (str.includes("-")) {
    const [y, m, d] = str.split("-").map((n) => parseInt(n, 10));
    if (!d || !m || !y) return null;
    return new Date(y, m - 1, d);
  }
  return null;
}

function isPastSlotDate(slotDate) {
  const parsed = parseSlotDate(slotDate);
  if (!parsed || Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return parsed < todayStart;
}

/**
 * GET /api/appointments/booked-slots?doctorId=...&date=...
 * Privacy-safe: returns ONLY occupied time slots (zero patient PII).
 */
export const getBookedSlots = async (req, res) => {
  try {
    const { doctorId, docId, date } = req.query;
    const targetDocId = doctorId || docId;
    if (!targetDocId) {
      return res.status(400).json({
        success: false,
        message: "doctorId query parameter is required",
      });
    }

    const filter = {
      docId: String(targetDocId),
      status: { $ne: "Cancelled" },
      cancelled: false,
    };
    if (date) {
      filter.slotDate = String(date);
    }

    const activeAppts = await appointmentModel
      .find(filter)
      .select("slotDate slotTime -_id")
      .lean();

    const bookedByDate = {};
    for (const a of activeAppts) {
      if (!bookedByDate[a.slotDate]) bookedByDate[a.slotDate] = [];
      if (!bookedByDate[a.slotDate].includes(a.slotTime)) {
        bookedByDate[a.slotDate].push(a.slotTime);
      }
    }

    const bookedSlots = date ? bookedByDate[String(date)] || [] : [];

    return res.status(200).json({
      success: true,
      doctorId: String(targetDocId),
      date: date || null,
      bookedSlots,
      bookedByDate,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/appointments/my (Patient only)
 * Enriches own appointments with linked Consultation & Bill for visit timeline.
 */
export const listMyAppointments = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {
      $or: [{ patientId: req.user._id }, { userId: req.user.id }],
    };

    if (status && status !== "All") {
      if (status === "Upcoming") {
        filter.status = { $in: ["Scheduled", "Checked-In"] };
      } else if (status === "Completed") {
        filter.status = { $in: ["Completed", "Billed"] };
      } else {
        filter.status = status;
      }
    }

    let appointments = await appointmentModel
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      appointments = appointments.filter(
        (item) =>
          (item.docData?.name || "").toLowerCase().includes(q) ||
          (item.docData?.speciality || "").toLowerCase().includes(q) ||
          (item.slotDate || "").toLowerCase().includes(q)
      );
    }

    const apptIds = appointments.map((a) => a._id);
    const [consultations, bills] = await Promise.all([
      Consultation.find({
        patientId: req.user._id,
        appointmentId: { $in: apptIds },
      }).lean(),
      Bill.find({
        patientId: req.user._id,
        appointmentId: { $in: apptIds },
      }).lean(),
    ]);

    const consultMap = new Map(
      consultations.map((c) => [String(c.appointmentId), c])
    );
    const billMap = new Map(bills.map((b) => [String(b.appointmentId), b]));

    const enriched = appointments.map((a) => ({
      ...a,
      consultation: consultMap.get(String(a._id)) || null,
      bill: billMap.get(String(a._id)) || null,
    }));

    return res.status(200).json({ success: true, appointments: enriched });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/appointments/doctor (Doctor only)
 * Strictly isolated to req.user.doctorProfileId; rejects attempts to query another doctor (403).
 */
export const listDoctorAppointments = async (req, res) => {
  try {
    const requestedDoc = req.query.doctorId || req.query.docId;
    const ownDocId = String(req.user.doctorProfileId || req.user.doctorId || "");
    if (requestedDoc && String(requestedDoc) !== ownDocId) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Doctors cannot view another doctor's appointments",
      });
    }

    const { status, search } = req.query;
    const filter = { docId: ownDocId };
    if (status && status !== "All") {
      filter.status = status;
    }

    let appointments = await appointmentModel
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      appointments = appointments.filter(
        (item) =>
          (item.userData?.name || "").toLowerCase().includes(q) ||
          (item.patientUhid || item.userData?.uhid || "")
            .toLowerCase()
            .includes(q) ||
          (item.slotDate || "").toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, appointments });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/appointments
 * Role-scoped listing with Q03 multi-criteria search filters.
 */
export const listAppointments = async (req, res) => {
  try {
    const { status, docId, doctorId, slotDate, search } = req.query;
    const filter = {};

    if (req.user.role === "Patient") {
      filter.$or = [{ patientId: req.user._id }, { userId: req.user.id }];
    } else if (req.user.role === "Doctor") {
      const requested = doctorId || docId;
      const ownDocId = String(req.user.doctorProfileId || req.user.doctorId || "");
      if (requested && String(requested) !== ownDocId) {
        return res.status(403).json({
          success: false,
          message:
            "Forbidden: Doctors cannot view another doctor's appointments",
        });
      }
      filter.docId = ownDocId;
    } else if (docId || doctorId) {
      filter.docId = docId || doctorId;
    }

    if (slotDate) {
      filter.slotDate = slotDate;
    }

    if (status && status !== "All") {
      filter.status = status;
    }

    let appointments = await appointmentModel
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      appointments = appointments.filter((item) => {
        const pName = (item.userData?.name || "").toLowerCase();
        const pUhid = (
          item.patientUhid ||
          item.userData?.uhid ||
          ""
        ).toLowerCase();
        const dName = (item.docData?.name || "").toLowerCase();
        const spec = (item.docData?.speciality || "").toLowerCase();
        return (
          pName.includes(q) ||
          pUhid.includes(q) ||
          dName.includes(q) ||
          spec.includes(q)
        );
      });
    }

    return res.status(200).json({ success: true, appointments });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/appointments/:id
 */
export const getAppointmentById = async (req, res) => {
  try {
    const appt = await appointmentModel.findById(req.params.id).lean();
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const apptPatientId = String(appt.patientId || appt.userId || "");
    if (req.user.role === "Patient" && apptPatientId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot view another patient's appointment",
      });
    }

    if (
      req.user.role === "Doctor" &&
      String(appt.docId) !== String(req.user.doctorId || "")
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Appointment is not assigned to you",
      });
    }

    return res.status(200).json({ success: true, appointment: appt });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

async function assertSlotBookable({ docId, slotDate, slotTime }) {
  if (isPastSlotDate(slotDate)) {
    const err = new Error(
      "Poka-Yoke Date Error: Cannot book an appointment for a past date"
    );
    err.statusCode = 400;
    throw err;
  }

  const docData = await doctorModel.findById(docId).select("-password");
  if (!docData) {
    const err = new Error("Doctor not found");
    err.statusCode = 404;
    throw err;
  }
  if (!docData.available) {
    const err = new Error("Doctor is currently unavailable for appointments");
    err.statusCode = 400;
    throw err;
  }

  const activeConflict = await appointmentModel.findOne({
    docId: String(docId),
    slotDate: String(slotDate),
    slotTime: String(slotTime),
    status: { $ne: "Cancelled" },
    cancelled: false,
  });

  const slotsBooked = { ...(docData.slots_booked || {}) };
  const slotList = slotsBooked[slotDate] || [];

  if (activeConflict || slotList.includes(slotTime)) {
    const err = new Error(
      `Slot already booked: ${docData.name} already has an active appointment on ${slotDate.replace(/_/g, "/")} at ${slotTime}`
    );
    err.statusCode = 409;
    throw err;
  }

  return { docData, slotsBooked, slotList };
}

async function persistScheduledAppointment({
  patientUser,
  docData,
  slotsBooked,
  slotList,
  slotDate,
  slotTime,
  notes,
}) {
  slotsBooked[slotDate] = [...slotList, slotTime];

  const doctorFee = Number(docData.fees ?? docData.fee ?? 0);
  const assignedCabin = await Facility.findOne({
    category: "Doctor Cabin",
    assignedDoctorId: docData._id,
  }).lean();
  const cabinCode = assignedCabin?.unitCode || docData.cabinCode || "";

  const cleanDoc = docData.toObject();
  delete cleanDoc.slots_booked;
  cleanDoc.fees = doctorFee;
  cleanDoc.fee = doctorFee;
  cleanDoc.cabinCode = cabinCode;

  const cleanPatient = patientUser.toObject();
  delete cleanPatient.password;

  const newAppointment = await appointmentModel.create({
    patientId: patientUser._id,
    userId: String(patientUser._id),
    docId: String(docData._id),
    slotDate: String(slotDate),
    slotTime: String(slotTime),
    userData: cleanPatient,
    docData: cleanDoc,
    patientUhid: patientUser.uhid || "",
    cabinCode,
    amount: doctorFee,
    date: Date.now(),
    status: "Scheduled",
    bookedAt: new Date(),
    notes: notes || "",
  });

  await doctorModel.findByIdAndUpdate(docData._id, {
    slots_booked: slotsBooked,
  });

  return newAppointment;
}

/**
 * POST /api/appointments/public-book
 * Unauthenticated guest booking with Poka-Yoke validation + automatic Patient registration.
 */
export const publicBookAppointment = async (req, res) => {
  try {
    const {
      doctorId,
      docId,
      slotDate,
      slotTime,
      patientName,
      name,
      phone,
      email,
      notes,
    } = req.body || {};

    const targetDocId = doctorId || docId;
    const rawName = patientName || name;

    if (!targetDocId || !slotDate || !slotTime || !rawName || !phone || !email) {
      return res.status(400).json({
        success: false,
        message:
          "Doctor, slot date, slot time, full name, mobile number, and email are required",
      });
    }

    const cleanName = normalizeName(rawName);
    if (!isValidName(cleanName)) {
      return res.status(400).json({
        success: false,
        message: NAME_ERROR_MSG,
      });
    }

    const cleanPhone = normalizePhone(phone);
    if (!isValidIndianPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: PHONE_ERROR_MSG,
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!validator.isEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // Verify slot availability BEFORE auto-creating any patient record
    const { docData, slotsBooked, slotList } = await assertSlotBookable({
      docId: targetDocId,
      slotDate,
      slotTime,
    });

    const existingUser = await User.findOne({
      $or: [{ phone: cleanPhone }, { email: cleanEmail }],
    });

    if (existingUser && existingUser.role !== "Patient") {
      return res.status(409).json({
        success: false,
        message:
          "This email or phone belongs to a hospital staff account. Please log in to book.",
      });
    }

    let isNewUser = false;
    let patientUser = existingUser;
    const tempPassword = "Welcome@123";

    if (!patientUser) {
      isNewUser = true;
      patientUser = await User.create({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password: tempPassword,
        role: "Patient",
      });
    }

    const appointment = await persistScheduledAppointment({
      patientUser,
      docData,
      slotsBooked,
      slotList,
      slotDate,
      slotTime,
      notes,
    });

    if (isNewUser) {
      await recordAuditLog({
        actorId: patientUser._id,
        actorRole: "Guest",
        actorName: patientUser.name,
        action: "PATIENT_REGISTERED",
        entityType: "User",
        entityId: patientUser._id,
        details: { uhid: patientUser.uhid, source: "Guest Booking" },
      });
    }

    await recordAuditLog({
      actorId: patientUser._id,
      actorRole: "Guest",
      actorName: patientUser.name,
      action: "GUEST_BOOKED",
      entityType: "Appointment",
      entityId: appointment._id,
      details: {
        uhid: patientUser.uhid,
        doctorName: docData.name,
        cabinCode: appointment.cabinCode,
        slotDate,
        slotTime,
        isNewUser,
      },
    });

    if (isNewUser) {
      const token = signUserToken(patientUser);
      return res.status(201).json({
        success: true,
        message:
          "Appointment booked & patient account auto-created with UHID",
        isNewUser: true,
        uhid: patientUser.uhid,
        email: patientUser.email,
        phone: patientUser.phone,
        tempPassword,
        token,
        user: sanitizeUser(patientUser),
        appointment,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Appointment booked and linked to existing patient UHID",
      isNewUser: false,
      uhid: patientUser.uhid,
      email: patientUser.email,
      phone: patientUser.phone,
      appointment,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * POST /api/appointments
 * Creates appointment in 'Scheduled' state (NO premature bill created).
 * Poka-Yoke: blocks past dates (400) and double-booking (409).
 */
export const createAppointment = async (req, res) => {
  try {
    const { docId, slotDate, slotTime, patientId, notes } = req.body || {};

    if (!docId || !slotDate || !slotTime) {
      return res.status(400).json({
        success: false,
        message: "Doctor, slot date, and slot time are required",
      });
    }

    let targetPatientId = req.user.id;
    if (req.user.role === "Patient") {
      if (patientId && String(patientId) !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: Patients can only book appointments for themselves",
        });
      }
    } else {
      targetPatientId = patientId || req.user.id;
    }

    const patientUser = await User.findById(targetPatientId).select("-password");
    if (!patientUser) {
      return res.status(404).json({
        success: false,
        message: "Target patient account not found",
      });
    }

    const { docData, slotsBooked, slotList } = await assertSlotBookable({
      docId,
      slotDate,
      slotTime,
    });

    const newAppointment = await persistScheduledAppointment({
      patientUser,
      docData,
      slotsBooked,
      slotList,
      slotDate,
      slotTime,
      notes,
    });

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "APPOINTMENT_BOOKED",
      entityType: "Appointment",
      entityId: newAppointment._id,
      details: {
        patientUhid: patientUser.uhid,
        doctorName: docData.name,
        slotDate,
        slotTime,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked (Status: Scheduled)",
      appointment: newAppointment,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * PATCH /api/appointments/:id/checkin (Receptionist, Admin)
 * Strict transition: Scheduled -> Checked-In only.
 */
export const checkInAppointment = async (req, res) => {
  try {
    const appt = await appointmentModel.findById(req.params.id);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }
    if (appt.status !== "Scheduled") {
      return res.status(400).json({
        success: false,
        message: `Invalid state transition: Cannot check in an appointment in '${appt.status}' status`,
      });
    }

    // Automatically occupy the Doctor's assigned Cabin (Poka-Yoke conflict guard)
    const cabin = await Facility.findOne({
      category: "Doctor Cabin",
      assignedDoctorId: appt.docId,
    });

    if (cabin) {
      if (cabin.status === "Occupied") {
        return res.status(409).json({
          success: false,
          message: `Poka-Yoke Cabin Conflict: Doctor Cabin ${cabin.unitCode} is currently occupied by another patient`,
        });
      }
      if (cabin.status === "Maintenance") {
        return res.status(409).json({
          success: false,
          message: `Doctor Cabin ${cabin.unitCode} is currently under Maintenance`,
        });
      }

      cabin.status = "Occupied";
      cabin.occupantPatientId = appt.patientId || appt.userId;
      cabin.occupantAppointmentId = appt._id;
      cabin.assignedAt = new Date();
      await cabin.save();
      appt.cabinCode = cabin.unitCode;
    }

    appt.status = "Checked-In";
    appt.checkedIn = true;
    appt.checkedInAt = new Date();
    await appt.save();

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "APPOINTMENT_CHECKED_IN",
      entityType: "Appointment",
      entityId: appt._id,
      details: {
        patientUhid: appt.patientUhid,
        cabinCode: appt.cabinCode,
        checkedInAt: appt.checkedInAt,
      },
    });

    return res.status(200).json({
      success: true,
      message: cabin
        ? `Patient checked in — Cabin ${cabin.unitCode} is now Occupied`
        : "Patient checked in (Status: Checked-In)",
      appointment: appt,
      cabin: cabin || null,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/appointments/:id/reschedule (Receptionist, Admin, Patient for own Scheduled)
 */
export const rescheduleAppointment = async (req, res) => {
  try {
    const { slotDate, slotTime } = req.body || {};
    if (!slotDate || !slotTime) {
      return res.status(400).json({
        success: false,
        message: "New slotDate and slotTime are required",
      });
    }
    if (isPastSlotDate(slotDate)) {
      return res.status(400).json({
        success: false,
        message: "Poka-Yoke Date Error: Cannot reschedule to a past date",
      });
    }

    const appt = await appointmentModel.findById(req.params.id);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }
    if (
      req.user.role === "Patient" &&
      String(appt.patientId || appt.userId) !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot reschedule another patient's appointment",
      });
    }
    if (appt.status !== "Scheduled") {
      return res.status(400).json({
        success: false,
        message: `Only 'Scheduled' appointments can be rescheduled (current: '${appt.status}')`,
      });
    }

    const conflict = await appointmentModel.findOne({
      _id: { $ne: appt._id },
      docId: String(appt.docId),
      slotDate: String(slotDate),
      slotTime: String(slotTime),
      status: { $ne: "Cancelled" },
      cancelled: false,
    });
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: `Poka-Yoke Slot Conflict: Doctor already has an active appointment on ${slotDate.replace(/_/g, "/")} at ${slotTime}`,
      });
    }

    const docData = await doctorModel.findById(appt.docId);
    if (docData) {
      const slotsBooked = { ...(docData.slots_booked || {}) };
      if (slotsBooked[appt.slotDate]) {
        slotsBooked[appt.slotDate] = slotsBooked[appt.slotDate].filter(
          (t) => t !== appt.slotTime
        );
      }
      slotsBooked[slotDate] = [...(slotsBooked[slotDate] || []), slotTime];
      await doctorModel.findByIdAndUpdate(appt.docId, {
        slots_booked: slotsBooked,
      });
    }

    appt.slotDate = String(slotDate);
    appt.slotTime = String(slotTime);
    await appt.save();

    return res.status(200).json({
      success: true,
      message: "Appointment rescheduled successfully",
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/appointments/:id/complete (Doctor only, own Checked-In appointments)
 */
export const completeAppointment = async (req, res) => {
  try {
    const appt = await appointmentModel.findById(req.params.id);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }
    if (String(appt.docId) !== String(req.user.doctorId || "")) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only complete your own appointments",
      });
    }
    if (appt.status !== "Checked-In") {
      return res.status(400).json({
        success: false,
        message: `Invalid state transition: Appointment must be 'Checked-In' before completion (current: '${appt.status}')`,
      });
    }

    appt.isCompleted = true;
    appt.status = "Completed";
    appt.completedAt = new Date();
    await appt.save();

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "CONSULTATION_COMPLETED",
      entityType: "Appointment",
      entityId: appt._id,
      details: { patientUhid: appt.patientUhid, completedAt: appt.completedAt },
    });

    return res.status(200).json({
      success: true,
      message: "Appointment marked as Completed",
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT/PATCH /api/appointments/:id/cancel
 * Allowed only from Scheduled or Checked-In.
 */
export const cancelAppointment = async (req, res) => {
  try {
    const appt = await appointmentModel.findById(req.params.id);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const apptPatientId = String(appt.patientId || appt.userId || "");
    if (req.user.role === "Patient" && apptPatientId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot cancel another patient's appointment",
      });
    }
    if (
      req.user.role === "Doctor" &&
      String(appt.docId) !== String(req.user.doctorId || "")
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot cancel another doctor's appointment",
      });
    }

    if (req.user.role === "Patient") {
      if (appt.status !== "Scheduled") {
        return res.status(400).json({
          success: false,
          message:
            appt.status === "Cancelled"
              ? "Appointment is already cancelled"
              : "Cannot cancel an appointment after check-in or consultation",
        });
      }
    } else if (!["Scheduled", "Checked-In"].includes(appt.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment in '${appt.status}' status`,
      });
    }

    appt.cancelled = true;
    appt.status = "Cancelled";
    await appt.save();

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "APPOINTMENT_CANCELLED",
      entityType: "Appointment",
      entityId: appt._id,
      details: { patientUhid: appt.patientUhid, slotDate: appt.slotDate, slotTime: appt.slotTime },
    });

    const docData = await doctorModel.findById(appt.docId);
    if (docData && docData.slots_booked?.[appt.slotDate]) {
      const slotsBooked = { ...docData.slots_booked };
      slotsBooked[appt.slotDate] = slotsBooked[appt.slotDate].filter(
        (t) => t !== appt.slotTime
      );
      await doctorModel.findByIdAndUpdate(appt.docId, {
        slots_booked: slotsBooked,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled and slot released",
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
