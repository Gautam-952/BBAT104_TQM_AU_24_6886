import validator from "validator";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Consultation from "../models/Consultation.js";
import Facility from "../models/Facility.js";
import { recordAuditLog } from "../models/AuditLog.js";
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
      .sort({ createdAt: -1 })
      .lean();

    const doctorProfiles = await doctorModel
      .find({})
      .select("-password")
      .lean();
    const docById = new Map(doctorProfiles.map((d) => [String(d._id), d]));
    const docByEmail = new Map(
      doctorProfiles.map((d) => [String(d.email).toLowerCase(), d])
    );

    const enrichedUsers = users.map((u) => {
      if (u.role !== "Doctor") return u;
      const prof =
        docById.get(String(u.doctorId || "")) ||
        docByEmail.get(String(u.email || "").toLowerCase());
      if (!prof) return u;
      return {
        ...u,
        doctorId: u.doctorId || prof._id,
        cabinCode: prof.cabinCode || "",
        speciality: prof.speciality || "General Physician",
        fees: prof.fees ?? prof.fee ?? 600,
        fee: prof.fee ?? prof.fees ?? 600,
        available: prof.available !== false,
        degree: prof.degree || "MBBS, MD",
        experience: prof.experience || "5 Years",
        image: prof.image || u.image,
      };
    });

    return res.status(200).json({ success: true, users: enrichedUsers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export async function assignUniqueDoctorCabin(docProfile, requestedCabinCode) {
  let code = requestedCabinCode
    ? String(requestedCabinCode).trim().toUpperCase()
    : "";

  if (code) {
    const existing = await Facility.findOne({ unitCode: code });
    if (existing) {
      if (
        existing.category === "Doctor Cabin" &&
        !existing.assignedDoctorId
      ) {
        existing.assignedDoctorId = docProfile._id;
        await existing.save();
        docProfile.cabinCode = code;
        await docProfile.save();
        return code;
      }
      const err = new Error(`Cabin ${code} is already assigned or in use`);
      err.statusCode = 409;
      throw err;
    }
  } else {
    let seq = 101;
    while (await Facility.exists({ unitCode: `CAB-${seq}` })) {
      seq++;
    }
    code = `CAB-${seq}`;
  }

  await Facility.create({
    unitCode: code,
    label: `${docProfile.speciality || "OPD"} Cabin`,
    category: "Doctor Cabin",
    wardType: "OPD",
    dailyRate: 0,
    status: "Available",
    assignedDoctorId: docProfile._id,
  });

  docProfile.cabinCode = code;
  await docProfile.save();
  return code;
}

/**
 * POST /api/users (Admin only)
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
      fees,
      cabinCode,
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
    let linkedDoctorProfile = null;
    if (role === "Doctor") {
      const resolvedFee = Number(fee ?? fees ?? 600);
      const safeFee = Number.isNaN(resolvedFee) || resolvedFee < 0 ? 600 : resolvedFee;
      const resolvedSpeciality =
        (speciality && String(speciality).trim()) || "General Physician";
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
          speciality: resolvedSpeciality,
          degree: (degree && String(degree).trim()) || "MBBS, MD",
          experience: (experience && String(experience).trim()) || "5 Years",
          about:
            (about && String(about).trim()) ||
            "Experienced clinical specialist at ArogyaCare HMS.",
          available: true,
          fee: safeFee,
          fees: safeFee,
          address: address || {
            line1: "OPD Wing",
            line2: "ArogyaCare Medical Center",
          },
          date: Date.now(),
          slots_booked: {},
        });
      }
      if (!doc.cabinCode) {
        const assignedCabin = await assignUniqueDoctorCabin(doc, cabinCode);
        if (!address) {
          doc.address = {
            line1: `${assignedCabin}, OPD Wing`,
            line2: "ArogyaCare Medical Center",
          };
          await doc.save();
        }
      }
      linkedDoctorId = doc._id;
      linkedDoctorProfile = doc;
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

    if (linkedDoctorProfile) {
      linkedDoctorProfile.userId = created._id;
      if (cleanPhone) linkedDoctorProfile.phone = cleanPhone;
      await linkedDoctorProfile.save();
      await recordAuditLog({
        actorId: req.user?._id,
        actorRole: req.user?.role || "Admin",
        actorName: req.user?.name || "Admin",
        action: "DOCTOR_PROVISIONED",
        entityType: "Doctor",
        entityId: linkedDoctorProfile._id,
        details: {
          name: linkedDoctorProfile.name,
          cabinCode: linkedDoctorProfile.cabinCode,
          speciality: linkedDoctorProfile.speciality,
        },
      });
    } else if (role === "Patient") {
      await recordAuditLog({
        actorId: req.user?._id,
        actorRole: req.user?.role || "Admin",
        actorName: req.user?.name || "Admin",
        action: "PATIENT_REGISTERED",
        entityType: "User",
        entityId: created._id,
        details: { uhid: created.uhid, source: "Admin" },
      });
    }

    return res.status(201).json({
      success: true,
      message: `${role} account created successfully`,
      user: sanitizeUser(created),
      ...(linkedDoctorProfile ? { doctor: linkedDoctorProfile } : {}),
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
    return res
      .status(error.statusCode || 500)
      .json({ success: false, message: error.message });
  }
};

/**
 * PUT /api/users/:id (Admin only)
 */
export const updateUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      role,
      phone,
      gender,
      dob,
      bloodGroup,
      speciality,
      fee,
      fees,
      available,
      degree,
      experience,
    } = req.body || {};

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

    if (user.role === "Doctor" && user.doctorId) {
      const docUpdate = {
        name: user.name,
        ...(user.phone ? { phone: user.phone } : {}),
      };
      if (speciality) docUpdate.speciality = String(speciality).trim();
      if (degree) docUpdate.degree = String(degree).trim();
      if (experience) docUpdate.experience = String(experience).trim();
      if (fee !== undefined || fees !== undefined) {
        const parsed = Number(fee ?? fees);
        if (!Number.isNaN(parsed) && parsed >= 0) {
          docUpdate.fee = parsed;
          docUpdate.fees = parsed;
        }
      }
      if (available !== undefined) {
        docUpdate.available = Boolean(available);
      }
      await doctorModel.findByIdAndUpdate(user.doctorId, docUpdate);
    }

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
    if (deleted.role === "Doctor" && deleted.doctorId) {
      await Facility.deleteMany({
        category: "Doctor Cabin",
        assignedDoctorId: deleted.doctorId,
      });
      await doctorModel.findByIdAndDelete(deleted.doctorId);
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

    if (req.user.role === "Doctor") {
      const hasRelation = await appointmentModel.exists({
        docId: String(req.user.doctorProfileId || req.user.doctorId || ""),
        $or: [{ patientId: id }, { userId: id }],
      });
      if (!hasRelation) {
        return res.status(403).json({
          success: false,
          message:
            "Forbidden: Doctor can only view records for own assigned patients",
        });
      }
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
 * GET /api/patients/:id/history (Doctor only, for own assigned patients)
 */
export const getPatientClinicalHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const docId = String(req.user.doctorProfileId || req.user.doctorId || "");

    const hasRelation = await appointmentModel.exists({
      docId,
      $or: [{ patientId: id }, { userId: id }],
    });
    if (!hasRelation) {
      return res.status(403).json({
        success: false,
        message:
          "Forbidden: You can only view clinical history for patients who have an appointment with you",
      });
    }

    const [patient, consultations, appointments] = await Promise.all([
      User.findOne({ _id: id, role: "Patient" }).select("-password").lean(),
      Consultation.find({ patientId: id }).sort({ createdAt: -1 }).lean(),
      appointmentModel
        .find({
          docId,
          $or: [{ patientId: id }, { userId: id }],
        })
        .sort({ date: -1 })
        .lean(),
    ]);

    if (!patient) {
      return res
        .status(404)
        .json({ success: false, message: "Patient not found" });
    }

    return res.status(200).json({
      success: true,
      patient,
      consultations,
      appointments,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/patients (Admin, Receptionist)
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

    await recordAuditLog({
      actorId: req.user?._id,
      actorRole: req.user?.role || "Receptionist",
      actorName: req.user?.name || "Staff",
      action: "PATIENT_REGISTERED",
      entityType: "User",
      entityId: patient._id,
      details: { uhid: patient.uhid, source: "Front-Desk" },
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

/**
 * GET /api/users/profile (Authenticated own profile)
 */
export const getOwnProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    return res.status(200).json({ success: true, user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PUT/PATCH /api/users/profile (Authenticated own profile)
 * Allows updating own address, age, dob, gender, name, phone, preferences.
 * Blocks attempts to mutate uhid or role.
 */
export const updateOwnProfile = async (req, res) => {
  try {
    const body = req.body || {};

    if (
      (body.role !== undefined && body.role !== req.user.role) ||
      (body.uhid !== undefined && body.uhid !== req.user.uhid)
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Cannot modify role or UHID",
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (body.name !== undefined) {
      const cleanName = normalizeName(body.name);
      if (!isValidName(cleanName)) {
        return res
          .status(400)
          .json({ success: false, message: NAME_ERROR_MSG });
      }
      user.name = cleanName;
    }

    if (body.phone !== undefined && String(body.phone).trim() !== "") {
      const cleanPhone = normalizePhone(body.phone);
      if (!isValidIndianPhone(cleanPhone)) {
        return res
          .status(400)
          .json({ success: false, message: PHONE_ERROR_MSG });
      }
      if (cleanPhone !== user.phone) {
        const dup = await User.findOne({
          phone: cleanPhone,
          _id: { $ne: user._id },
        });
        if (dup) {
          return res.status(409).json({
            success: false,
            message:
              "Poka-Yoke Duplicate Alert: Phone number already registered",
          });
        }
        user.phone = cleanPhone;
      }
    }

    if (body.address !== undefined) {
      user.address =
        typeof body.address === "string"
          ? JSON.parse(body.address)
          : body.address;
    }
    if (body.age !== undefined && body.age !== null && body.age !== "") {
      const numAge = Number(body.age);
      if (Number.isNaN(numAge) || numAge < 0 || numAge > 130) {
        return res
          .status(400)
          .json({ success: false, message: "Enter a valid age (0-130)" });
      }
      user.age = numAge;
    }
    if (body.dob !== undefined) user.dob = body.dob;
    if (body.gender !== undefined) user.gender = body.gender;
    if (body.bloodGroup !== undefined) user.bloodGroup = body.bloodGroup;

    if (body.preferences && typeof body.preferences === "object") {
      const allowedThemes = [
        "Clinical Blue",
        "Emerald Care",
        "High Contrast",
        "Warm Neutral",
      ];
      if (body.preferences.customColor !== undefined) {
        return res.status(400).json({
          success: false,
          message:
            "Custom hex colors are not supported. Choose one of: Clinical Blue, Emerald Care, High Contrast, Warm Neutral.",
        });
      }
      if (
        body.preferences.theme !== undefined &&
        !allowedThemes.includes(String(body.preferences.theme).trim())
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid theme preset. Allowed themes: Clinical Blue, Emerald Care, High Contrast, Warm Neutral.",
        });
      }
      user.preferences = {
        ...user.preferences,
        ...(typeof body.preferences.darkMode === "boolean"
          ? { darkMode: body.preferences.darkMode }
          : {}),
        ...(body.preferences.theme !== undefined
          ? { theme: String(body.preferences.theme).trim() }
          : {}),
      };
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const firstMsg = Object.values(error.errors || {})[0]?.message;
      return res
        .status(400)
        .json({ success: false, message: firstMsg || error.message });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};
