import mongoose from "mongoose";

const billItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true },
    amount: { type: Number, required: true },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema({
  billNumber: { type: String, unique: true, sparse: true },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "appointment",
    default: null,
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  patientName: { type: String, required: true },
  patientUhid: { type: String, default: "" },
  doctorName: { type: String, default: "" },
  items: { type: [billItemSchema], default: [] },
  totalAmount: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ["Pending", "Paid", "Cancelled"],
    default: "Pending",
  },
  paymentMethod: {
    type: String,
    enum: ["Cash", "Card", "UPI", "Razorpay", "Insurance"],
    default: "Cash",
  },
  paidAt: { type: Date, default: null },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  createdAt: { type: Date, default: Date.now },
});

billSchema.pre("validate", async function (next) {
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
