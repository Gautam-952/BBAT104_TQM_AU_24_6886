import mongoose from "mongoose";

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
      enum: ["Scheduled", "Checked-In", "Completed", "Cancelled"],
      default: "Scheduled",
    },
    checkedIn: { type: Boolean, default: false },
    checkedInAt: { type: Date, default: null },
    cancelled: { type: Boolean, default: false },
    payment: { type: Boolean, default: false },
    isCompleted: { type: Boolean, default: false },
    notes: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { minimize: false }
);

appointmentSchema.pre("validate", function (next) {
  if (!this.userId && this.patientId) {
    this.userId = String(this.patientId);
  }
  if (!this.patientId && this.userId && mongoose.Types.ObjectId.isValid(this.userId)) {
    this.patientId = new mongoose.Types.ObjectId(this.userId);
  }
  if (this.cancelled) {
    this.status = "Cancelled";
  } else if (this.isCompleted) {
    this.status = "Completed";
  } else if (this.checkedIn && this.status === "Scheduled") {
    this.status = "Checked-In";
  }
  next();
});

const appointmentModel =
  mongoose.models.appointment ||
  mongoose.model("appointment", appointmentSchema);

export default appointmentModel;
