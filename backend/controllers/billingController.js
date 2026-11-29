import Bill from "../models/Bill.js";
import Consultation from "../models/Consultation.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Facility from "../models/Facility.js";
import { recordAuditLog } from "../models/AuditLog.js";

const ALLOWED_PAYMENT_MODES = ["Cash", "UPI", "Card"];

async function computeItemizedBreakdown(appointment, gstRateInput) {
  const doctor = await doctorModel.findById(appointment.docId).lean();
  const consultationFee = Number(
    doctor?.fees ?? doctor?.fee ?? appointment.docData?.fees ?? appointment.docData?.fee ?? 0
  );

  const consultation = await Consultation.findOne({
    appointmentId: appointment._id,
  })
    .sort({ createdAt: -1 })
    .lean();

  const medicines = (consultation?.medicines || []).map((m) => {
    const unitPrice = Math.max(0, Number(m.unitPrice || 0));
    const quantity = Math.max(1, Number(m.quantity || 1));
    return {
      name: m.name,
      dosage: m.dosage || "",
      durationDays: Number(m.durationDays || 1),
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
    };
  });

  const medicineTotal = medicines.reduce((sum, m) => sum + m.lineTotal, 0);

  // Check if patient has an allocated inpatient Ward Bed for this visit
  let bed = null;
  if (appointment.assignedBedId) {
    bed = await Facility.findById(appointment.assignedBedId).lean();
  }
  if (!bed) {
    bed = await Facility.findOne({
      category: "Ward Bed",
      occupantPatientId: appointment.patientId || appointment.userId,
      status: "Occupied",
    }).lean();
  }

  let bedCode = "";
  let bedWardType = "";
  let bedDays = 0;
  let bedDailyRate = 0;
  let bedCharges = 0;

  if (bed && Number(bed.dailyRate || 0) > 0) {
    const assignedAt = bed.assignedAt ? new Date(bed.assignedAt) : new Date();
    bedDays = Math.max(1, Math.ceil((Date.now() - assignedAt.getTime()) / 86400000));
    bedDailyRate = Number(bed.dailyRate);
    bedCharges = bedDays * bedDailyRate;
    bedCode = bed.unitCode;
    bedWardType = bed.wardType;
  }

  const subtotal = consultationFee + medicineTotal + bedCharges;

  let gstRate = 0.05;
  if (gstRateInput !== undefined && gstRateInput !== null && gstRateInput !== "") {
    const parsed = Number(gstRateInput);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 0.28) {
      const err = new Error("GST rate must be between 0 and 0.28");
      err.statusCode = 400;
      throw err;
    }
    gstRate = parsed;
  }

  const gstAmount = Math.round(subtotal * gstRate);
  const grandTotal = subtotal + gstAmount;

  return {
    doctor,
    consultation,
    consultationFee,
    medicines,
    medicineTotal,
    bedCode,
    bedWardType,
    bedDays,
    bedDailyRate,
    bedCharges,
    subtotal,
    gstRate,
    gstAmount,
    grandTotal,
  };
}

/**
 * GET /api/billing/preview/:appointmentId (Receptionist, Admin)
 * Computes live itemized bill preview without persisting.
 */
export const previewBillForAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { gstRate } = req.query;

    const appointment = await appointmentModel.findById(appointmentId).lean();
    if (!appointment) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    if (appointment.status !== "Completed") {
      return res.status(400).json({
        success: false,
        message: `Cannot preview bill: Appointment must be 'Completed' (current: '${appointment.status}')`,
      });
    }

    const breakdown = await computeItemizedBreakdown(appointment, gstRate);
    return res.status(200).json({
      success: true,
      preview: {
        appointmentId: appointment._id,
        patientId: appointment.patientId || appointment.userId,
        patientName: appointment.userData?.name || "Patient",
        patientUhid: appointment.patientUhid || appointment.userData?.uhid || "",
        doctorName: breakdown.doctor?.name || appointment.docData?.name || "",
        consultationId: breakdown.consultation?._id || null,
        diagnosis: breakdown.consultation?.diagnosis || "",
        consultationFee: breakdown.consultationFee,
        medicines: breakdown.medicines,
        medicineTotal: breakdown.medicineTotal,
        bedCode: breakdown.bedCode,
        bedWardType: breakdown.bedWardType,
        bedDays: breakdown.bedDays,
        bedDailyRate: breakdown.bedDailyRate,
        bedCharges: breakdown.bedCharges,
        subtotal: breakdown.subtotal,
        gstRate: breakdown.gstRate,
        gstAmount: breakdown.gstAmount,
        grandTotal: breakdown.grandTotal,
      },
    });
  } catch (error) {
    return res
      .status(error.statusCode || 500)
      .json({ success: false, message: error.message });
  }
};

