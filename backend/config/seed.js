import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Consultation from "../models/Consultation.js";
import Bill from "../models/Bill.js";
import Facility from "../models/Facility.js";

const makeDoctorAvatar = (initials, bg = "#dbeafe", fg = "#1d4ed8") =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="${bg}"/><circle cx="80" cy="58" r="28" fill="${fg}" opacity="0.2"/><text x="80" y="68" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="bold" fill="${fg}">${initials}</text><path d="M36 144c6-28 24-44 44-44s38 16 44 44" fill="${fg}" opacity="0.25"/></svg>`
  );

const formatSlotDate = (dateObj) => {
  return `${dateObj.getDate()}_${dateObj.getMonth() + 1}_${dateObj.getFullYear()}`;
};

export const seedDatabase = async () => {
  // 1. Ensure primary doctor & extra doctors exist with cabinCode
  let primaryDocProfile = await doctorModel.findOne({
    email: "doctor@hms.com",
  });

  if (!primaryDocProfile) {
    primaryDocProfile = await doctorModel.create({
      name: "Dr Aarav Sharma",
      email: "doctor@hms.com",
      password: "seeded-doctor-profile",
      image: makeDoctorAvatar("AS", "#dbeafe", "#1d4ed8"),
      speciality: "General physician",
      degree: "MBBS, MD",
      experience: "8 Years",
      about:
        "Senior General Physician specializing in internal medicine, preventive care, and chronic disease management.",
      available: true,
      fee: 600,
      fees: 600,
      cabinCode: "CAB-101",
      address: { line1: "CAB-101, OPD Wing A", line2: "ArogyaCare Medical Center" },
      date: Date.now(),
      slots_booked: {},
    });
  }

  const extraDoctors = [
    {
      name: "Dr Meera Nair",
      email: "meera.nair@hms.com",
      image: makeDoctorAvatar("MN", "#dcfce7", "#15803d"),
      speciality: "Gynecologist",
      degree: "MBBS, MS (OBG)",
      experience: "10 Years",
      about: "Specialist in women's health, maternal care, and diagnostics.",
      fee: 700,
      fees: 700,
      cabinCode: "CAB-102",
      address: { line1: "CAB-102, OPD Wing B", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Vikram Joshi",
      email: "vikram.joshi@hms.com",
      image: makeDoctorAvatar("VJ", "#fef3c7", "#b45309"),
      speciality: "Neurologist",
      degree: "MBBS, DM (Neurology)",
      experience: "12 Years",
      about: "Focused on migraine, stroke prevention, and neuro-rehabilitation.",
      fee: 900,
      fees: 900,
      cabinCode: "CAB-103",
      address: { line1: "CAB-103, Neuro Care Block", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Ananya Rao",
      email: "ananya.rao@hms.com",
      image: makeDoctorAvatar("AR", "#fce7f3", "#be185d"),
      speciality: "Dermatologist",
      degree: "MBBS, MD (Dermatology)",
      experience: "6 Years",
      about: "Clinical and cosmetic dermatology specialist.",
      fee: 600,
      fees: 600,
      cabinCode: "CAB-104",
      address: { line1: "CAB-104, Skin & Care Wing", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Kabir Patel",
      email: "kabir.patel@hms.com",
      image: makeDoctorAvatar("KP", "#ede9fe", "#6d28d9"),
      speciality: "Pediatricians",
      degree: "MBBS, MD (Pediatrics)",
      experience: "9 Years",
      about: "Compassionate pediatric and adolescent care physician.",
      fee: 550,
      fees: 550,
      cabinCode: "CAB-105",
      address: { line1: "CAB-105, Child Care Wing", line2: "ArogyaCare Medical Center" },
    },
  ];

  const allDoctors = [primaryDocProfile];
  for (const doc of extraDoctors) {
    let existingDoc = await doctorModel.findOne({ email: doc.email });
    if (!existingDoc) {
      existingDoc = await doctorModel.create({
        ...doc,
        password: "seeded-doctor-profile",
        available: true,
        date: Date.now(),
        slots_booked: {},
      });
    }
    allDoctors.push(existingDoc);
  }

  // 2. Seed the 4 required default role accounts + 2 inpatient sample patients
  const defaultUsers = [
    {
      name: "Hospital Admin",
      email: "admin@hms.com",
      password: process.env.ADMIN_PASSWORD || "admin123",
      role: "Admin",
      phone: "9876543210",
    },
    {
      name: "Dr Aarav Sharma",
      email: "doctor@hms.com",
      password: "doctor123",
      role: "Doctor",
      phone: "9876543211",
      doctorId: primaryDocProfile._id,
    },
    {
      name: "Priya Verma",
      email: "reception@hms.com",
      password: "reception123",
      role: "Receptionist",
      phone: "9876543212",
    },
    {
      name: "Rohan Mehta",
      email: "patient@hms.com",
      password: "patient123",
      role: "Patient",
      phone: "9876543213",
      age: 28,
      gender: "Male",
      dob: "1998-05-14",
      bloodGroup: "O+",
      address: { line1: "14 Civil Lines", line2: "Haldwani, Uttarakhand" },
    },
    {
      name: "Sneha Kapoor",
      email: "sneha.kapoor@hms.com",
      password: "patient123",
      role: "Patient",
      phone: "9876543214",
      age: 34,
      gender: "Female",
      dob: "1992-08-21",
      bloodGroup: "A+",
      address: { line1: "88 Nainital Road", line2: "Haldwani, Uttarakhand" },
    },
    {
      name: "Arjun Rawat",
      email: "arjun.rawat@hms.com",
      password: "patient123",
      role: "Patient",
      phone: "9876543215",
      age: 45,
      gender: "Male",
      dob: "1981-02-10",
      bloodGroup: "B+",
      address: { line1: "21 Kaladhungi Road", line2: "Haldwani, Uttarakhand" },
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
    seededUsers[u.email] = existing;
  }

  const adminUser = seededUsers["admin@hms.com"];
  const doctorUser = seededUsers["doctor@hms.com"];
  const receptionUser = seededUsers["reception@hms.com"];
  const patientUser = seededUsers["patient@hms.com"];
  const inpatient1 = seededUsers["sneha.kapoor@hms.com"];
  const inpatient2 = seededUsers["arjun.rawat@hms.com"];

  // 3. Seed Facility units (Doctor Cabins, Admin Cabins, Ward Beds) if empty
  const facilityCount = await Facility.countDocuments();
  if (facilityCount === 0) {
    // 1 Doctor Cabin per Doctor (CAB-101 .. CAB-105)
    for (let i = 0; i < allDoctors.length; i++) {
      const d = allDoctors[i];
      const code = d.cabinCode || `CAB-${101 + i}`;
      if (!d.cabinCode) {
        d.cabinCode = code;
        await d.save();
      }
      await Facility.create({
        unitCode: code,
        label: `${d.speciality} OPD Cabin`,
        category: "Doctor Cabin",
        wardType: "OPD",
        dailyRate: 0,
        status: i === 1 ? "Occupied" : "Available",
        assignedDoctorId: d._id,
        occupantPatientId: i === 1 ? inpatient1?._id || null : null,
        assignedAt: i === 1 ? new Date() : null,
      });
    }

    // 2 Admin Cabins
    await Facility.create([
      {
        unitCode: "ADM-01",
        label: "Medical Director",
        category: "Admin Cabin",
        wardType: "Administration",
        dailyRate: 0,
        status: "Occupied",
        occupantPatientId: null,
        assignedAt: new Date(),
      },
      {
        unitCode: "ADM-02",
        label: "TQM & Billing Office",
        category: "Admin Cabin",
        wardType: "Administration",
        dailyRate: 0,
        status: "Available",
      },
    ]);

    // 8 Ward Beds (GEN-01..04 @ 1200, SEM-01..02 @ 2500, ICU-01..02 @ 5000)
    await Facility.create([
      {
        unitCode: "GEN-01",
        label: "General Ward A - Bed 1",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Occupied",
        occupantPatientId: inpatient1?._id || null,
        assignedAt: new Date(Date.now() - 86400000),
      },
      {
        unitCode: "GEN-02",
        label: "General Ward A - Bed 2",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Available",
      },
      {
        unitCode: "GEN-03",
        label: "General Ward A - Bed 3",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Available",
      },
      {
        unitCode: "GEN-04",
        label: "General Ward A - Bed 4",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Available",
      },
      {
        unitCode: "SEM-01",
        label: "Semi-Private Wing - Bed 1",
        category: "Ward Bed",
        wardType: "Semi-Private",
        dailyRate: 2500,
        status: "Occupied",
        occupantPatientId: inpatient2?._id || null,
        assignedAt: new Date(Date.now() - 86400000),
      },
      {
        unitCode: "SEM-02",
        label: "Semi-Private Wing - Bed 2",
        category: "Ward Bed",
        wardType: "Semi-Private",
        dailyRate: 2500,
        status: "Available",
      },
      {
        unitCode: "ICU-01",
        label: "Intensive Care Unit - Bed 1",
        category: "Ward Bed",
        wardType: "ICU",
        dailyRate: 5000,
        status: "Available",
      },
      {
        unitCode: "ICU-02",
        label: "Intensive Care Unit - Bed 2",
        category: "Ward Bed",
        wardType: "ICU",
        dailyRate: 5000,
        status: "Available",
      },
    ]);
  }

  // 4. Seed realistic OPD appointments, consultations & auto-calculated bills
  const apptCount = await appointmentModel.countDocuments();
  if (apptCount === 0 && patientUser && doctorUser) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const todaySlot = formatSlotDate(today);
    const tomorrowSlot = formatSlotDate(tomorrow);
    const yesterdaySlot = formatSlotDate(yesterday);

    const docFee = Number(primaryDocProfile.fees ?? primaryDocProfile.fee ?? 600);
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

    // Stage 4: Billed & Paid visit (yesterday)
    const billedMeds = [
      {
        name: "Paracetamol 500mg",
        dosage: "1 Tablet BID",
        durationDays: 3,
        unitPrice: 50,
        quantity: 2,
      },
      {
        name: "Vitamin D3",
        dosage: "1 Capsule Weekly",
        durationDays: 30,
        unitPrice: 150,
        quantity: 1,
      },
    ];
    const billedMedItems = billedMeds.map((m) => ({
      ...m,
      lineTotal: m.unitPrice * m.quantity,
    }));
    const medTotal1 = billedMedItems.reduce((s, m) => s + m.lineTotal, 0);
    const subtotal1 = docFee + medTotal1;
    const gst1 = Math.round(subtotal1 * 0.05);
    const grandTotal1 = subtotal1 + gst1;

    const billedAppt = await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: yesterdaySlot,
      slotTime: "10:30 AM",
      userData: userClean,
      docData: docClean,
      patientUhid: patientUser.uhid,
      cabinCode: primaryDocProfile.cabinCode,
      amount: grandTotal1,
      date: yesterday.getTime(),
      status: "Billed",
      checkedIn: true,
      payment: true,
      isCompleted: true,
    });

    const billedConsult = await Consultation.create({
      appointmentId: billedAppt._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorId: doctorUser._id,
      doctorProfileId: String(primaryDocProfile._id),
      doctorName: doctorUser.name,
      symptoms: "Mild fever and seasonal fatigue for 2 days",
      diagnosis: "Viral Upper Respiratory Tract Infection",
      clinicalNotes: "Hydration advised; monitor temperature every 6 hours.",
      medicines: billedMeds,
      followUpDate: tomorrowSlot.replace(/_/g, "-"),
    });

    await Bill.create({
      appointmentId: billedAppt._id,
      consultationId: billedConsult._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorId: String(primaryDocProfile._id),
      doctorName: doctorUser.name,
      consultationFee: docFee,
      medicines: billedMedItems,
      medicineTotal: medTotal1,
      subtotal: subtotal1,
      gstRate: 0.05,
      gstAmount: gst1,
      grandTotal: grandTotal1,
      totalAmount: grandTotal1,
      status: "Paid",
      paymentMode: "UPI",
      paidAt: new Date(),
      createdBy: receptionUser?._id || adminUser?._id,
    });

    // Stage 3: Completed visit awaiting Receptionist Generate Itemized Bill
    const completedAppt = await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: todaySlot,
      slotTime: "10:00 AM",
      userData: userClean,
      docData: docClean,
      patientUhid: patientUser.uhid,
      cabinCode: primaryDocProfile.cabinCode,
      amount: docFee,
      date: today.getTime() - 3600000,
      status: "Completed",
      checkedIn: true,
      checkedInAt: new Date(),
      payment: false,
      isCompleted: true,
    });

    await Consultation.create({
      appointmentId: completedAppt._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorId: doctorUser._id,
      doctorProfileId: String(primaryDocProfile._id),
      doctorName: doctorUser.name,
      symptoms: "Throat irritation and mild cough",
      diagnosis: "Acute Pharyngitis",
      clinicalNotes: "Warm saline gargles twice daily.",
      medicines: [
        {
          name: "Amoxicillin 500mg",
          dosage: "1 Capsule TID",
          durationDays: 5,
          unitPrice: 120,
          quantity: 1,
        },
        {
          name: "Cetirizine 10mg",
          dosage: "1 Tablet HS",
          durationDays: 5,
          unitPrice: 40,
          quantity: 1,
        },
      ],
    });

    // Stage 2: Checked-In visit under second doctor (Dr Meera Nair / CAB-102)
    const secondDoc = allDoctors[1];
    if (secondDoc && inpatient1) {
      const secClean = secondDoc.toObject();
      delete secClean.password;
      delete secClean.slots_booked;
      await appointmentModel.create({
        patientId: inpatient1._id,
        userId: String(inpatient1._id),
        docId: String(secondDoc._id),
        slotDate: todaySlot,
        slotTime: "11:00 AM",
        userData: {
          _id: inpatient1._id,
          name: inpatient1.name,
          email: inpatient1.email,
          phone: inpatient1.phone,
          uhid: inpatient1.uhid,
          dob: inpatient1.dob,
          gender: inpatient1.gender,
          image: inpatient1.image,
          address: inpatient1.address,
        },
        docData: secClean,
        patientUhid: inpatient1.uhid,
        cabinCode: secondDoc.cabinCode,
        amount: Number(secondDoc.fees ?? secondDoc.fee ?? 700),
        date: today.getTime(),
        status: "Checked-In",
        checkedIn: true,
        checkedInAt: new Date(),
        payment: false,
        isCompleted: false,
      });
    }

    // Stage 1: Scheduled visit for Rohan Mehta with Dr Aarav Sharma (CAB-101 Available)
    await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: tomorrowSlot,
      slotTime: "04:00 PM",
      userData: userClean,
      docData: docClean,
      patientUhid: patientUser.uhid,
      cabinCode: primaryDocProfile.cabinCode,
      amount: docFee,
      date: tomorrow.getTime(),
      status: "Scheduled",
      checkedIn: false,
      payment: false,
      isCompleted: false,
    });

    await doctorModel.findByIdAndUpdate(primaryDocProfile._id, {
      slots_booked: {
        [todaySlot]: ["10:00 AM"],
        [tomorrowSlot]: ["04:00 PM"],
      },
    });
  }

  console.log("Seed check complete: default 4-role accounts & facilities ready");
};

export default seedDatabase;
