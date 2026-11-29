import mongoose from "mongoose";

export const AUDIT_ACTIONS = [
  "GUEST_BOOKED",
  "PATIENT_REGISTERED",
  "APPOINTMENT_BOOKED",
  "APPOINTMENT_CHECKED_IN",
  "APPOINTMENT_CANCELLED",
  "CONSULTATION_COMPLETED",
  "BED_ALLOCATED",
  "BED_DISCHARGED",
  "BILL_GENERATED",
  "BILL_MARKED_PAID",
  "DOCTOR_PROVISIONED",
];

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorRole: {
      type: String,
      enum: ["Admin", "Doctor", "Receptionist", "Patient", "Guest", "System"],
      required: true,
    },
    actorName: {
      type: String,
      default: "",
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
    },
    entityId: {
      type: String,
      default: "",
      trim: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  { minimize: false }
);

const rejectMutation = function (next) {
  next(new Error("AuditLog is immutable and cannot be modified or deleted"));
};

auditLogSchema.pre("updateOne", rejectMutation);
auditLogSchema.pre("updateMany", rejectMutation);
auditLogSchema.pre("findOneAndUpdate", rejectMutation);
auditLogSchema.pre("findOneAndDelete", rejectMutation);
auditLogSchema.pre("deleteOne", rejectMutation);
auditLogSchema.pre("deleteMany", rejectMutation);

const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);

/**
 * Append-only audit recorder used across controllers.
 */
export async function recordAuditLog({
  actorId = null,
  actorRole = "System",
  actorName = "",
  action,
  entityType,
  entityId = "",
  details = {},
}) {
  try {
    if (!action || !entityType) return null;
    return await AuditLog.create({
      actorId: actorId || null,
      actorRole,
      actorName,
      action,
      entityType,
      entityId: entityId ? String(entityId) : "",
      details,
      timestamp: new Date(),
    });
  } catch (err) {
    console.warn("AuditLog write failed:", err.message);
    return null;
  }
}

export default AuditLog;
