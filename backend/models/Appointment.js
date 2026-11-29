import mongoose from "mongoose";

export const APPOINTMENT_STATUSES = [
  "Scheduled",
  "Checked-In",
  "Completed",
  "Billed",
  "Cancelled",
];

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    userId: { type: String, required: true },
    docId: { type: String, required: true },
    slotDate: { type: String, required: true },
    slotTime: { type: String, required: true },
    userData: { type: Object, required: true },
    docData: { type: Object, required: true },
    patientUhid: { type: String, default: "" },
    amount: { type: Number, required: true },
    date: { type: Number, required: true },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: "Scheduled",
    },
    checkedIn: { type: Boolean, default: false },
    bookedAt: { type: Date, default: Date.now },
    checkedInAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    billedAt: { type: Date, default: null },
    cancelled: { type: Boolean, default: false },
    payment: { type: Boolean, default: false },
    isCompleted: { type: Boolean, default: false },
    notes: { type: String, default: "" },
    cabinCode: { type: String, default: "" },
    admissionStatus: {
      type: String,
      enum: ["None", "Pending Bed Allocation", "Admitted", "Discharged"],
      default: "None",
    },
    assignedBedId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Facility",
      default: null,
    },
    assignedBedCode: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { minimize: false }
);

appointmentSchema.pre("validate", function (next) {
  if (!this.userId && this.patientId) {
    this.userId = String(this.patientId);
  }
  if (
    !this.patientId &&
    this.userId &&
    mongoose.Types.ObjectId.isValid(this.userId)
  ) {
    this.patientId = new mongoose.Types.ObjectId(this.userId);
  }

  if (this.status === "Cancelled" || this.cancelled) {
    this.status = "Cancelled";
    this.cancelled = true;
  } else if (this.status === "Billed") {
    this.isCompleted = true;
    this.checkedIn = true;
  } else if (this.status === "Completed" || this.isCompleted) {
    this.status = "Completed";
    this.isCompleted = true;
    this.checkedIn = true;
  } else if (this.status === "Checked-In" || this.checkedIn) {
    this.status = "Checked-In";
    this.checkedIn = true;
  } else {
    this.status = "Scheduled";
  }

  if (!this.bookedAt) {
    this.bookedAt = this.createdAt || new Date();
  }

  next();
});

const Appointment =
  mongoose.models.appointment ||
  mongoose.model("appointment", appointmentSchema);

export default Appointment;
