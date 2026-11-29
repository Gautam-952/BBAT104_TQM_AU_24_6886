import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Consultation from "../models/Consultation.js";
import Bill from "../models/Bill.js";
import Facility from "../models/Facility.js";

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
        activeDoctors,
        totalPatients,
        totalUsers,
        appointments,
        bills,
        facilities,
      ] = await Promise.all([
        doctorModel.countDocuments(),
        doctorModel.countDocuments({ available: { $ne: false } }),
        User.countDocuments({ role: "Patient" }),
        User.countDocuments(),
        appointmentModel.find({}).sort({ date: -1 }).lean(),
        Bill.find({}).lean(),
        Facility.find({}).lean(),
      ]);

      const countFac = (cat) => {
        const list = facilities.filter((f) => f.category === cat);
        return {
          total: list.length,
          occupied: list.filter((f) => f.status === "Occupied").length,
        };
      };

      const wardBreakdown = ["General Ward", "Semi-Private", "ICU"].map(
        (wt) => {
          const grp = facilities.filter(
            (f) => f.category === "Ward Bed" && f.wardType === wt
          );
          return {
            wardType: wt,
            total: grp.length,
            occupied: grp.filter((f) => f.status === "Occupied").length,
          };
        }
      );

      const paidRevenue = bills
        .filter((b) => b.status === "Paid")
        .reduce((s, b) => s + (b.grandTotal ?? b.totalAmount ?? 0), 0);
      const pendingRevenue = bills
        .filter((b) => b.status === "Pending")
        .reduce((s, b) => s + (b.grandTotal ?? b.totalAmount ?? 0), 0);

      return res.status(200).json({
        success: true,
        role,
        kpis: {
          doctors: totalDoctors,
          activeDoctors,
          patients: totalPatients,
          users: totalUsers,
          appointments: appointments.length,
          todayAppointments: appointments.filter((a) => a.slotDate === todaySlot)
            .length,
          paidRevenue,
          pendingRevenue,
          doctorCabins: countFac("Doctor Cabin"),
          wardBeds: countFac("Ward Bed"),
          adminCabins: countFac("Admin Cabin"),
          wardBreakdown,
        },
        latestAppointments: appointments.slice(0, 6),
      });
    }

    if (role === "Doctor") {
      const docId = String(req.user.doctorId || "");
      const [appointments, consultationsCount, assignedCabin] =
        await Promise.all([
          appointmentModel.find({ docId }).sort({ date: -1 }).lean(),
          Consultation.countDocuments({ doctorId: req.user._id }),
          Facility.findOne({
            category: "Doctor Cabin",
            assignedDoctorId: docId,
          })
            .populate("occupantPatientId", "name uhid")
            .lean(),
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
            (a) => a.status === "Checked-In"
          ).length,
          patients: uniquePatients.size,
          consultations: consultationsCount,
          assignedCabin: assignedCabin
            ? {
                unitCode: assignedCabin.unitCode,
                status: assignedCabin.status,
                occupantName: assignedCabin.occupantPatientId?.name || null,
                occupantUhid: assignedCabin.occupantPatientId?.uhid || null,
              }
            : null,
        },
        latestAppointments: appointments.slice(0, 6),
      });
    }

    if (role === "Receptionist") {
      const [
        totalPatients,
        totalDoctors,
        activeDoctors,
        appointments,
        bills,
        facilities,
      ] = await Promise.all([
        User.countDocuments({ role: "Patient" }),
        doctorModel.countDocuments(),
        doctorModel.countDocuments({ available: { $ne: false } }),
        appointmentModel.find({}).sort({ date: -1 }).lean(),
        Bill.find({}).lean(),
        Facility.find({}).lean(),
      ]);

      const wardBeds = facilities.filter((f) => f.category === "Ward Bed");
      const doctorCabins = facilities.filter((f) => f.category === "Doctor Cabin");
      const pendingBills = bills.filter((b) => b.status === "Pending");
      return res.status(200).json({
        success: true,
        role,
        kpis: {
          patients: totalPatients,
          doctors: totalDoctors,
          activeDoctors,
          availableDoctors: activeDoctors,
          todayAppointments: appointments.filter((a) => a.slotDate === todaySlot)
            .length,
          checkedInCount: appointments.filter(
            (a) => a.status === "Checked-In"
          ).length,
          pendingBedAllocations: appointments.filter(
            (a) => a.admissionStatus === "Pending Bed Allocation"
          ).length,
          wardBedsOccupied: wardBeds.filter((b) => b.status === "Occupied").length,
          wardBedsTotal: wardBeds.length,
          cabinsOccupied: doctorCabins.filter((c) => c.status === "Occupied").length,
          cabinsTotal: doctorCabins.length,
          pendingBillsCount: pendingBills.length,
          pendingBillsTotal: pendingBills.reduce(
            (s, b) => s + (b.grandTotal ?? b.totalAmount ?? 0),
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

/**
 * GET /api/dashboard/kpis
 * Computes timestamp-driven Operational Process KPIs directly from Appointment, Bill, and Facility data.
 */
export const getOperationalKpis = async (req, res) => {
  try {
    const [appointments, bills, facilities] = await Promise.all([
      appointmentModel
        .find({})
        .select("bookedAt checkedInAt completedAt billedAt status")
        .lean(),
      Bill.find({ status: "Paid" })
        .select("generatedAt createdAt paidAt status")
        .lean(),
      Facility.find({}).select("category status").lean(),
    ]);

    const opdWaitSamples = appointments
      .filter((a) => a.checkedInAt && a.completedAt)
      .map((a) =>
        Math.max(
          0,
          (new Date(a.completedAt).getTime() -
            new Date(a.checkedInAt).getTime()) /
            60000
        )
      );

    const opdTargetMinutes = 15;
    const avgOpdWaitingTimeMinutes =
      opdWaitSamples.length > 0
        ? Number(
            (
              opdWaitSamples.reduce((s, v) => s + v, 0) / opdWaitSamples.length
            ).toFixed(1)
          )
        : 0;

    const billingTatSamples = bills
      .filter((b) => (b.generatedAt || b.createdAt) && b.paidAt)
      .map((b) => {
        const start = new Date(b.generatedAt || b.createdAt).getTime();
        const end = new Date(b.paidAt).getTime();
        return Math.max(0, (end - start) / 60000);
      });

    const billingTargetMinutes = 10;
    const avgBillingTatMinutes =
      billingTatSamples.length > 0
        ? Number(
            (
              billingTatSamples.reduce((s, v) => s + v, 0) /
              billingTatSamples.length
            ).toFixed(1)
          )
        : 0;

    const doctorCabins = facilities.filter((f) => f.category === "Doctor Cabin");
    const wardBeds = facilities.filter((f) => f.category === "Ward Bed");
    const occupiedCabins = doctorCabins.filter(
      (f) => f.status === "Occupied"
    ).length;
    const occupiedBeds = wardBeds.filter((f) => f.status === "Occupied").length;

    const doctorCabinUtilizationPct =
      doctorCabins.length > 0
        ? Math.round((occupiedCabins / doctorCabins.length) * 100)
        : 0;
    const wardBedUtilizationPct =
      wardBeds.length > 0
        ? Math.round((occupiedBeds / wardBeds.length) * 100)
        : 0;
    const combinedTotal = doctorCabins.length + wardBeds.length;
    const combinedOccupied = occupiedCabins + occupiedBeds;
    const overallFacilityUtilizationPct =
      combinedTotal > 0 ? Math.round((combinedOccupied / combinedTotal) * 100) : 0;

    return res.status(200).json({
      success: true,
      kpis: {
        avgOpdWaitingTimeMinutes,
        opdWaitingTargetMinutes: opdTargetMinutes,
        opdWaitingStatus:
          avgOpdWaitingTimeMinutes <= opdTargetMinutes ? "On Target" : "Breach",
        opdWaitingSamples: opdWaitSamples.length,

        avgBillingTatMinutes,
        billingTatTargetMinutes: billingTargetMinutes,
        billingTatStatus:
          avgBillingTatMinutes <= billingTargetMinutes ? "On Target" : "Breach",
        billingTatSamples: billingTatSamples.length,

        doctorCabinUtilizationPct,
        doctorCabinsOccupied: occupiedCabins,
        doctorCabinsTotal: doctorCabins.length,

        wardBedUtilizationPct,
        wardBedsOccupied: occupiedBeds,
        wardBedsTotal: wardBeds.length,

        overallFacilityUtilizationPct,
      },
      computedAt: new Date(),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