/**
 * POST /api/billing/generate/:appointmentId (Receptionist, Admin)
 * Auto-calculates Doctor.fees + Consultation.medicines + GST.
 * Transitions Appointment status: Completed -> Billed.
 */
export const generateBillForAppointment = async (req, res) => {
  try {
    const appointmentId = req.params.appointmentId || req.body?.appointmentId;
    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message: "appointmentId is required to generate an itemized bill",
      });
    }

    const appointment = await appointmentModel.findById(appointmentId);
    if (!appointment) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    if (appointment.status !== "Completed") {
      return res.status(400).json({
        success: false,
        message: `Invalid state transition: Appointment must be 'Completed' before billing (current: '${appointment.status}')`,
      });
    }

    const existingBill = await Bill.findOne({ appointmentId: appointment._id });
    if (existingBill) {
      return res.status(409).json({
        success: false,
        message: `Bill ${existingBill.billNumber} already generated for this appointment`,
      });
    }

    const breakdown = await computeItemizedBreakdown(
      appointment,
      req.body?.gstRate
    );

    const bill = await Bill.create({
      appointmentId: appointment._id,
      consultationId: breakdown.consultation?._id || null,
      patientId: appointment.patientId || appointment.userId,
      patientName: appointment.userData?.name || "Patient",
      patientUhid: appointment.patientUhid || appointment.userData?.uhid || "",
      doctorId: String(appointment.docId),
      doctorName: breakdown.doctor?.name || appointment.docData?.name || "",
      consultationFee: breakdown.consultationFee,
      medicines: breakdown.medicines,
      medicineTotal: breakdown.medicineTotal,
      bedCode: breakdown.bedCode,
      bedWardType: breakdown.bedWardType,
      bedDays: breakdown.bedDays,
      bedDailyRate: breakdown.bedDailyRate,
      bedCharges: breakdown.bedCharges,
      subtotal: breakdown.subtotal,
      gstRate: breakdown.gstRate,
      gstAmount: breakdown.gstAmount,
      grandTotal: breakdown.grandTotal,
      totalAmount: breakdown.grandTotal,
      status: "Pending",
      generatedAt: new Date(),
      createdBy: req.user._id,
    });

    appointment.status = "Billed";
    appointment.billedAt = bill.generatedAt;
    appointment.amount = breakdown.grandTotal;
    await appointment.save();

    await recordAuditLog({
      actorId: req.user._id,
      actorRole: req.user.role,
      actorName: req.user.name,
      action: "BILL_GENERATED",
      entityType: "Bill",
      entityId: bill._id,
      details: {
        billNumber: bill.billNumber,
        appointmentId: String(appointment._id),
        patientUhid: bill.patientUhid,
        grandTotal: bill.grandTotal,
      },
    });

    return res.status(201).json({
      success: true,
      message: `Itemized invoice ${bill.billNumber} generated (Total: ₹${bill.grandTotal})`,
      bill,
      appointment,
    });
  } catch (error) {
    return res
      .status(error.statusCode || 500)
      .json({ success: false, message: error.message });
  }
};

/**
 * GET /api/billing/my (Patient only)
 */
export const listMyBills = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = { patientId: req.user._id };
    if (status && status !== "All") {
      filter.status = status;
    }

    let bills = await Bill.find(filter).sort({ createdAt: -1 }).lean();
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      bills = bills.filter(
        (b) =>
          (b.billNumber || "").toLowerCase().includes(q) ||
          (b.doctorName || "").toLowerCase().includes(q)
      );
    }

    const summary = {
      totalCount: bills.length,
      paidAmount: bills
        .filter((b) => b.status === "Paid")
        .reduce((sum, b) => sum + (b.grandTotal ?? b.totalAmount ?? 0), 0),
      pendingAmount: bills
        .filter((b) => b.status === "Pending")
        .reduce((sum, b) => sum + (b.grandTotal ?? b.totalAmount ?? 0), 0),
    };

    return res.status(200).json({ success: true, bills, summary });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/billing
 */
