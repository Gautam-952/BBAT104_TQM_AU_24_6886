import mongoose from "mongoose";

export const MEDICINE_CATALOG = [
  {
    name: "Paracetamol 500mg",
    dosage: "1 Tablet BID",
    durationDays: 3,
    unitPrice: 50,
    quantity: 1,
  },
  {
    name: "Amoxicillin 500mg",
    dosage: "1 Capsule TID",
    durationDays: 5,
    unitPrice: 120,
    quantity: 1,
  },
  {
    name: "Cetirizine 10mg",
    dosage: "1 Tablet HS",
    durationDays: 5,
    unitPrice: 40,
    quantity: 1,
  },
  {
    name: "Pantoprazole 40mg",
    dosage: "1 Tablet OD (Before Breakfast)",
    durationDays: 7,
    unitPrice: 90,
    quantity: 1,
  },
  {
    name: "Vitamin D3",
    dosage: "1 Capsule Weekly",
    durationDays: 30,
    unitPrice: 150,
    quantity: 1,
  },
];

const medicineItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    dosage: { type: String, default: "" },
    durationDays: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false }
);

const consultationSchema = new mongoose.Schema({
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
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  doctorProfileId: { type: String, default: "" },
  doctorName: { type: String, required: true },
  symptoms: { type: String, default: "" },
  diagnosis: { type: String, required: true, trim: true },
  clinicalNotes: { type: String, default: "" },
  medicines: { type: [medicineItemSchema], default: [] },
  medicineSubtotal: { type: Number, default: 0, min: 0 },
  admissionRecommended: { type: Boolean, default: false },
  recommendedWard: {
    type: String,
    enum: ["General Ward", "Semi-Private", "ICU", null],
    default: null,
  },
  followUpDate: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

consultationSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  this.medicineSubtotal = (this.medicines || []).reduce(
    (sum, item) =>
      sum + Number(item.unitPrice || 0) * Number(item.quantity || 1),
    0
  );
  next();
});

const Consultation =
  mongoose.models.Consultation ||
  mongoose.model("Consultation", consultationSchema);

export default Consultation;
