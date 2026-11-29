import mongoose from "mongoose";

export const FACILITY_CATEGORIES = ["Doctor Cabin", "Ward Bed", "Admin Cabin"];
export const WARD_TYPES = [
  "OPD",
  "General Ward",
  "Semi-Private",
  "ICU",
  "Administration",
];
export const FACILITY_STATUSES = ["Available", "Occupied", "Maintenance"];

const facilitySchema = new mongoose.Schema({
  unitCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
  },
  label: { type: String, default: "", trim: true },
  category: {
    type: String,
    enum: FACILITY_CATEGORIES,
    required: true,
  },
  wardType: {
    type: String,
    enum: WARD_TYPES,
    required: true,
  },
  dailyRate: { type: Number, default: 0, min: 0 },
  status: {
    type: String,
    enum: FACILITY_STATUSES,
    default: "Available",
  },
  assignedDoctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "doctor",
    default: null,
  },
  occupantPatientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  occupantAppointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "appointment",
    default: null,
  },
  assignedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

const Facility =
  mongoose.models.Facility || mongoose.model("Facility", facilitySchema);

export default Facility;
