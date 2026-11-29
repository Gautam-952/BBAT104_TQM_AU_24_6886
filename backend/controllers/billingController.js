import Bill from "../models/Bill.js";
import User from "../models/User.js";
import appointmentModel from "../model/appointmentModel.js";

/**
 * GET /api/billing/my (Patient only)
 * Strictly returns bills belonging to req.user.id.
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
        .reduce((sum, b) => sum + (b.totalAmount || 0), 0),
      pendingAmount: bills
        .filter((b) => b.status === "Pending")
        .reduce((sum, b) => sum + (b.totalAmount || 0), 0),
    };

    return res.status(200).json({ success: true, bills, summary });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/billing
 * Admin: billing overview; Receptionist: billing operations; Patient: own bills only.
 * Doctor: explicitly blocked (403) at route level.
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
        .reduce((sum, b) => sum + (b.totalAmount || 0), 0),
      pendingAmount: bills
        .filter((b) => b.status === "Pending")
        .reduce((sum, b) => sum + (b.totalAmount || 0), 0),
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
 */
export const createBill = async (req, res) => {
  try {
    const { patientId, appointmentId, items, totalAmount, doctorName, paymentMethod } =
      req.body || {};

    if (!patientId || totalAmount === undefined) {
      return res.status(400).json({
        success: false,
        message: "Patient ID and total amount are required",
      });
    }

    const patient = await User.findById(patientId).select("-password");
    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    }

    const bill = await Bill.create({
      appointmentId: appointmentId || null,
      patientId: patient._id,
      patientName: patient.name,
      patientUhid: patient.uhid || "",
      doctorName: doctorName || "",
      items:
        Array.isArray(items) && items.length > 0
          ? items
          : [{ description: "Hospital Services", amount: Number(totalAmount) }],
      totalAmount: Number(totalAmount),
      status: "Pending",
      paymentMethod: paymentMethod || "Cash",
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: `Invoice ${bill.billNumber} generated`,
      bill,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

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

    bill.status = "Paid";
    bill.paymentMethod = req.body?.paymentMethod || bill.paymentMethod || "UPI";
    bill.paidAt = new Date();
    await bill.save();

    if (bill.appointmentId) {
      await appointmentModel.findByIdAndUpdate(bill.appointmentId, {
        payment: true,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Payment recorded for ${bill.billNumber}`,
      bill,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