export const listBills = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (req.user.role === "Patient") {
      filter.patientId = req.user._id;
    }

    if (status && status !== "All") {
      filter.status = status;
    }

    let bills = await Bill.find(filter).sort({ createdAt: -1 }).lean();

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      bills = bills.filter(
        (b) =>
          (b.billNumber || "").toLowerCase().includes(q) ||
          (b.patientName || "").toLowerCase().includes(q) ||
          (b.patientUhid || "").toLowerCase().includes(q) ||
          (b.doctorName || "").toLowerCase().includes(q)
      );
    }

    const summary = {
      totalCount: bills.length,
      paidAmount: bills
        .filter((b) => b.status === "Paid")
        .reduce((sum, b) => sum + (b.grandTotal ?? b.totalAmount ?? 0), 0),
      pendingAmount: bills
        .filter((b) => b.status === "Pending")
        .reduce((sum, b) => sum + (b.grandTotal ?? b.totalAmount ?? 0), 0),
    };

    return res.status(200).json({ success: true, bills, summary });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/billing/:id
 */
export const getBillById = async (req, res) => {
  try {
    const bill = await Bill.findById(req.params.id).lean();
    if (!bill) {
      return res
        .status(404)
        .json({ success: false, message: "Bill not found" });
    }
    if (
      req.user.role === "Patient" &&
      String(bill.patientId) !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot view another patient's bill",
      });
    }
    return res.status(200).json({ success: true, bill });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/billing (Receptionist, Admin)
 * Delegates to automated appointment-based calculation (no manual fee override).
 */
export const createBill = (req, res) => generateBillForAppointment(req, res);

/**
 * PUT/PATCH /api/billing/:id/pay (Receptionist, Admin only)
 */
export const payBill = async (req, res) => {
  try {
    if (!["Receptionist", "Admin"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Only Receptionist or Admin can process payments",
      });
    }

    const mode = req.body?.paymentMode || req.body?.paymentMethod || "UPI";
    if (!ALLOWED_PAYMENT_MODES.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid paymentMode. Allowed: Cash, UPI, Card",
      });
    }

    const bill = await Bill.findById(req.params.id);
    if (!bill) {
      return res
        .status(404)
        .json({ success: false, message: "Bill not found" });
    }
    if (bill.status === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot pay a cancelled bill",
      });
    }
    if (bill.status === "Paid") {
      return res.status(400).json({
        success: false,
        message: "Bill is already marked as Paid",
      });
    }

    bill.status = "Paid";
    bill.paymentMode = mode;
    bill.paidAt = new Date();
    await bill.save();

    if (bill.appointmentId) {
      const appt = await appointmentModel.findById(bill.appointmentId);
      if (appt) {
        appt.payment = true;
        if (appt.assignedBedId || appt.admissionStatus === "Admitted") {
          appt.admissionStatus = "Discharged";
        }
        await appt.save();
      }
    }

    // Automatically discharge / free any Ward Bed occupied by this patient
    const bedDischargeRes = await Facility.updateMany(
      {
        category: "Ward Bed",
        $or: [
          ...(bill.bedCode ? [{ unitCode: bill.bedCode }] : []),
          { occupantPatientId: bill.patientId },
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
      action: "BILL_MARKED_PAID",
      entityType: "Bill",
      entityId: bill._id,
      details: {
        billNumber: bill.billNumber,
        paymentMode: mode,
        grandTotal: bill.grandTotal,
        paidAt: bill.paidAt,
      },
    });

    if (bedDischargeRes?.modifiedCount > 0 || bill.bedCode) {
      await recordAuditLog({
        actorId: req.user._id,
        actorRole: req.user.role,
        actorName: req.user.name,
        action: "BED_DISCHARGED",
        entityType: "Facility",
        entityId: bill.bedCode || String(bill.patientId),
        details: {
          bedCode: bill.bedCode || "Inpatient Bed",
          trigger: "Bill Payment",
          billNumber: bill.billNumber,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: `Payment recorded for ${bill.billNumber} via ${mode}`,
      bill,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
