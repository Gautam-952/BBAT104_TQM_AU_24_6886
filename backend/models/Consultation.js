import mongoose from "mongoose";

const prescriptionItemSchema = new mongoose.Schema(
  {
    medicine: { type: String, required: true, trim: true },
    dosage: { type: String, default: "" },
    frequency: { type: String, default: "" },
    duration: { type: String, default: "" },
    instructions: { type: String, default: "" },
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
  prescriptions: { type: [prescriptionItemSchema], default: [] },
  followUpDate: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

consultationSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});

const Consultation =
  mongoose.models.Consultation ||
  mongoose.model("Consultation", consultationSchema);

export default Consultation;
