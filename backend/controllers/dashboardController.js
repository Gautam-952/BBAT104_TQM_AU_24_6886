import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Consultation from "../models/Consultation.js";
import Bill from "../models/Bill.js";

const getTodaySlotString = () => {
  const d = new Date();
  return `${d.getDate()}_${d.getMonth() + 1}_${d.getFullYear()}`;
};

/**
 * GET /api/dashboard
 * Returns role-scoped Q03 KPI metrics and recent activity.
 */
export const getRoleDashboard = async (req, res) => {
  try {
    const role = req.user.role;
    const todaySlot = getTodaySlotString();

    if (role === "Admin") {
      const [
        totalDoctors,
        totalPatients,
        totalUsers,
        appointments,
        bills,
      ] = await Promise.all([
        doctorModel.countDocuments(),
        User.countDocuments({ role: "Patient" }),
        User.countDocuments(),
        appointmentModel.find({}).sort({ date: -1 }).lean(),
        Bill.find({}).lean(),
      ]);

      const paidRevenue = bills
        .filter((b) => b.status === "Paid")
        .reduce((s, b) => s + (b.totalAmount || 0), 0);
      const pendingRevenue = bills
        .filter((b) => b.status === "Pending")
        .reduce((s, b) => s + (b.totalAmount || 0), 0);

      return res.status(200).json({
        success: true,
        role,
        kpis: {
          doctors: totalDoctors,
          patients: totalPatients,
          users: totalUsers,
          appointments: appointments.length,
          todayAppointments: appointments.filter((a) => a.slotDate === todaySlot)
            .length,
          paidRevenue,
          pendingRevenue,
        },
        latestAppointments: appointments.slice(0, 6),
      });
    }

    if (role === "Doctor") {
      const docId = String(req.user.doctorId || "");
      const [appointments, consultationsCount] = await Promise.all([
        appointmentModel.find({ docId }).sort({ date: -1 }).lean(),
        Consultation.countDocuments({ doctorId: req.user._id }),
      ]);

      const uniquePatients = new Set(
        appointments.map((a) => String(a.patientId || a.userId))
      );

      return res.status(200).json({
        success: true,
        role,
        kpis: {
          appointments: appointments.length,
          todayAppointments: appointments.filter((a) => a.slotDate === todaySlot)
            .length,
          checkedInQueue: appointments.filter(
            (a) => a.checkedIn && !a.isCompleted && !a.cancelled
          ).length,
          patients: uniquePatients.size,
          consultations: consultationsCount,
        },
        latestAppointments: appointments.slice(0, 6),
      });
    }

    if (role === "Receptionist") {
      const [totalPatients, totalDoctors, appointments, bills] =
        await Promise.all([
          User.countDocuments({ role: "Patient" }),
          doctorModel.countDocuments({ available: true }),
          appointmentModel.find({}).sort({ date: -1 }).lean(),
          Bill.find({}).lean(),
        ]);

      const pendingBills = bills.filter((b) => b.status === "Pending");
      return res.status(200).json({
        success: true,
        role,
        kpis: {
          patients: totalPatients,
          availableDoctors: totalDoctors,
          todayAppointments: appointments.filter((a) => a.slotDate === todaySlot)
            .length,
          checkedInCount: appointments.filter(
            (a) => a.checkedIn && !a.cancelled && !a.isCompleted
          ).length,
          pendingBillsCount: pendingBills.length,
          pendingBillsTotal: pendingBills.reduce(
            (s, b) => s + (b.totalAmount || 0),
            0
          ),
        },
        latestAppointments: appointments.slice(0, 6),
      });
    }

    // Patient
    const [appointments, consultationsCount, bills] = await Promise.all([
      appointmentModel
        .find({ $or: [{ patientId: req.user._id }, { userId: req.user.id }] })
        .sort({ date: -1 })
        .lean(),
      Consultation.countDocuments({ patientId: req.user._id }),
      Bill.find({ patientId: req.user._id }).lean(),
    ]);

    const pendingBills = bills.filter((b) => b.status === "Pending");
    return res.status(200).json({
      success: true,
      role,
      uhid: req.user.uhid,
      kpis: {
        totalAppointments: appointments.length,
        upcomingAppointments: appointments.filter(
          (a) => !a.cancelled && !a.isCompleted
        ).length,
        prescriptions: consultationsCount,
        pendingBillsCount: pendingBills.length,
        pendingBillsTotal: pendingBills.reduce(
          (s, b) => s + (b.totalAmount || 0),
          0
        ),
      },
      latestAppointments: appointments.slice(0, 6),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
