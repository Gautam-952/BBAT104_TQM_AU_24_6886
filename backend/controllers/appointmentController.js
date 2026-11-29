import appointmentModel from "../model/appointmentModel.js";
import doctorModel from "../model/doctorModel.js";
import User from "../models/User.js";
import Bill from "../models/Bill.js";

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
 * GET /api/appointments/my (Patient only)
 * Returns ONLY appointments belonging to req.user.id.
 */
export const listMyAppointments = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {
      $or: [{ patientId: req.user._id }, { userId: req.user.id }],
    };

    if (status && status !== "All") {
      if (status === "Cancelled") filter.cancelled = true;
      else if (status === "Completed") filter.isCompleted = true;
      else if (status === "Upcoming") {
        filter.cancelled = false;
        filter.isCompleted = false;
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
    const { status, docId, slotDate, search } = req.query;
    const filter = {};

    if (req.user.role === "Patient") {
      filter.$or = [
        { patientId: req.user._id },
        { userId: req.user.id },
      ];
    } else if (req.user.role === "Doctor") {
      filter.docId = String(req.user.doctorId || "");
    } else if (docId) {
      filter.docId = docId;
    }

    if (slotDate) {
      filter.slotDate = slotDate;
    }

    if (status && status !== "All") {
      if (status === "Cancelled") filter.cancelled = true;
      else if (status === "Completed") filter.isCompleted = true;
      else if (status === "Checked-In") {
        filter.checkedIn = true;
        filter.cancelled = false;
        filter.isCompleted = false;
      } else if (status === "Scheduled") {
        filter.cancelled = false;
        filter.isCompleted = false;
        filter.checkedIn = { $ne: true };
      }
    }

    let appointments = await appointmentModel
      .find(filter)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      appointments = appointments.filter((item) => {
        const pName = (item.userData?.name || "").toLowerCase();
        const pUhid = (item.patientUhid || item.userData?.uhid || "").toLowerCase();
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
 * Enforces Patient isolation (req.user.id === appointment.patientId).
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

/**
 * POST /api/appointments
 * Poka-Yoke double-booking prevention: rejects if selected doctor already has
 * an active appointment on the same slotDate and slotTime.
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

    if (isPastSlotDate(slotDate)) {
      return res.status(400).json({
        success: false,
        message:
          "Poka-Yoke Date Error: Cannot book an appointment for a past date",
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

    const docData = await doctorModel.findById(docId).select("-password");
    if (!docData) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    if (!docData.available) {
      return res.status(400).json({
        success: false,
        message: "Doctor is currently unavailable for appointments",
      });
    }

    // Poka-Yoke double-booking check (active appointment OR slots_booked)
    const activeConflict = await appointmentModel.findOne({
      docId: String(docId),
      slotDate: String(slotDate),
      slotTime: String(slotTime),
      cancelled: false,
    });

    const slotsBooked = { ...(docData.slots_booked || {}) };
    const slotList = slotsBooked[slotDate] || [];

    if (activeConflict || slotList.includes(slotTime)) {
      return res.status(409).json({
        success: false,
        message: `Poka-Yoke Slot Conflict: ${docData.name} already has an active appointment on ${slotDate.replace(/_/g, "/")} at ${slotTime}`,
      });
    }

    slotsBooked[slotDate] = [...slotList, slotTime];

    const cleanDoc = docData.toObject();
    delete cleanDoc.slots_booked;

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
      amount: docData.fee,
      date: Date.now(),
      status: "Scheduled",
      notes: notes || "",
    });

    await doctorModel.findByIdAndUpdate(docId, { slots_booked: slotsBooked });

    // Generate pending bill automatically for the booked appointment
    await Bill.create({
      appointmentId: newAppointment._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid || "",
      doctorName: docData.name,
      items: [{ description: `Consultation - ${docData.name}`, amount: docData.fee }],
      totalAmount: docData.fee,
      status: "Pending",
      paymentMethod: "Cash",
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointment: newAppointment,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/appointments/:id/check-in (Receptionist, Admin)
 */
export const checkInAppointment = async (req, res) => {
  try {
    const appt = await appointmentModel.findById(req.params.id);
    if (!appt) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }
    if (appt.cancelled) {
      return res.status(400).json({
        success: false,
        message: "Cannot check in a cancelled appointment",
      });
    }

    appt.checkedIn = true;
    appt.checkedInAt = new Date();
    if (!appt.isCompleted) appt.status = "Checked-In";
    await appt.save();

    return res.status(200).json({
      success: true,
      message: "Patient checked in successfully",
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/appointments/:id/complete (Doctor only, own appointments)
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
    appt.isCompleted = true;
    appt.status = "Completed";
    await appt.save();

    return res.status(200).json({
      success: true,
      message: "Appointment marked as completed",
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/appointments/:id/cancel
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
    if (appt.cancelled) {
      return res.status(400).json({
        success: false,
        message: "Appointment is already cancelled",
      });
    }
    if (appt.isCompleted) {
      return res.status(400).json({
        success: false,
        message: "Completed appointments cannot be cancelled",
      });
    }

    appt.cancelled = true;
    appt.status = "Cancelled";
    await appt.save();

    // Release doctor slot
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

    await Bill.updateMany(
      { appointmentId: appt._id, status: "Pending" },
      { status: "Cancelled" }
    );

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled and slot released",
      appointment: appt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
