import "dotenv/config";
import path from "path";
import { pathToFileURL } from "url";
import mongoose from "mongoose";
import connectDB, { disconnectDB } from "./mongodb.js";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Consultation, { MEDICINE_CATALOG } from "../models/Consultation.js";
import Bill from "../models/Bill.js";
import Facility from "../models/Facility.js";
import AuditLog from "../models/AuditLog.js";

const THEME_PRESETS_LIST = [
  "Clinical Blue",
  "Emerald Care",
  "High Contrast",
  "Warm Neutral",
];

const makeDoctorAvatar = (initials, bg = "#dbeafe", fg = "#1d4ed8") =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="${bg}"/><circle cx="80" cy="58" r="28" fill="${fg}" opacity="0.2"/><text x="80" y="68" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="bold" fill="${fg}">${initials}</text><path d="M36 144c6-28 24-44 44-44s38 16 44 44" fill="${fg}" opacity="0.25"/></svg>`
  );

const formatSlotDate = (dateObj) =>
  `${dateObj.getDate()}_${dateObj.getMonth() + 1}_${dateObj.getFullYear()}`;

/**
 * Exact replica of billingController.computeItemizedBreakdown financial math.
 */
function calculateItemizedBillTotals({
  consultationFee,
  medicines = [],
  bedDays = 0,
  bedDailyRate = 0,
  gstRate = 0.05,
}) {
  const billedMeds = medicines.map((m) => {
    const unitPrice = Math.max(0, Number(m.unitPrice || 0));
    const quantity = Math.max(1, Number(m.quantity || 1));
    return {
      name: m.name,
      dosage: m.dosage || "",
      durationDays: Number(m.durationDays || 1),
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
    };
  });
  const medicineTotal = billedMeds.reduce((sum, m) => sum + m.lineTotal, 0);
  const bedCharges = bedDays * bedDailyRate;
  const subtotal = consultationFee + medicineTotal + bedCharges;
  const gstAmount = Math.round(subtotal * gstRate);
  const grandTotal = subtotal + gstAmount;

  return {
    billedMeds,
    medicineTotal,
    bedCharges,
    subtotal,
    gstRate,
    gstAmount,
    grandTotal,
  };
}

/**
 * Idempotent 1-to-1 reconciliation across Doctor, User (role='Doctor'), and Doctor Cabin.
 */
async function reconcileDoctorsUsersCabins() {
  const existingDoctors = await doctorModel.find({});
  for (const doc of existingDoctors) {
    let linkedUser =
      (doc.userId && (await User.findById(doc.userId))) ||
      (await User.findOne({ email: String(doc.email).toLowerCase() })) ||
      (await User.findOne({ doctorId: doc._id, role: "Doctor" }));

    if (!linkedUser) {
      let phoneSeq = 9876543300;
      while (await User.exists({ phone: String(phoneSeq) })) {
        phoneSeq++;
      }
      linkedUser = await User.create({
        name: doc.name,
        email: String(doc.email).toLowerCase(),
        password: "doctor123",
        role: "Doctor",
        phone: doc.phone || String(phoneSeq),
        doctorId: doc._id,
      });
    } else if (
      linkedUser.role === "Doctor" &&
      String(linkedUser.doctorId || "") !== String(doc._id)
    ) {
      linkedUser.doctorId = doc._id;
      await linkedUser.save();
    }

    let cabin = await Facility.findOne({
      category: "Doctor Cabin",
      assignedDoctorId: doc._id,
    });
    if (!cabin) {
      let code = doc.cabinCode ? String(doc.cabinCode).trim().toUpperCase() : "";
      if (!code || (await Facility.exists({ unitCode: code }))) {
        let seq = 101;
        while (await Facility.exists({ unitCode: `CAB-${seq}` })) {
          seq++;
        }
        code = `CAB-${seq}`;
      }
      cabin = await Facility.create({
        unitCode: code,
        label: `${doc.speciality || "OPD"} Cabin`,
        category: "Doctor Cabin",
        wardType: "OPD",
        dailyRate: 0,
        status: "Available",
        assignedDoctorId: doc._id,
      });
    }

    const needUpdate =
      String(doc.userId || "") !== String(linkedUser._id) ||
      doc.cabinCode !== cabin.unitCode ||
      (!doc.phone && linkedUser.phone);
    if (needUpdate) {
      doc.userId = linkedUser._id;
      doc.cabinCode = cabin.unitCode;
      if (!doc.phone && linkedUser.phone) doc.phone = linkedUser.phone;
      await doc.save();
    }
  }

  const doctorUsers = await User.find({ role: "Doctor" });
  for (const dUser of doctorUsers) {
    let docProf =
      (dUser.doctorId && (await doctorModel.findById(dUser.doctorId))) ||
      (await doctorModel.findOne({ email: dUser.email }));

    if (!docProf) {
      let seq = 101;
      while (await Facility.exists({ unitCode: `CAB-${seq}` })) {
        seq++;
      }
      const code = `CAB-${seq}`;
      docProf = await doctorModel.create({
        name: dUser.name,
        email: dUser.email,
        password: "linked-user-account",
        image: makeDoctorAvatar("DR"),
        speciality: "General Physician",
        degree: "MBBS, MD",
        experience: "5 Years",
        about: "Experienced clinical specialist at ArogyaCare HMS.",
        available: true,
        fee: 600,
        fees: 600,
        cabinCode: code,
        userId: dUser._id,
        phone: dUser.phone || "",
        address: {
          line1: `${code}, OPD Wing`,
          line2: "ArogyaCare Medical Center",
        },
        date: Date.now(),
        slots_booked: {},
      });
      await Facility.create({
        unitCode: code,
        label: "General Physician Cabin",
        category: "Doctor Cabin",
        wardType: "OPD",
        dailyRate: 0,
        status: "Available",
        assignedDoctorId: docProf._id,
      });
    }
    if (String(dUser.doctorId || "") !== String(docProf._id)) {
      dUser.doctorId = docProf._id;
      await dUser.save();
    }
    if (String(docProf.userId || "") !== String(dUser._id)) {
      docProf.userId = dUser._id;
      if (!docProf.phone && dUser.phone) docProf.phone = dUser.phone;
      await docProf.save();
    }
  }
}

export const seedDatabase = async () => {
  // 1. Canonical 6 Doctors (Single Source of Truth: User <-> Doctor <-> Doctor Cabin)
  const canonicalDoctors = [
    {
      name: "Dr Aarav Sharma",
      email: "doctor@arogyacare.org",
      phone: "9876543211",
      image: makeDoctorAvatar("AS", "#dbeafe", "#1d4ed8"),
      speciality: "General Physician",
      degree: "MBBS, MD",
      experience: "8 Years",
      about:
        "Senior General Physician specializing in internal medicine, preventive care, and chronic disease management.",
      fee: 600,
      cabinCode: "CAB-101",
      address: { line1: "CAB-101, OPD Wing A", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Meera Nair",
      email: "meera.nair@arogyacare.org",
      phone: "9876543221",
      image: makeDoctorAvatar("MN", "#dcfce7", "#15803d"),
      speciality: "Gynecologist",
      degree: "MBBS, MS (OBG)",
      experience: "10 Years",
      about: "Specialist in women's health, maternal care, and diagnostics.",
      fee: 700,
      cabinCode: "CAB-102",
      address: { line1: "CAB-102, OPD Wing B", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Vikram Joshi",
      email: "vikram.joshi@arogyacare.org",
      phone: "9876543222",
      image: makeDoctorAvatar("VJ", "#fef3c7", "#b45309"),
      speciality: "Neurologist",
      degree: "MBBS, DM (Neurology)",
      experience: "12 Years",
      about: "Focused on migraine, stroke prevention, and neuro-rehabilitation.",
      fee: 900,
      cabinCode: "CAB-103",
      address: { line1: "CAB-103, Neuro Care Block", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Ananya Rao",
      email: "ananya.rao@arogyacare.org",
      phone: "9876543223",
      image: makeDoctorAvatar("AR", "#fce7f3", "#be185d"),
      speciality: "Dermatologist",
      degree: "MBBS, MD (Dermatology)",
      experience: "6 Years",
      about: "Clinical and cosmetic dermatology specialist.",
      fee: 600,
      cabinCode: "CAB-104",
      address: { line1: "CAB-104, Skin & Care Wing", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Kabir Patel",
      email: "kabir.patel@arogyacare.org",
      phone: "9876543224",
      image: makeDoctorAvatar("KP", "#ede9fe", "#6d28d9"),
      speciality: "Pediatricians",
      degree: "MBBS, MD (Pediatrics)",
      experience: "9 Years",
      about: "Compassionate pediatric and adolescent care physician.",
      fee: 550,
      cabinCode: "CAB-105",
      address: { line1: "CAB-105, Child Care Wing", line2: "ArogyaCare Medical Center" },
    },
    {
      name: "Dr Rohan Verma",
      email: "rohan.verma@arogyacare.org",
      phone: "9876543225",
      image: makeDoctorAvatar("RV", "#cffafe", "#0e7490"),
      speciality: "Gastroenterologist",
      degree: "MBBS, DM (Gastroenterology)",
      experience: "11 Years",
      about: "Digestive health, hepatology, and diagnostic endoscopy specialist.",
      fee: 750,
      cabinCode: "CAB-106",
      address: { line1: "CAB-106, Gastro Care Wing", line2: "ArogyaCare Medical Center" },
    },
  ];

  const allDoctors = [];
  for (const doc of canonicalDoctors) {
    let existingDoc = await doctorModel.findOne({ email: doc.email });
    if (!existingDoc) {
      existingDoc = await doctorModel.create({
        ...doc,
        password: "seeded-doctor-profile",
        available: true,
        fees: doc.fee,
        date: Date.now(),
        slots_booked: {},
      });
    }
    allDoctors.push(existingDoc);
  }
  const primaryDocProfile = allDoctors[0];

  // 2. Seed Staff (Admin, Receptionist, 6 Doctors) + 18 Synthetic Patients (all strict alphabetic & Indian 10-digit phones)
  const patientRoster = [
    { name: "Rohan Mehta", email: "patient@arogyacare.org", phone: "9876543213", age: 28, gender: "Male", dob: "1998-05-14", bloodGroup: "O+", city: "14 Civil Lines, Nainital" },
    { name: "Sneha Kapoor", email: "sneha.kapoor@arogyacare.org", phone: "9876543214", age: 34, gender: "Female", dob: "1992-08-21", bloodGroup: "A+", city: "88 Mall Road, Nainital" },
    { name: "Arjun Rawat", email: "arjun.rawat@arogyacare.org", phone: "9876543215", age: 45, gender: "Male", dob: "1981-02-10", bloodGroup: "B+", city: "21 Kaladhungi Road, Haldwani" },
    { name: "Neha Deshmukh", email: "neha.deshmukh@arogyacare.org", phone: "9876543216", age: 31, gender: "Female", dob: "1995-03-19", bloodGroup: "AB+", city: "19 Tallital, Nainital" },
    { name: "Siddharth Bansal", email: "siddharth.bansal@arogyacare.org", phone: "9876543217", age: 39, gender: "Male", dob: "1987-11-04", bloodGroup: "O-", city: "42 Tikonia, Haldwani" },
    { name: "Pooja Iyer", email: "pooja.iyer@arogyacare.org", phone: "9876543218", age: 26, gender: "Female", dob: "2000-07-12", bloodGroup: "B+", city: "5 Mallital Lane, Nainital" },
    { name: "Aditya Menon", email: "aditya.menon@arogyacare.org", phone: "9876543219", age: 52, gender: "Male", dob: "1974-09-25", bloodGroup: "A-", city: "63 Bhotia Parao, Haldwani" },
    { name: "Kavita Joshi", email: "kavita.joshi@arogyacare.org", phone: "9876543230", age: 41, gender: "Female", dob: "1985-01-30", bloodGroup: "O+", city: "11 Bhimtal Road, Nainital" },
    { name: "Manish Tiwari", email: "manish.tiwari@arogyacare.org", phone: "9876543231", age: 33, gender: "Male", dob: "1993-04-17", bloodGroup: "B-", city: "77 Rampur Road, Haldwani" },
    { name: "Divya Saxena", email: "divya.saxena@arogyacare.org", phone: "9876543232", age: 29, gender: "Female", dob: "1997-12-08", bloodGroup: "A+", city: "24 Kathgodam, Haldwani" },
    { name: "Harshvardhan Negi", email: "harsh.negi@arogyacare.org", phone: "9876543233", age: 48, gender: "Male", dob: "1978-06-22", bloodGroup: "AB-", city: "31 Snow View, Nainital" },
    { name: "Ishita Chatterjee", email: "ishita.chatterjee@arogyacare.org", phone: "9876543234", age: 24, gender: "Female", dob: "2002-10-15", bloodGroup: "O+", city: "9 Ayarpatta, Nainital" },
    { name: "Karan Malhotra", email: "karan.malhotra@arogyacare.org", phone: "9876543235", age: 37, gender: "Male", dob: "1989-08-03", bloodGroup: "B+", city: "50 Heera Nagar, Haldwani" },
    { name: "Nandini Pillai", email: "nandini.pillai@arogyacare.org", phone: "9876543236", age: 60, gender: "Female", dob: "1966-05-27", bloodGroup: "A+", city: "12 Almora Road, Nainital" },
    { name: "Pranav Kulkarni", email: "pranav.kulkarni@arogyacare.org", phone: "9876543237", age: 35, gender: "Male", dob: "1991-09-14", bloodGroup: "O+", city: "68 Mukhani, Haldwani" },
    { name: "Ritika Sengupta", email: "ritika.sengupta@arogyacare.org", phone: "9876543238", age: 27, gender: "Female", dob: "1999-02-28", bloodGroup: "AB+", city: "4B Sukhatal, Nainital" },
    { name: "Saurabh Bhatia", email: "saurabh.bhatia@arogyacare.org", phone: "9876543239", age: 44, gender: "Male", dob: "1982-11-11", bloodGroup: "B+", city: "81 Unchapul, Haldwani" },
    { name: "Tara Bhandari", email: "tara.bhandari@arogyacare.org", phone: "9876543240", age: 55, gender: "Female", dob: "1971-07-06", bloodGroup: "O-", city: "16 Bhowali, Nainital" },
  ];

  const staffUsers = [
    {
      name: "Hospital Admin",
      email: "admin@arogyacare.org",
      password: process.env.ADMIN_PASSWORD || "admin123",
      role: "Admin",
      phone: "9876543210",
      preferences: { darkMode: false, theme: "Clinical Blue" },
    },
    ...allDoctors.map((doc, idx) => ({
      name: doc.name,
      email: doc.email,
      password: "doctor123",
      role: "Doctor",
      phone: canonicalDoctors[idx].phone,
      doctorId: doc._id,
      preferences: {
        darkMode: false,
        theme: THEME_PRESETS_LIST[idx % THEME_PRESETS_LIST.length],
      },
    })),
    {
      name: "Priya Verma",
      email: "reception@arogyacare.org",
      password: "reception123",
      role: "Receptionist",
      phone: "9876543212",
      preferences: { darkMode: false, theme: "Emerald Care" },
    },
  ];

  const defaultUsers = [
    ...staffUsers,
    ...patientRoster.map((p, idx) => ({
      name: p.name,
      email: p.email,
      password: "patient123",
      role: "Patient",
      phone: p.phone,
      age: p.age,
      gender: p.gender,
      dob: p.dob,
      bloodGroup: p.bloodGroup,
      address: { line1: p.city, line2: "Uttarakhand" },
      preferences: {
        darkMode: false,
        theme: THEME_PRESETS_LIST[idx % THEME_PRESETS_LIST.length],
      },
    })),
  ];

  const seededUsers = {};
  const auditQueue = [];
  const baseAuditAnchor = new Date(2026, 10, 29, 8, 0, 0, 0).getTime();

  for (let i = 0; i < defaultUsers.length; i++) {
    const u = defaultUsers[i];
    let existing = await User.findOne({ email: u.email });
    if (!existing) {
      existing = await User.create(u);
      if (u.role === "Patient" && (await AuditLog.countDocuments()) === 0) {
        auditQueue.push({
          actorId: existing._id,
          actorRole: "Receptionist",
          actorName: "Priya Verma",
          action: "PATIENT_REGISTERED",
          entityType: "User",
          entityId: String(existing._id),
          details: { uhid: existing.uhid, name: existing.name },
          timestamp: new Date(baseAuditAnchor + i * 30000),
        });
      }
    } else if (u.role === "Doctor" && !existing.doctorId) {
      existing.doctorId = u.doctorId;
      await existing.save();
    }
    if (u.role === "Doctor" && u.doctorId) {
      await doctorModel.findByIdAndUpdate(u.doctorId, {
        userId: existing._id,
        phone: existing.phone || u.phone || "",
      });
    }
    seededUsers[u.email] = existing;
  }

  const adminUser = seededUsers["admin@arogyacare.org"];
  const doctorUser = seededUsers["doctor@arogyacare.org"];
  const receptionUser = seededUsers["reception@arogyacare.org"];
  const patientUser = seededUsers["patient@arogyacare.org"];
  const inpatientSneha = seededUsers["sneha.kapoor@arogyacare.org"];
  const inpatientNeha = seededUsers["neha.deshmukh@arogyacare.org"];
  const inpatientArjun = seededUsers["arjun.rawat@arogyacare.org"];
  const patientPool = patientRoster.map((p) => seededUsers[p.email]);

  // 3. Seed Facilities (6 Doctor Cabins, 2 Admin Cabins, 8 Ward Beds)
  if ((await Facility.countDocuments()) === 0) {
    for (let i = 0; i < allDoctors.length; i++) {
      const d = allDoctors[i];
      const code = d.cabinCode || `CAB-${101 + i}`;
      await Facility.create({
        unitCode: code,
        label: `${d.speciality} OPD Cabin`,
        category: "Doctor Cabin",
        wardType: "OPD",
        dailyRate: 0,
        // CAB-102 is actively Occupied by Sneha Kapoor's Checked-In visit today; others Available
        status: i === 1 ? "Occupied" : "Available",
        assignedDoctorId: d._id,
        occupantPatientId: i === 1 ? inpatientSneha?._id || null : null,
        assignedAt: i === 1 ? new Date() : null,
      });
    }

    await Facility.create([
      {
        unitCode: "ADM-01",
        label: "Medical Director",
        category: "Admin Cabin",
        wardType: "Administration",
        dailyRate: 0,
        status: "Occupied",
        assignedAt: new Date(),
      },
      {
        unitCode: "ADM-02",
        label: "TQM & Quality Audit Office",
        category: "Admin Cabin",
        wardType: "Administration",
        dailyRate: 0,
        status: "Available",
      },
    ]);

    await Facility.create([
      {
        unitCode: "GEN-01",
        label: "General Ward Bed 01",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Occupied",
        occupantPatientId: inpatientNeha?._id || null,
        assignedAt: new Date(Date.now() - 3600000),
      },
      {
        unitCode: "GEN-02",
        label: "General Ward Bed 02",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Available",
      },
      {
        unitCode: "GEN-03",
        label: "General Ward Bed 03",
        category: "Ward Bed",
        wardType: "General Ward",
        dailyRate: 1200,
        status: "Available",
      },
      {
        unitCode: "SEM-01",
        label: "Semi-Private Room 01",
        category: "Ward Bed",
        wardType: "Semi-Private",
        dailyRate: 2500,
        status: "Available",
      },
      {
        unitCode: "SEM-02",
        label: "Semi-Private Room 02",
        category: "Ward Bed",
        wardType: "Semi-Private",
        dailyRate: 2500,
        status: "Available",
      },
      {
        unitCode: "ICU-01",
        label: "ICU Bed 01",
        category: "Ward Bed",
        wardType: "ICU",
        dailyRate: 5000,
        status: "Occupied",
        occupantPatientId: inpatientArjun?._id || null,
        assignedAt: new Date(Date.now() - 7200000),
      },
      {
        unitCode: "ICU-02",
        label: "ICU Bed 02",
        category: "Ward Bed",
        wardType: "ICU",
        dailyRate: 5000,
        status: "Available",
      },
      {
        unitCode: "ICU-03",
        label: "ICU Bed 03",
        category: "Ward Bed",
        wardType: "ICU",
        dailyRate: 5000,
        status: "Available",
      },
    ]);
  }

  // 4. Dynamic Rule-Driven Timeline Generator (2026-11-29 through 2027-01-01 = 34 Days)
  if ((await appointmentModel.countDocuments()) === 0) {
    const startDate = new Date(2026, 10, 29, 9, 0, 0, 0); // 2026-11-29
    const totalDays = 34; // Ends 2027-01-01 inclusive
    const timeSlotPool = [
      "09:30 AM",
      "10:00 AM",
      "10:30 AM",
      "11:00 AM",
      "11:30 AM",
      "12:00 PM",
      "01:00 PM",
      "02:00 PM",
      "04:00 PM",
      "04:30 PM",
      "05:00 PM",
      "05:30 PM",
    ];
    const diagnosesPool = [
      {
        symptoms: "Mild fever and seasonal fatigue for 2 days",
        diagnosis: "Viral Upper Respiratory Tract Infection",
        notes: "Hydration advised; monitor temperature every 6 hours.",
        meds: [MEDICINE_CATALOG[0], MEDICINE_CATALOG[3]],
      },
      {
        symptoms: "Throat irritation and dry cough",
        diagnosis: "Acute Pharyngitis",
        notes: "Warm saline gargles twice daily.",
        meds: [MEDICINE_CATALOG[1], MEDICINE_CATALOG[2]],
      },
      {
        symptoms: "Intermittent epigastric discomfort post meals",
        diagnosis: "Acute Gastritis",
        notes: "Avoid spicy food; take medication before breakfast.",
        meds: [MEDICINE_CATALOG[3], MEDICINE_CATALOG[4]],
      },
      {
        symptoms: "Recurrent tension headache and sleep deficit",
        diagnosis: "Episodic Tension Headache",
        notes: "Ergonomic screen breaks and hydration.",
        meds: [MEDICINE_CATALOG[0], MEDICINE_CATALOG[4]],
      },
    ];

    const usedSlots = new Set(); // Zero-collision guard: `${docId}|${slotDate}|${slotTime}`
    const slotsBookedMap = new Map(
      allDoctors.map((d) => [String(d._id), {}])
    );

    const sanitizeDocSnap = (doc) => {
      const clean = doc.toObject();
      delete clean.password;
      delete clean.slots_booked;
      clean.fees = Number(doc.fees ?? doc.fee ?? 600);
      clean.fee = clean.fees;
      return clean;
    };

    const sanitizePatSnap = (user) => {
      const clean = user.toObject();
      delete clean.password;
      return clean;
    };

    const reserveSlot = (docIdStr, slotDate, slotTime) => {
      const key = `${docIdStr}|${slotDate}|${slotTime}`;
      if (usedSlots.has(key)) return false;
      usedSlots.add(key);
      const mapObj = slotsBookedMap.get(docIdStr) || {};
      mapObj[slotDate] = [...(mapObj[slotDate] || []), slotTime];
      slotsBookedMap.set(docIdStr, mapObj);
      return true;
    };

    const pickFreeSlot = (docIdStr, slotDate, seedIndex) => {
      for (let offset = 0; offset < timeSlotPool.length; offset++) {
        const candidate =
          timeSlotPool[(seedIndex + offset) % timeSlotPool.length];
        if (!usedSlots.has(`${docIdStr}|${slotDate}|${candidate}`)) {
          reserveSlot(docIdStr, slotDate, candidate);
          return candidate;
        }
      }
      return null;
    };

    const createCompletedLifecycle = async ({
      patient,
      doc,
      slotDate,
      slotTime,
      baseMs,
      waitMins,
      billingTatMins,
      diagObj,
      markPaid = true,
      wardBed = null,
      bedDays = 0,
    }) => {
      const bookedAt = new Date(baseMs - 40 * 60000);
      const checkedInAt = new Date(baseMs - (waitMins + billingTatMins + 4) * 60000);
      const completedAt = new Date(checkedInAt.getTime() + waitMins * 60000);
      const billedAt = new Date(completedAt.getTime() + 2 * 60000);
      const paidAt = markPaid
        ? new Date(billedAt.getTime() + billingTatMins * 60000)
        : null;

      const docFee = Number(doc.fees ?? doc.fee ?? 600);
      const calc = calculateItemizedBillTotals({
        consultationFee: docFee,
        medicines: diagObj.meds,
        bedDays,
        bedDailyRate: wardBed ? Number(wardBed.dailyRate) : 0,
        gstRate: 0.05,
      });

      const appt = await appointmentModel.create({
        patientId: patient._id,
        userId: String(patient._id),
        docId: String(doc._id),
        slotDate,
        slotTime,
        userData: sanitizePatSnap(patient),
        docData: sanitizeDocSnap(doc),
        patientUhid: patient.uhid,
        cabinCode: doc.cabinCode,
        amount: calc.grandTotal,
        date: baseMs,
        status: "Billed",
        checkedIn: true,
        bookedAt,
        checkedInAt,
        completedAt,
        billedAt,
        isCompleted: true,
        payment: markPaid,
        admissionStatus: wardBed
          ? markPaid
            ? "Discharged"
            : "Admitted"
          : "None",
        assignedBedId: wardBed?._id || null,
        assignedBedCode: wardBed?.unitCode || "",
      });

      const consult = await Consultation.create({
        appointmentId: appt._id,
        patientId: patient._id,
        patientName: patient.name,
        patientUhid: patient.uhid,
        doctorId: doc.userId || doctorUser._id,
        doctorProfileId: String(doc._id),
        doctorName: doc.name,
        symptoms: diagObj.symptoms,
        diagnosis: diagObj.diagnosis,
        clinicalNotes: diagObj.notes,
        medicines: diagObj.meds,
        admissionRecommended: Boolean(wardBed),
        recommendedWard: wardBed ? wardBed.wardType : null,
      });

      const bill = await Bill.create({
        appointmentId: appt._id,
        consultationId: consult._id,
        patientId: patient._id,
        patientName: patient.name,
        patientUhid: patient.uhid,
        doctorId: String(doc._id),
        doctorName: doc.name,
        consultationFee: docFee,
        medicines: calc.billedMeds,
        medicineTotal: calc.medicineTotal,
        bedCode: wardBed?.unitCode || "",
        bedWardType: wardBed?.wardType || "",
        bedDays,
        bedDailyRate: wardBed ? Number(wardBed.dailyRate) : 0,
        bedCharges: calc.bedCharges,
        subtotal: calc.subtotal,
        gstRate: calc.gstRate,
        gstAmount: calc.gstAmount,
        grandTotal: calc.grandTotal,
        totalAmount: calc.grandTotal,
        status: markPaid ? "Paid" : "Pending",
        paymentMode: markPaid ? "UPI" : null,
        generatedAt: billedAt,
        paidAt,
        createdBy: receptionUser?._id || adminUser?._id,
      });

      if (wardBed && !markPaid) {
        wardBed.occupantAppointmentId = appt._id;
        await wardBed.save();
      }

      const docLoginUser = seededUsers[doc.email] || doctorUser;
      auditQueue.push(
        {
          actorId: patient._id,
          actorRole: "Patient",
          actorName: patient.name,
          action: "APPOINTMENT_BOOKED",
          entityType: "Appointment",
          entityId: String(appt._id),
          details: { patientUhid: patient.uhid, doctorName: doc.name, slotDate, slotTime },
          timestamp: bookedAt,
        },
        {
          actorId: receptionUser?._id,
          actorRole: "Receptionist",
          actorName: receptionUser?.name || "Priya Verma",
          action: "APPOINTMENT_CHECKED_IN",
          entityType: "Appointment",
          entityId: String(appt._id),
          details: { cabinCode: doc.cabinCode, patientUhid: patient.uhid },
          timestamp: checkedInAt,
        },
        {
          actorId: docLoginUser?._id,
          actorRole: "Doctor",
          actorName: doc.name,
          action: "CONSULTATION_COMPLETED",
          entityType: "Consultation",
          entityId: String(consult._id),
          details: { appointmentId: String(appt._id), diagnosis: consult.diagnosis },
          timestamp: completedAt,
        }
      );

      if (wardBed) {
        auditQueue.push({
          actorId: receptionUser?._id,
          actorRole: "Receptionist",
          actorName: receptionUser?.name || "Priya Verma",
          action: "BED_ALLOCATED",
          entityType: "Facility",
          entityId: String(wardBed._id),
          details: { bedCode: wardBed.unitCode, patientUhid: patient.uhid },
          timestamp: new Date(completedAt.getTime() + 60000),
        });
      }

      auditQueue.push({
        actorId: receptionUser?._id,
        actorRole: "Receptionist",
        actorName: receptionUser?.name || "Priya Verma",
        action: "BILL_GENERATED",
        entityType: "Bill",
        entityId: String(bill._id),
        details: { billNumber: bill.billNumber, grandTotal: bill.grandTotal },
        timestamp: billedAt,
      });

      if (markPaid) {
        auditQueue.push({
          actorId: receptionUser?._id,
          actorRole: "Receptionist",
          actorName: receptionUser?.name || "Priya Verma",
          action: "BILL_MARKED_PAID",
          entityType: "Bill",
          entityId: String(bill._id),
          details: { billNumber: bill.billNumber, paymentMode: "UPI" },
          timestamp: paidAt,
        });
      }
    };

    // Day 0 = 2026-11-29 (Live Operational Snapshot covering all 5 workflow states)
    const todaySlot = formatSlotDate(startDate); // 29_11_2026
    const todayBaseMs = startDate.getTime();

    // (a) Full Completed & Paid OPD Visit (Rohan Mehta with Dr Aarav Sharma — 11m wait, 5m TAT)
    reserveSlot(String(primaryDocProfile._id), todaySlot, "09:30 AM");
    await createCompletedLifecycle({
      patient: patientUser,
      doc: primaryDocProfile,
      slotDate: todaySlot,
      slotTime: "09:30 AM",
      baseMs: todayBaseMs,
      waitMins: 11,
      billingTatMins: 5,
      diagObj: diagnosesPool[0],
      markPaid: true,
    });

    // (b) Completed Consultation awaiting Receptionist Bill Generation (Rohan Mehta with Dr Aarav Sharma — 12m wait)
    reserveSlot(String(primaryDocProfile._id), todaySlot, "10:00 AM");
    const completedBooked = new Date(todayBaseMs + 10 * 60000);
    const completedCheckIn = new Date(todayBaseMs + 20 * 60000);
    const completedAtTime = new Date(todayBaseMs + 32 * 60000);
    const completedAppt = await appointmentModel.create({
      patientId: patientUser._id,
      userId: String(patientUser._id),
      docId: String(primaryDocProfile._id),
      slotDate: todaySlot,
      slotTime: "10:00 AM",
      userData: sanitizePatSnap(patientUser),
      docData: sanitizeDocSnap(primaryDocProfile),
      patientUhid: patientUser.uhid,
      cabinCode: primaryDocProfile.cabinCode,
      amount: Number(primaryDocProfile.fees),
      date: completedAtTime.getTime(),
      status: "Completed",
      checkedIn: true,
      bookedAt: completedBooked,
      checkedInAt: completedCheckIn,
      completedAt: completedAtTime,
      payment: false,
      isCompleted: true,
    });
    const completedConsult = await Consultation.create({
      appointmentId: completedAppt._id,
      patientId: patientUser._id,
      patientName: patientUser.name,
      patientUhid: patientUser.uhid,
      doctorId: doctorUser._id,
      doctorProfileId: String(primaryDocProfile._id),
      doctorName: primaryDocProfile.name,
      symptoms: diagnosesPool[1].symptoms,
      diagnosis: diagnosesPool[1].diagnosis,
      clinicalNotes: diagnosesPool[1].notes,
      medicines: diagnosesPool[1].meds,
    });
    auditQueue.push({
      actorId: doctorUser._id,
      actorRole: "Doctor",
      actorName: primaryDocProfile.name,
      action: "CONSULTATION_COMPLETED",
      entityType: "Consultation",
      entityId: String(completedConsult._id),
      details: { appointmentId: String(completedAppt._id), diagnosis: completedConsult.diagnosis },
      timestamp: completedAtTime,
    });

    // (c) Checked-In Visit actively occupying CAB-102 (Sneha Kapoor with Dr Meera Nair)
    const docMeera = allDoctors[1];
    reserveSlot(String(docMeera._id), todaySlot, "11:00 AM");
    const checkedInAppt = await appointmentModel.create({
      patientId: inpatientSneha._id,
      userId: String(inpatientSneha._id),
      docId: String(docMeera._id),
      slotDate: todaySlot,
      slotTime: "11:00 AM",
      userData: sanitizePatSnap(inpatientSneha),
      docData: sanitizeDocSnap(docMeera),
      patientUhid: inpatientSneha.uhid,
      cabinCode: docMeera.cabinCode,
      amount: Number(docMeera.fees),
      date: todayBaseMs + 60 * 60000,
      status: "Checked-In",
      checkedIn: true,
      bookedAt: new Date(todayBaseMs + 35 * 60000),
      checkedInAt: new Date(todayBaseMs + 55 * 60000),
      payment: false,
      isCompleted: false,
    });
    await Facility.updateOne(
      { unitCode: docMeera.cabinCode },
      { $set: { occupantAppointmentId: checkedInAppt._id } }
    );
    auditQueue.push({
      actorId: receptionUser._id,
      actorRole: "Receptionist",
      actorName: receptionUser.name,
      action: "APPOINTMENT_CHECKED_IN",
      entityType: "Appointment",
      entityId: String(checkedInAppt._id),
      details: { cabinCode: docMeera.cabinCode, patientUhid: inpatientSneha.uhid },
      timestamp: checkedInAppt.checkedInAt,
    });

    // (d) Admitted Inpatients occupying Ward Beds GEN-01 (Neha Deshmukh) & ICU-01 (Arjun Rawat — never assigned to Doctor A!) with Pending Bills
    const bedGen01 = await Facility.findOne({ unitCode: "GEN-01" });
    const bedIcu01 = await Facility.findOne({ unitCode: "ICU-01" });
    const docVikram = allDoctors[2];
    const docAnanya = allDoctors[3];

    reserveSlot(String(docAnanya._id), todaySlot, "10:30 AM");
    await createCompletedLifecycle({
      patient: inpatientNeha,
      doc: docAnanya,
      slotDate: todaySlot,
      slotTime: "10:30 AM",
      baseMs: todayBaseMs + 90 * 60000,
      waitMins: 14,
      billingTatMins: 7,
      diagObj: diagnosesPool[2],
      markPaid: false,
      wardBed: bedGen01,
      bedDays: 1,
    });

    reserveSlot(String(docVikram._id), todaySlot, "11:30 AM");
    await createCompletedLifecycle({
      patient: inpatientArjun,
      doc: docVikram,
      slotDate: todaySlot,
      slotTime: "11:30 AM",
      baseMs: todayBaseMs + 120 * 60000,
      waitMins: 10,
      billingTatMins: 8,
      diagObj: diagnosesPool[3],
      markPaid: false,
      wardBed: bedIcu01,
      bedDays: 1,
    });

    // (e) Today's Scheduled Visit ready for Receptionist Check-In (CAB-101 remains Available!)
    const patPooja = seededUsers["pooja.iyer@arogyacare.org"];
    reserveSlot(String(primaryDocProfile._id), todaySlot, "04:30 PM");
    await appointmentModel.create({
      patientId: patPooja._id,
      userId: String(patPooja._id),
      docId: String(primaryDocProfile._id),
      slotDate: todaySlot,
      slotTime: "04:30 PM",
      userData: sanitizePatSnap(patPooja),
      docData: sanitizeDocSnap(primaryDocProfile),
      patientUhid: patPooja.uhid,
      cabinCode: primaryDocProfile.cabinCode,
      amount: Number(primaryDocProfile.fees),
      date: todayBaseMs + 150 * 60000,
      status: "Scheduled",
      bookedAt: new Date(todayBaseMs + 150 * 60000),
    });

    // Days 1..33 (2026-11-30 through 2027-01-01): 1-3 Scheduled appointments/day (plus historical Completed/Paid sample visits on Day 1 morning? No, all future dates must stay Scheduled!)
    let patCursor = 0;
    for (let dayIdx = 1; dayIdx < totalDays; dayIdx++) {
      const currentDay = new Date(startDate);
      currentDay.setDate(startDate.getDate() + dayIdx);
      const slotDate = formatSlotDate(currentDay);
      const dailyCount = (dayIdx % 3) + 1; // deterministic 1..3 appointments/day

      for (let k = 0; k < dailyCount; k++) {
        // Rotate Doctors & Patients, keeping Arjun Rawat out of Doctor A (primaryDocProfile) for strict isolation tests
        let docIdx = (dayIdx + k) % allDoctors.length;
        let patient = patientPool[patCursor % patientPool.length];
        patCursor++;
        if (
          patient.email === "arjun.rawat@arogyacare.org" &&
          docIdx === 0
        ) {
          docIdx = 2; // assign Dr Vikram Joshi instead of Dr Aarav Sharma
        }
        const doc = allDoctors[docIdx];

        // Keep exact test reservation slots free for Dr Aarav Sharma on 28_12_2026 & 29_12_2026 & 30_12_2026
        let slotTime = pickFreeSlot(
          String(doc._id),
          slotDate,
          dayIdx * 3 + k
        );
        if (
          docIdx === 0 &&
          ((slotDate === "28_12_2026" && slotTime === "02:30 PM") ||
            (slotDate === "29_12_2026" && slotTime === "03:00 PM") ||
            (slotDate === "30_12_2026" &&
              (slotTime === "10:00 AM" || slotTime === "10:30 AM")))
        ) {
          slotTime = pickFreeSlot(String(doc._id), slotDate, dayIdx * 3 + k + 5);
        }
        if (!slotTime) continue;

        await appointmentModel.create({
          patientId: patient._id,
          userId: String(patient._id),
          docId: String(doc._id),
          slotDate,
          slotTime,
          userData: sanitizePatSnap(patient),
          docData: sanitizeDocSnap(doc),
          patientUhid: patient.uhid,
          cabinCode: doc.cabinCode,
          amount: Number(doc.fees ?? doc.fee ?? 600),
          date: currentDay.getTime() + k * 1800000,
          status: "Scheduled",
          bookedAt: new Date(todayBaseMs + (dayIdx * 3 + k) * 60000),
        });
      }
    }

    // Persist exact collision-free slots_booked per Doctor
    for (const [docIdStr, slotsObj] of slotsBookedMap.entries()) {
      await doctorModel.findByIdAndUpdate(docIdStr, { slots_booked: slotsObj });
    }

    // Persist synchronized chronological AuditLog entries
    if (auditQueue.length > 0 && (await AuditLog.countDocuments()) === 0) {
      await AuditLog.insertMany(auditQueue);
    }
  }

  // 5. Startup 1-to-1 consistency verification
  await reconcileDoctorsUsersCabins();

  console.log(
    "Seed check complete: default 4-role accounts, 34-day timeline (2026-11-29 to 2027-01-01) & facilities ready"
  );
};

// Allow standalone CLI execution (`node config/seed.js`)
const invokedStandalone =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (invokedStandalone) {
  connectDB()
    .then(() => seedDatabase())
    .then(() => disconnectDB())
    .then(() => {
      console.log("Standalone seed complete.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}

export default seedDatabase;
