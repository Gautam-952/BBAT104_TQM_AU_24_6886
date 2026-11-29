import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Consultation from "../models/Consultation.js";
import Bill from "../models/Bill.js";

const makeDoctorAvatar = (initials, bg = "#dbeafe", fg = "#1d4ed8") =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="${bg}"/><circle cx="80" cy="58" r="28" fill="${fg}" opacity="0.2"/><text x="80" y="68" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="bold" fill="${fg}">${initials}</text><path d="M36 144c6-28 24-44 44-44s38 16 44 44" fill="${fg}" opacity="0.25"/></svg>`
  );

const formatSlotDate = (dateObj) => {
  return `${dateObj.getDate()}_${dateObj.getMonth() + 1}_${dateObj.getFullYear()}`;
};

export const seedDatabase = async () => {
  // 1. Ensure primary doctor profile exists for doctor@hms.com
  let primaryDocProfile = await doctorModel.findOne({
    email: "doctor@hms.com",
  });

  if (!primaryDocProfile) {
    primaryDocProfile = await doctorModel.create({
      name: "Dr. Aarav Sharma",
      email: "doctor@hms.com",
      password: "seeded-doctor-profile",
      image: makeDoctorAvatar("AS", "#dbeafe", "#1d4ed8"),
      speciality: "General physician",
      degree: "MBBS, MD",
      experience: "8 Years",
      about:
        "Senior General Physician specializing in internal medicine, preventive care, and chronic disease management.",
      available: true,
      fee: 500,
      address: { line1: "OPD Wing A, Room 102", line2: "Amrapali Medical Center" },
      date: Date.now(),
      slots_booked: {},
    });
  }

  // Additional doctors for directory & calendar filtering
  const extraDoctors = [
    {
      name: "Dr. Meera Nair",
      email: "meera.nair@hms.com",
      image: makeDoctorAvatar("MN", "#dcfce7", "#15803d"),
      speciality: "Gynecologist",
      degree: "MBBS, MS (OBG)",
      experience: "10 Years",
      about: "Specialist in women's health, maternal care, and diagnostics.",
      fee: 700,
      address: { line1: "OPD Wing B, Room 204", line2: "Amrapali Medical Center" },
    },
    {
      name: "Dr. Vikram Joshi",
      email: "vikram.joshi@hms.com",
      image: makeDoctorAvatar("VJ", "#fef3c7", "#b45309"),
      speciality: "Neurologist",
      degree: "MBBS, DM (Neurology)",
      experience: "12 Years",
      about: "Focused on migraine, stroke prevention, and neuro-rehabilitation.",
      fee: 900,
      address: { line1: "Neuro Care Block, Room 301", line2: "Amrapali Medical Center" },
    },
    {
      name: "Dr. Ananya Rao",
      email: "ananya.rao@hms.com",
      image: makeDoctorAvatar("AR", "#fce7f3", "#be185d"),
      speciality: "Dermatologist",
      degree: "MBBS, MD (Dermatology)",
      experience: "6 Years",
      about: "Clinical and cosmetic dermatology specialist.",
      fee: 600,
      address: { line1: "Skin & Care Wing, Room 115", line2: "Amrapali Medical Center" },
    },
    {
      name: "Dr. Kabir Patel",
      email: "kabir.patel@hms.com",
      image: makeDoctorAvatar("KP", "#ede9fe", "#6d28d9"),
      speciality: "Pediatricians",
      degree: "MBBS, MD (Pediatrics)",
      experience: "9 Years",
      about: "Compassionate pediatric and adolescent care physician.",
      fee: 550,
      address: { line1: "Child Care Wing, Room 108", line2: "Amrapali Medical Center" },
    },
  ];

  for (const doc of extraDoctors) {
    const exists = await doctorModel.findOne({ email: doc.email });
    if (!exists) {
      await doctorModel.create({
        ...doc,
        password: "seeded-doctor-profile",
        available: true,
        date: Date.now(),
        slots_booked: {},
      });
    }
  }

  // 2. Seed the 4 required default accounts if missing
  const defaultUsers = [
    {
      name: "Hospital Admin",
      email: "admin@hms.com",
      password: process.env.ADMIN_PASSWORD || "admin123",
      role: "Admin",
      phone: "9800000001",
    },
    {
      name: "Dr. Aarav Sharma",
      email: "doctor@hms.com",
      password: "doctor123",
      role: "Doctor",
      phone: "9800000002",
      doctorId: primaryDocProfile._id,
    },
    {
      name: "Priya Verma",
      email: "reception@hms.com",
      password: "reception123",
      role: "Receptionist",
      phone: "9800000003",
    },
    {
      name: "Rohan Mehta",
      email: "patient@hms.com",
      password: "patient123",
      role: "Patient",
      phone: "9800000004",
      gender: "Male",
      dob: "1998-05-14",
      bloodGroup: "O+",
      address: { line1: "14 Civil Lines", line2: "Haldwani, Uttarakhand" },
    },
  ];

  const seededUsers = {};
  for (const u of defaultUsers) {
    let existing = await User.findOne({ email: u.email });
    if (!existing) {
      existing = await User.create(u);
    } else if (u.role === "Doctor" && !existing.doctorId) {
      existing.doctorId = primaryDocProfile._id;
      await existing.save();
    }
    seededUsers[u.role] = existing;
  }

  // 3. Seed sample appointments, consultation & bills if none exist
  const apptCount = await appointmentModel.countDocuments();
  if (apptCount === 0 && seededUsers.Patient && seededUsers.Doctor) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const todaySlot = formatSlotDate(today);
    const tomorrowSlot = formatSlotDate(tomorrow);
    const yesterdaySlot = formatSlotDate(yesterday);

    const patientUser = seededUsers.Patient;
    const doctorUser = seededUsers.Doctor;
    const docClean = primaryDocProfile.toObject();
    delete docClean.password;
    delete docClean.slots_booked;

    const userClean = {
      _id: patientUser._id,
      name: patientUser.name,
      email: patientUser.email,
      phone: patientUser.phone,
      uhid: patientUser.uhid,
      dob: patientUser.dob,
      gender: patientUser.gender,
      image: patientUser.image,
      address: patientUser.address,
    };

    const completedAppt = await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: yesterdaySlot,
      slotTime: "10:30 AM",
      userData: userClean,
      docData: docClean,
      patientUhid: patientUser.uhid,
      amount: primaryDocProfile.fee,
      date: yesterday.getTime(),
      status: "Completed",
      checkedIn: true,
      payment: true,
      isCompleted: true,
    });

    const todayAppt = await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: todaySlot,
      slotTime: "11:00 AM",
      userData: userClean,
      docData: docClean,
      patientUhid: patientUser.uhid,
      amount: primaryDocProfile.fee,
      date: today.getTime(),
      status: "Checked-In",
      checkedIn: true,
      checkedInAt: new Date(),
      payment: false,
      isCompleted: false,
    });

    const upcomingAppt = await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: tomorrowSlot,
      slotTime: "04:00 PM",
      userData: userClean,
      docData: docClean,
      patientUhid: patientUser.uhid,
      amount: primaryDocProfile.fee,
      date: tomorrow.getTime(),
      status: "Scheduled",
      checkedIn: false,
      payment: false,
      isCompleted: false,
    });

    await doctorModel.findByIdAndUpdate(primaryDocProfile._id, {
      slots_booked: {
        [todaySlot]: ["11:00 AM"],
        [tomorrowSlot]: ["04:00 PM"],
      },
    });

    await Consultation.create({
      appointmentId: completedAppt._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorId: doctorUser._id,
      doctorProfileId: String(primaryDocProfile._id),
      doctorName: doctorUser.name,
      symptoms: "Mild fever and seasonal fatigue for 2 days",
      diagnosis: "Viral Upper Respiratory Tract Infection",
      clinicalNotes: "Hydration advised; monitor temperature every 6 hours.",
      prescriptions: [
        {
          medicine: "Paracetamol 500mg",
          dosage: "1 Tablet",
          frequency: "SOS / Every 6 hrs",
          duration: "3 days",
          instructions: "Take after meals if fever > 100°F",
        },
        {
          medicine: "Vitamin C 500mg",
          dosage: "1 Tablet",
          frequency: "Once daily",
          duration: "7 days",
          instructions: "After breakfast",
        },
      ],
      followUpDate: tomorrowSlot.replace(/_/g, "-"),
    });

    await Bill.create({
      appointmentId: completedAppt._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorName: doctorUser.name,
      items: [
        { description: "OPD Consultation Fee", amount: primaryDocProfile.fee },
      ],
      totalAmount: primaryDocProfile.fee,
      status: "Paid",
      paymentMethod: "UPI",
      paidAt: new Date(),
      createdBy: seededUsers.Receptionist?._id || seededUsers.Admin?._id,
    });

    await Bill.create({
      appointmentId: todayAppt._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorName: doctorUser.name,
      items: [
        { description: "OPD Follow-Up Consultation", amount: primaryDocProfile.fee },
      ],
      totalAmount: primaryDocProfile.fee,
      status: "Pending",
      paymentMethod: "Cash",
      createdBy: seededUsers.Receptionist?._id || seededUsers.Admin?._id,
    });
  }

  console.log("Seed check complete: default 4-role accounts ready");
};

export default seedDatabase;
