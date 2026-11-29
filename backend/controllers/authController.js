import validator from "validator";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import { signUserToken } from "../middleware/auth.js";
import {
  isValidName,
  isValidIndianPhone,
  normalizeName,
  normalizePhone,
  NAME_ERROR_MSG,
  PHONE_ERROR_MSG,
} from "../utils/validators.js";

export const sanitizeUser = (userDoc) => {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === "function" ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  obj.id = String(obj._id);
  return obj;
};

/**
 * POST /api/auth/register
 * Public registration defaults strictly to Patient role.
 * Generates UHID-2026-XXXX, checks duplicate email & phone (Poka-Yoke), returns signed JWT { id, role, name, uhid }.
 */
export const register = async (req, res) => {
  try {
    const { name, email, password, phone, gender, dob, bloodGroup, address } =
      req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    const cleanName = normalizeName(name);
    if (!isValidName(cleanName)) {
      return res.status(400).json({
        success: false,
        message: NAME_ERROR_MSG,
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!validator.isEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long",
      });
    }

    const cleanPhone = phone ? normalizePhone(phone) : "";
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: PHONE_ERROR_MSG,
      });
    }

    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "Duplicate email: An account with this email already exists",
      });
    }

    if (cleanPhone) {
      const existingPhone = await User.findOne({ phone: cleanPhone });
      if (existingPhone) {
        return res.status(409).json({
          success: false,
          message:
            "Poka-Yoke Duplicate Alert: A user with this phone number already exists",
        });
      }
    }

    // Public registration is strictly locked to Patient role
    const newUser = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: String(password),
      role: "Patient",
      phone: cleanPhone || undefined,
      gender: gender || "Not Selected",
      dob: dob || "Not Selected",
      bloodGroup: bloodGroup || "",
      address: address || { line1: "", line2: "" },
    });

    const token = signUserToken(newUser);
    return res.status(201).json({
      success: true,
      message: `Patient registered successfully (${newUser.uhid})`,
      token,
      user: sanitizeUser(newUser),
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMsg = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({
        success: false,
        message: firstMsg || error.message,
      });
    }
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || "field";
      return res.status(409).json({
        success: false,
        message: `Duplicate ${field}: already registered`,
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/auth/login
 * Validates credentials and returns JWT + user profile.
 */
export const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (user.role === "Doctor" && !user.doctorId) {
      const docProfile = await doctorModel
        .findOne({ email: user.email })
        .select("_id");
      if (docProfile) {
        user.doctorId = docProfile._id;
        await user.save();
      }
    }

    const token = signUserToken(user);
    return res.status(200).json({
      success: true,
      message: `Welcome back, ${user.name}`,
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/auth/me
 * Returns authenticated user profile.
 */
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    const sanitized = sanitizeUser(user);
    if (!sanitized.doctorId && req.user.doctorId) {
      sanitized.doctorId = req.user.doctorId;
    }
    return res.status(200).json({
      success: true,
      user: sanitized,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/auth/preferences
 * Saves Q03 Dark Mode and Custom Theme preferences for the current user.
 */
export const updatePreferences = async (req, res) => {
  try {
    const { darkMode, theme, customColor } = req.body || {};
    const update = {};
    if (typeof darkMode === "boolean") {
      update["preferences.darkMode"] = darkMode;
    }
    if (typeof theme === "string" && theme.trim()) {
      update["preferences.theme"] = theme.trim();
    }
    if (typeof customColor === "string" && customColor.trim()) {
      if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(customColor.trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid hex color code. Use #RGB or #RRGGBB format.",
        });
      }
      update["preferences.customColor"] = customColor.trim();
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: update },
      { new: true }
    ).select("-password");

    return res.status(200).json({
      success: true,
      preferences: user.preferences,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
