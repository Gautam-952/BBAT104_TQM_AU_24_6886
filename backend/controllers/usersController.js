import validator from "validator";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import { sanitizeUser } from "./authController.js";
import {
  isValidName,
  isValidIndianPhone,
  normalizeName,
  normalizePhone,
  NAME_ERROR_MSG,
  PHONE_ERROR_MSG,
} from "../utils/validators.js";

/**
 * GET /api/users (Admin only)
 */
export const listUsers = async (req, res) => {
  try {
    const { role, search } = req.query;
    const filter = {};
    if (role && role !== "All") {
      filter.role = role;
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), "i");
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { uhid: rx }];
    }

    const users = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 });
    return res.status(200).json({ success: true, users });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/users (Admin only)
 * Admin can create Admin, Doctor, Receptionist, or Patient accounts.
 */
export const createUserByAdmin = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      phone,
      speciality,
      degree,
      experience,
      fee,
      about,
      address,
      gender,
      dob,
      bloodGroup,
    } = req.body || {};

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password, and role are required",
      });
    }

    const cleanName = normalizeName(name);
    if (!isValidName(cleanName)) {
      return res.status(400).json({
        success: false,
        message: NAME_ERROR_MSG,
      });
    }

    if (!["Admin", "Doctor", "Receptionist", "Patient"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role specified",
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
        message: "Password must be at least 6 characters",
      });
    }

    const cleanPhone = phone ? normalizePhone(phone) : "";
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: PHONE_ERROR_MSG,
      });
    }

    if (await User.findOne({ email: cleanEmail })) {
      return res.status(409).json({
        success: false,
        message: "Duplicate email: user already exists",
      });
    }

    if (cleanPhone && (await User.findOne({ phone: cleanPhone }))) {
      return res.status(409).json({
        success: false,
        message: "Poka-Yoke Duplicate Alert: phone number already registered",
      });
    }

    let linkedDoctorId = null;
    if (role === "Doctor") {
      let doc = await doctorModel.findOne({ email: cleanEmail });
      if (!doc) {
        doc = await doctorModel.create({
          name: cleanName,
          email: cleanEmail,
          password: "linked-user-account",
          image:
            "data:image/svg+xml;utf8," +
            encodeURIComponent(
              `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="#dbeafe"/><text x="80" y="90" text-anchor="middle" font-family="Arial" font-size="36" fill="#1d4ed8">DR</text></svg>`
            ),
          speciality: speciality || "General physician",
          degree: degree || "MBBS",
          experience: experience || "5 Years",
          about: about || "Experienced medical specialist.",
          available: true,
          fee: Number(fee) || 500,
          address: address || { line1: "OPD Block", line2: "Main Campus" },
          date: Date.now(),
          slots_booked: {},
        });
      }
      linkedDoctorId = doc._id;
    }

    const created = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: String(password),
      role,
      phone: cleanPhone || undefined,
      gender: gender || "Not Selected",
      dob: dob || "Not Selected",
      bloodGroup: bloodGroup || "",
      address: address || { line1: "", line2: "" },
      doctorId: linkedDoctorId,
    });

    return res.status(201).json({
      success: true,
      message: `${role} account created successfully`,
      user: sanitizeUser(created),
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
      return res.status(409).json({
        success: false,
        message: "Duplicate email or phone detected",
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/users/:id (Admin only)
 */
export const updateUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, role, phone, gender, dob, bloodGroup } = req.body || {};

    const user = await User.findById(id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (phone !== undefined && String(phone).trim() !== "") {
      const cleanPhone = normalizePhone(phone);
      if (!isValidIndianPhone(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: PHONE_ERROR_MSG,
        });
      }
      if (cleanPhone !== user.phone) {
        const dup = await User.findOne({
          phone: cleanPhone,
          _id: { $ne: id },
        });
        if (dup) {
          return res.status(409).json({
            success: false,
            message: "Poka-Yoke Duplicate Alert: phone number already in use",
          });
        }
        user.phone = cleanPhone;
      }
    }

    if (name !== undefined) {
      const cleanName = normalizeName(name);
      if (!isValidName(cleanName)) {
        return res.status(400).json({
          success: false,
          message: NAME_ERROR_MSG,
        });
      }
      user.name = cleanName;
    }
    if (role && ["Admin", "Doctor", "Receptionist", "Patient"].includes(role)) {
      user.role = role;
    }
    if (gender) user.gender = gender;
    if (dob) user.dob = dob;
    if (bloodGroup !== undefined) user.bloodGroup = bloodGroup;

    await user.save();
    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/users/:id (Admin only)
 */
export const deleteUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.id === id) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete your own active Admin account",
      });
    }
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    return res
      .status(200)
      .json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/patients (Admin, Receptionist, Doctor)
 * Doctor sees patients assigned to their appointments; Admin/Receptionist see all patients.
 */
export const listPatients = async (req, res) => {
  try {
    const { search, bloodGroup } = req.query;
    const filter = { role: "Patient" };

    if (req.user.role === "Doctor") {
      const appts = await appointmentModel
        .find({ docId: String(req.user.doctorId || "") })
        .select("patientId userId")
        .lean();
      const patientIds = [
        ...new Set(
          appts
            .map((a) => String(a.patientId || a.userId || ""))
            .filter(Boolean)
        ),
      ];
      filter._id = { $in: patientIds };
    }

    if (bloodGroup && bloodGroup !== "All") {
      filter.bloodGroup = bloodGroup;
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), "i");
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { uhid: rx }];
    }

    const patients = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 });
    return res.status(200).json({ success: true, patients });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/patients/:id
 * Patient can only read own profile; Admin/Receptionist/Doctor allowed.
 */
export const getPatientById = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.role === "Patient" && req.user.id !== id) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Patients cannot access another patient's record",
      });
    }

    const patient = await User.findOne({ _id: id, role: "Patient" }).select(
      "-password"
    );
    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    }
    return res.status(200).json({ success: true, patient });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/patients (Admin, Receptionist)
 * Front-desk patient registration with Auto-UHID and Poka-Yoke duplicate phone/email check.
 */
export const registerPatientByStaff = async (req, res) => {
  try {
    const { name, email, password, phone, gender, dob, bloodGroup, address } =
      req.body || {};

    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and phone are required for patient registration",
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
    const cleanPhone = normalizePhone(phone);

    if (!validator.isEmail(cleanEmail)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid email format" });
    }

    if (!isValidIndianPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: PHONE_ERROR_MSG,
      });
    }

    const dupEmail = await User.findOne({ email: cleanEmail });
    if (dupEmail) {
      return res.status(409).json({
        success: false,
        message: "Poka-Yoke Duplicate Alert: Email already registered",
      });
    }

    const dupPhone = await User.findOne({ phone: cleanPhone });
    if (dupPhone) {
      return res.status(409).json({
        success: false,
        message: `Poka-Yoke Duplicate Alert: Patient already exists with phone ${cleanPhone} (${dupPhone.uhid || dupPhone.name})`,
      });
    }

    const patient = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: password ? String(password) : "patient123",
      role: "Patient",
      phone: cleanPhone,
      gender: gender || "Not Selected",
      dob: dob || "Not Selected",
      bloodGroup: bloodGroup || "",
      address: address || { line1: "", line2: "" },
    });

    return res.status(201).json({
      success: true,
      message: `Patient registered with ${patient.uhid}`,
      patient: sanitizeUser(patient),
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
      return res.status(409).json({
        success: false,
        message: "Poka-Yoke Duplicate Alert: Duplicate email or phone",
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};
