import validator from "validator";
import { v2 as cloudinary } from "cloudinary";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import userModel from "../model/userModel.js";
import Facility from "../models/Facility.js";
import { login as authLogin } from "./authController.js";
import { assignUniqueDoctorCabin } from "./usersController.js";
import {
  isValidName,
  isValidIndianPhone,
  normalizeName,
  normalizePhone,
  NAME_ERROR_MSG,
  PHONE_ERROR_MSG,
} from "../utils/validators.js";

const DEFAULT_DOC_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="#dbeafe"/><text x="80" y="92" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="bold" fill="#1d4ed8">DR</text></svg>`
  );

// API for adding doctors (Admin only)
const addDoctor = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      speciality,
      experience,
      about,
      fee,
      fees,
      degree,
      address,
      phone,
      cabinCode,
      available,
    } = req.body || {};

    const imageFile = req.file;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Name, email, and password are required" });
    }
    const cleanName = normalizeName(name);
    if (!isValidName(cleanName)) {
      return res.status(400).json({
        success: false,
        message: NAME_ERROR_MSG,
      });
    }

    const cleanPhone = phone ? normalizePhone(phone) : "";
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: PHONE_ERROR_MSG,
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!validator.isEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please Enter a valid Email",
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password should be at least 6 characters long",
      });
    }

    if (await userModel.findOne({ email: cleanEmail })) {
      return res.status(409).json({
        success: false,
        message: "A user with this email already exists",
      });
    }

    let imageUrl = DEFAULT_DOC_IMG;
    if (imageFile && process.env.CLOUDINARY_NAME) {
      const imageUpload = await cloudinary.uploader.upload(imageFile.path, {
        resource_type: "image",
      });
      imageUrl = imageUpload.secure_url;
    }

    let parsedAddress = { line1: "OPD Wing", line2: "ArogyaCare Medical Center" };
    if (address) {
      if (typeof address === "string") {
        try {
          parsedAddress = JSON.parse(address);
        } catch {
          parsedAddress = { line1: address, line2: "ArogyaCare Medical Center" };
        }
      } else if (typeof address === "object") {
        parsedAddress = address;
      }
    }

    const resolvedSpeciality =
      (speciality && String(speciality).trim()) || "General Physician";
    const resolvedFee = Number(fee ?? fees ?? 600);
    const safeFee =
      Number.isNaN(resolvedFee) || resolvedFee < 0 ? 600 : resolvedFee;
    const isAvailable =
      available === undefined
        ? true
        : available === true || available === "true";

    const newDoctor = await doctorModel.create({
      name: cleanName,
      email: cleanEmail,
      image: imageUrl,
      password: "linked-user-account",
      speciality: resolvedSpeciality,
      degree: (degree && String(degree).trim()) || "MBBS, MD",
      experience: (experience && String(experience).trim()) || "5 Years",
      about:
        (about && String(about).trim()) ||
        "Experienced clinical specialist at ArogyaCare HMS.",
      available: isAvailable,
      fee: safeFee,
      fees: safeFee,
      address: parsedAddress,
      date: Date.now(),
      slots_booked: {},
    });

    try {
      const assignedCabin = await assignUniqueDoctorCabin(newDoctor, cabinCode);
      if (!address) {
        newDoctor.address = {
          line1: `${assignedCabin}, OPD Wing`,
          line2: "ArogyaCare Medical Center",
        };
        await newDoctor.save();
      }
    } catch (cabinErr) {
      await doctorModel.findByIdAndDelete(newDoctor._id);
      return res
        .status(cabinErr.statusCode || 409)
        .json({ success: false, message: cabinErr.message });
    }

    const createdUser = await userModel.create({
      name: cleanName,
      email: cleanEmail,
      password: String(password),
      role: "Doctor",
      phone: cleanPhone || undefined,
      doctorId: newDoctor._id,
      image: imageUrl,
    });

    newDoctor.userId = createdUser._id;
    if (cleanPhone) newDoctor.phone = cleanPhone;
    await newDoctor.save();

    res
      .status(201)
      .json({ success: true, message: "Doctor Added Successfully", doctor: newDoctor });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delegate legacy /api/admin/login to unified JWT auth
const loginAdmin = (req, res) => authLogin(req, res);

const allDoctors = async (req, res) => {
  try {
    const doctors = await doctorModel.find({}).select("-password");
    res.json({
      success: true,
      message: "Doctors Data Fetch Successfully",
      doctors,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const appointmentsAdmin = async (req, res) => {
  try {
    const appointments = await appointmentModel.find({}).sort({ date: -1 });
    res.json({ success: true, appointments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const appointmentCancel = async (req, res) => {
  try {
    const { appointmentId } = req.body;
    const appointmentData = await appointmentModel.findById(appointmentId);
    if (!appointmentData) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    await appointmentModel.findByIdAndUpdate(appointmentId, {
      cancelled: true,
      status: "Cancelled",
    });

    const { docId, slotDate, slotTime } = appointmentData;
    const doctorData = await doctorModel.findById(docId);
    if (doctorData && doctorData.slots_booked?.[slotDate]) {
      const slots_booked = { ...doctorData.slots_booked };
      slots_booked[slotDate] = slots_booked[slotDate].filter(
        (e) => e !== slotTime
      );
      await doctorModel.findByIdAndUpdate(docId, { slots_booked });
    }

    res.json({ success: true, message: "Appointment Cancelled" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const adminDashboard = async (req, res) => {
  try {
    const doctors = await doctorModel.find({});
    const patients = await userModel.find({ role: "Patient" });
    const appointments = await appointmentModel.find({});

    const dashData = {
      doctors: doctors.length,
      patients: patients.length,
      appointments: appointments.length,
      latestAppointments: appointments.reverse().slice(0, 5),
    };
    res.json({ success: true, dashData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export {
  addDoctor,
  loginAdmin,
  allDoctors,
  appointmentsAdmin,
  appointmentCancel,
  adminDashboard,
};
