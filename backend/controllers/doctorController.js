import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import User from "../models/User.js";
import { login as authLogin } from "./authController.js";

const changeAvailabilities = async (req, res) => {
  try {
    const { docId } = req.body;
    const docData = await doctorModel.findById(docId);
    if (!docData) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    await doctorModel.findByIdAndUpdate(docId, {
      available: !docData.available,
    });
    res.json({ success: true, message: "Availability Changed Successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const doctorList = async (req, res) => {
  try {
    const { search, speciality, available } = req.query;
    const filter = {};
    if (
      speciality &&
      speciality.trim().toLowerCase() !== "all" &&
      speciality.trim().toLowerCase() !== "all specialties"
    ) {
      const escaped = speciality
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.speciality = new RegExp(`^${escaped}$`, "i");
    }
    if (available === "true") filter.available = true;
    if (available === "false") filter.available = false;

    let doctors = await doctorModel
      .find(filter)
      .select("-password")
      .sort({ date: -1, _id: -1 })
      .lean();

    const docUsers = await User.find({ role: "Doctor" })
      .select("doctorId email phone")
      .lean();
    const userByDocId = new Map(docUsers.map((u) => [String(u.doctorId || ""), u]));
    const userByEmail = new Map(
      docUsers.map((u) => [String(u.email || "").toLowerCase(), u])
    );

    doctors = doctors.map((d) => {
      const linked =
        userByDocId.get(String(d._id)) ||
        userByEmail.get(String(d.email || "").toLowerCase());
      return {
        ...d,
        available: d.available !== false,
        fees: d.fees ?? d.fee ?? 600,
        fee: d.fee ?? d.fees ?? 600,
        phone: d.phone || linked?.phone || "",
        userId: d.userId || linked?._id || null,
      };
    });

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      doctors = doctors.filter(
        (d) =>
          (d.name || "").toLowerCase().includes(q) ||
          (d.speciality || "").toLowerCase().includes(q) ||
          (d.degree || "").toLowerCase().includes(q) ||
          (d.cabinCode || "").toLowerCase().includes(q)
      );
    }

    res.json({
      success: true,
      doctors,
      message: "Doctors List Fetched Successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const loginDoctor = (req, res) => authLogin(req, res);

const appointmentsDoctor = async (req, res) => {
  try {
    const docId = req.user?.doctorId || req.body.docId;
    const appointments = await appointmentModel.find({ docId: String(docId) });
    res.json({ success: true, appointments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const appointmentComplete = async (req, res) => {
  try {
    const docId = req.user?.doctorId || req.body.docId;
    const { appointmentId } = req.body;
    const appointmentData = await appointmentModel.findById(appointmentId);
    if (appointmentData && String(appointmentData.docId) === String(docId)) {
      await appointmentModel.findByIdAndUpdate(appointmentId, {
        isCompleted: true,
        status: "Completed",
      });
      return res.json({
        success: true,
        message: "Appointment Completed",
      });
    }
    res.status(403).json({ success: false, message: "Forbidden: Mark Failed" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const appointmentCancel = async (req, res) => {
  try {
    const docId = req.user?.doctorId || req.body.docId;
    const { appointmentId } = req.body;
    const appointmentData = await appointmentModel.findById(appointmentId);
    if (appointmentData && String(appointmentData.docId) === String(docId)) {
      await appointmentModel.findByIdAndUpdate(appointmentId, {
        cancelled: true,
        status: "Cancelled",
      });
      return res.json({
        success: true,
        message: "Appointment Cancelled",
      });
    }
    res
      .status(403)
      .json({ success: false, message: "Forbidden: Cancellation Failed" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const doctorDashboard = async (req, res) => {
  try {
    const docId = req.user?.doctorId || req.body.docId;
    const appointments = await appointmentModel.find({ docId: String(docId) });
    let earnings = 0;

    appointments.forEach((item) => {
      if (item.isCompleted || item.payment) {
        earnings += item.amount;
      }
    });

    const patients = [];
    appointments.forEach((item) => {
      const pid = String(item.patientId || item.userId);
      if (!patients.includes(pid)) {
        patients.push(pid);
      }
    });

    const dashData = {
      earnings,
      appointments: appointments.length,
      patients: patients.length,
      latestAppointments: appointments.reverse().slice(0, 5),
    };

    res.json({ success: true, dashData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const doctorProfile = async (req, res) => {
  try {
    const docId = req.user?.doctorId || req.body.docId;
    const profileData = await doctorModel.findById(docId).select("-password");
    res.json({ success: true, profileData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateDoctorProfile = async (req, res) => {
  try {
    const docId = req.user?.doctorId || req.body.docId;
    const { fee, address, available } = req.body;
    await doctorModel.findByIdAndUpdate(docId, { fee, address, available });
    res.json({ success: true, message: "Profile Updated Successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export {
  changeAvailabilities,
  doctorList,
  loginDoctor,
  appointmentsDoctor,
  appointmentComplete,
  appointmentCancel,
  doctorDashboard,
  doctorProfile,
  updateDoctorProfile,
};
