import mongoose from "mongoose";
import bcrypt from "bcrypt";
import {
  NAME_REGEX,
  PHONE_REGEX,
  isValidName,
  isValidIndianPhone,
  normalizePhone,
  NAME_ERROR_MSG,
  PHONE_ERROR_MSG,
} from "../utils/validators.js";

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#e0e7ff"/><circle cx="60" cy="44" r="22" fill="#6366f1"/><path d="M24 104c4-22 20-34 36-34s32 12 36 34" fill="#6366f1"/></svg>`
  );

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, NAME_ERROR_MSG],
      trim: true,
      minlength: [2, NAME_ERROR_MSG],
      maxlength: [60, NAME_ERROR_MSG],
      match: [NAME_REGEX, NAME_ERROR_MSG],
      validate: {
        validator: (v) => isValidName(v),
        message: NAME_ERROR_MSG,
      },
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["Admin", "Doctor", "Receptionist", "Patient"],
      default: "Patient",
      required: true,
    },
    uhid: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    phone: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      match: [PHONE_REGEX, PHONE_ERROR_MSG],
      validate: {
        validator: (v) => {
          if (v === undefined || v === null || v === "") return true;
          return isValidIndianPhone(v);
        },
        message: PHONE_ERROR_MSG,
      },
    },
    image: {
      type: String,
      default: DEFAULT_AVATAR,
    },
    address: {
      type: Object,
      default: { line1: "", line2: "" },
    },
    age: { type: Number, min: 0, max: 130, default: null },
    gender: { type: String, default: "Not Selected" },
    dob: { type: String, default: "Not Selected" },
    bloodGroup: { type: String, default: "" },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "doctor",
      default: null,
    },
    preferences: {
      darkMode: { type: Boolean, default: false },
      theme: {
        type: String,
        enum: [
          "Clinical Blue",
          "Emerald Care",
          "High Contrast",
          "Warm Neutral",
        ],
        default: "Clinical Blue",
      },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { minimize: false }
);

/**
 * Generates the next unique UHID in UHID-2026-XXXX format for Patient users.
 */
async function generateUniqueUhid(UserModel) {
  const year = 2026;
  const prefix = `UHID-${year}-`;
  const latest = await UserModel.findOne({
    uhid: { $regex: `^${prefix}\\d{4}$` },
  })
    .sort({ uhid: -1 })
    .select("uhid")
    .lean();

  let seq = 1;
  if (latest?.uhid) {
    const parsed = parseInt(latest.uhid.replace(prefix, ""), 10);
    if (!Number.isNaN(parsed)) {
      seq = parsed + 1;
    }
  }

  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = `${prefix}${String(seq + attempt).padStart(4, "0")}`;
    const exists = await UserModel.exists({ uhid: candidate });
    if (!exists) return candidate;
  }

  // Fallback with random 4-digit suffix if sequential window was contested
  for (let attempt = 0; attempt < 20; attempt++) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${prefix}${rand}`;
    const exists = await UserModel.exists({ uhid: candidate });
    if (!exists) return candidate;
  }

  throw new Error("Unable to generate unique UHID");
}

userSchema.pre("validate", async function (next) {
  try {
    if (this.name) {
      this.name = String(this.name).trim();
    }
    if (this.phone === "" || this.phone === null || this.phone === undefined) {
      this.phone = undefined;
    } else {
      this.phone = normalizePhone(this.phone);
    }

    if (this.role === "Patient") {
      if (!this.uhid) {
        this.uhid = await generateUniqueUhid(this.constructor);
      }
    } else {
      this.uhid = undefined;
    }
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.pre("save", async function (next) {
  try {
    if (!this.isModified("password")) return next();
    // Skip re-hashing if already a bcrypt hash
    if (/^\$2[aby]\$\d{2}\$/.test(this.password)) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.models.User || mongoose.model("User", userSchema, "users");

export default User;
