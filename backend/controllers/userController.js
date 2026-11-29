import validator from "validator";
import userModel from "../model/userModel.js";
import { v2 as cloudinary } from "cloudinary";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Bill from "../models/Bill.js";
import razorpay from "razorpay";
import { register as authRegister, login as authLogin } from "./authController.js";
import {
  isValidName,
  isValidIndianPhone,
  normalizeName,
  normalizePhone,
  NAME_ERROR_MSG,
  PHONE_ERROR_MSG,
} from "../utils/validators.js";

const getRazorpayInstance = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return null;
  }
  return new razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

// Delegate legacy /api/user/register & /api/user/login to unified auth
const registerUser = (req, res) => authRegister(req, res);
const loginUser = (req, res) => authLogin(req, res);

// API to get User Profile Data
const getProfile = async (req, res) => {
  try {
    const userId = req.user?.id || req.body.userId;
    const userData = await userModel.findById(userId).select("-password");
    res.json({ success: true, userData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// API to update User Profile
const updateProfile = async (req, res) => {
  try {
    const userId = req.user?.id || req.body.userId;
    const { name, phone, address, dob, gender, bloodGroup } = req.body;
    const imageFile = req.file;

    if (!name || !dob || !gender) {
      return res
        .status(400)
        .json({ success: false, message: "Some Data are Missing" });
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
    if (cleanPhone) {
      const dupPhone = await userModel.findOne({
        phone: cleanPhone,
        _id: { $ne: userId },
      });
      if (dupPhone) {
        return res.status(409).json({
          success: false,
          message:
            "Poka-Yoke Duplicate Alert: Phone number is already registered to another user",
        });
      }
    }

    const parsedAddress =
      typeof address === "string" ? JSON.parse(address) : address;

    const updatePayload = {
      name: cleanName,
      address: parsedAddress,
      dob,
      gender,
    };
    if (cleanPhone) updatePayload.phone = cleanPhone;
    if (bloodGroup !== undefined) updatePayload.bloodGroup = bloodGroup;

    await userModel.findByIdAndUpdate(userId, updatePayload);

    if (imageFile && process.env.CLOUDINARY_NAME) {
      const imageUpload = await cloudinary.uploader.upload(imageFile.path, {
        resource_type: "image",
      });
      await userModel.findByIdAndUpdate(userId, {
        image: imageUpload.secure_url,
      });
    }
    res.json({ success: true, message: "Profile Updated Successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// API to book Appointment with Poka-Yoke double-booking prevention
const bookAppointment = async (req, res) => {
  try {
    const userId = req.user?.id || req.body.userId;
    const { docId, slotDate, slotTime } = req.body;

    const docData = await doctorModel.findById(docId).select("-password");
    if (!docData) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    if (!docData.available) {
      return res.status(400).json({
        success: false,
        message: "Doctor is not available for Appointment",
      });
    }

    // Poka-Yoke check: active appointment OR booked slot
    const activeConflict = await appointmentModel.findOne({
      docId: String(docId),
      slotDate: String(slotDate),
      slotTime: String(slotTime),
      cancelled: false,
    });

    const slots_booked = { ...(docData.slots_booked || {}) };
    if (activeConflict || slots_booked[slotDate]?.includes(slotTime)) {
      return res.status(409).json({
        success: false,
        message: "Poka-Yoke Slot Conflict: Slot is already booked for this doctor",
      });
    }

    slots_booked[slotDate] = [...(slots_booked[slotDate] || []), slotTime];

    const userData = await userModel.findById(userId).select("-password");
    const cleanDoc = docData.toObject();
    delete cleanDoc.slots_booked;

    const appointmentData = {
      patientId: userData._id,
      userId: String(userData._id),
      docId: String(docId),
      slotDate,
      slotTime,
      userData: userData.toObject(),
      docData: cleanDoc,
      patientUhid: userData.uhid || "",
      amount: docData.fee,
      date: Date.now(),
      status: "Scheduled",
    };
    const newAppointment = new appointmentModel(appointmentData);
    await newAppointment.save();
    await doctorModel.findByIdAndUpdate(docId, { slots_booked });

    await Bill.create({
      appointmentId: newAppointment._id,
      patientId: userData._id,
      patientName: userData.name,
      patientUhid: userData.uhid || "",
      doctorName: docData.name,
      items: [{ description: `Consultation - ${docData.name}`, amount: docData.fee }],
      totalAmount: docData.fee,
      status: "Pending",
      paymentMethod: "Cash",
      createdBy: userData._id,
    });

    res.json({ success: true, message: "Appointment booked", appointment: newAppointment });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// API to get User Appointments for My Appointments Page
const listAppointment = async (req, res) => {
  try {
    const userId = req.user?.id || req.body.userId;
    const appointments = await appointmentModel.find({
      $or: [{ userId: String(userId) }, { patientId: userId }],
    });
    res.json({ success: true, appointments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// API to cancel Appointment
const cancelAppointment = async (req, res) => {
  try {
    const userId = req.user?.id || req.body.userId;
    const { appointmentId } = req.body;
    const appointmentData = await appointmentModel.findById(appointmentId);

    if (!appointmentData) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const ownerId = String(appointmentData.patientId || appointmentData.userId);
    if (ownerId !== String(userId) && req.user?.role !== "Admin") {
      return res
        .status(403)
        .json({ success: false, message: "Forbidden: Unauthorized Action" });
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

const paymentRazorpay = async (req, res) => {
  try {
    const rzp = getRazorpayInstance();
    if (!rzp) {
      return res.status(400).json({
        success: false,
        message: "Razorpay keys not configured; use direct Pay Bill in My Bills.",
      });
    }
    const { appointmentId } = req.body;
    const appointmentData = await appointmentModel.findById(appointmentId);
    if (!appointmentData || appointmentData.cancelled) {
      return res.json({
        success: false,
        message: "Appointment Cancelled or Not found",
      });
    }
    const options = {
      amount: appointmentData.amount * 100,
      currency: process.env.CURRENCY || "INR",
      receipt: appointmentId,
    };
    const order = await rzp.orders.create(options);
    res.json({ success: true, order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const verifyRazorpay = async (req, res) => {
  try {
    const rzp = getRazorpayInstance();
    if (!rzp) {
      return res.status(400).json({
        success: false,
        message: "Razorpay keys not configured",
      });
    }
    const { razorpay_order_id } = req.body;
    const orderInfo = await rzp.orders.fetch(razorpay_order_id);

    if (orderInfo.status === "paid") {
      await appointmentModel.findByIdAndUpdate(orderInfo.receipt, {
        payment: true,
      });
      res.json({ success: true, message: "Payment Successful" });
    } else {
      res.json({ success: false, message: "Payment Failed" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  bookAppointment,
  listAppointment,
  cancelAppointment,
  paymentRazorpay,
  verifyRazorpay,
};
