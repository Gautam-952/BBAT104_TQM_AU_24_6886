import mongoose from "mongoose";

const billedMedicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    dosage: { type: String, default: "" },
    durationDays: { type: Number, default: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema({
  billNumber: { type: String, unique: true, sparse: true },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "appointment",
    unique: true,
    sparse: true,
    default: null,
  },
  consultationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Consultation",
    default: null,
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  patientName: { type: String, required: true },
  patientUhid: { type: String, default: "" },
  doctorId: { type: String, default: "" },
  doctorName: { type: String, default: "" },
  consultationFee: { type: Number, required: true, min: 0 },
  medicines: { type: [billedMedicineSchema], default: [] },
  medicineTotal: { type: Number, required: true, min: 0, default: 0 },
  bedCode: { type: String, default: "" },
  bedWardType: { type: String, default: "" },
  bedDays: { type: Number, default: 0, min: 0 },
  bedDailyRate: { type: Number, default: 0, min: 0 },
  bedCharges: { type: Number, default: 0, min: 0 },
  subtotal: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, required: true, default: 0.05, min: 0 },
  gstAmount: { type: Number, required: true, min: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ["Pending", "Paid", "Cancelled"],
    default: "Pending",
  },
  paymentMode: {
    type: String,
    enum: ["Cash", "Card", "UPI", null],
    default: null,
  },
  generatedAt: { type: Date, default: Date.now },
  paidAt: { type: Date, default: null },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  createdAt: { type: Date, default: Date.now },
});

billSchema.pre("validate", async function (next) {
  if (this.grandTotal == null && this.totalAmount != null) {
    this.grandTotal = this.totalAmount;
  }
  if (this.totalAmount == null && this.grandTotal != null) {
    this.totalAmount = this.grandTotal;
  }

  if (!this.generatedAt) {
    this.generatedAt = this.createdAt || new Date();
  }

  if (!this.billNumber) {
    const prefix = "BILL-2026-";
    const latest = await this.constructor
      .findOne({ billNumber: { $regex: `^${prefix}\\d{4}$` } })
      .sort({ billNumber: -1 })
      .select("billNumber")
      .lean();
    let seq = 1;
    if (latest?.billNumber) {
      const n = parseInt(latest.billNumber.replace(prefix, ""), 10);
      if (!Number.isNaN(n)) seq = n + 1;
    }
    this.billNumber = `${prefix}${String(seq).padStart(4, "0")}`;
  }
  next();
});

const Bill = mongoose.models.Bill || mongoose.model("Bill", billSchema);

export default Bill;
