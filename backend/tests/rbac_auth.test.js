import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import connectDB, { disconnectDB } from "../config/mongodb.js";
import seedDatabase from "../config/seed.js";
import createApp from "../app.js";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";
import appointmentModel from "../model/appointmentModel.js";
import Bill from "../models/Bill.js";
import Facility from "../models/Facility.js";
import AuditLog from "../models/AuditLog.js";

process.env.USE_IN_MEMORY_DB = "true";
process.env.JWT_SECRET = "test_hms_secret_2026";

let app;
let adminToken;
let doctorToken;
let receptionToken;
let patientToken;
let patient2Token;
let patient1Id;
let doctorProfileId;
let seededBillId;

describe("BBAT104 HMS — 4-Role JWT Auth, Auto-UHID, OPD State Machine & Auto-Billing", () => {
  before(async () => {
    await connectDB();
    await seedDatabase();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it("seeds all 4 default role accounts and auto-generates UHID-2026-XXXX for Patient", async () => {
    const admin = await User.findOne({ email: "admin@arogyacare.org" });
    const doctor = await User.findOne({ email: "doctor@arogyacare.org" });
    const reception = await User.findOne({ email: "reception@arogyacare.org" });
    const patient = await User.findOne({ email: "patient@arogyacare.org" });

    assert.equal(admin?.role, "Admin");
    assert.equal(admin?.uhid, undefined);
    assert.equal(doctor?.role, "Doctor");
    assert.equal(doctor?.uhid, undefined);
    assert.equal(reception?.role, "Receptionist");
    assert.equal(reception?.uhid, undefined);
    assert.equal(patient?.role, "Patient");
    assert.match(patient?.uhid || "", /^UHID-2026-\d{4}$/);

    const doc = await doctorModel.findOne({ email: "doctor@arogyacare.org" });
    assert.ok(doc, "Seeded doctor profile must exist");
    assert.equal(doc.fees, 600);
    doctorProfileId = String(doc._id);

    const existingBill = await Bill.findOne({ patientId: patient._id });
    assert.ok(existingBill, "Seeded itemized bill must exist");
    assert.equal(existingBill.consultationFee, 600);
    seededBillId = String(existingBill._id);

    const cabins = await Facility.find({ category: "Doctor Cabin" });
    const beds = await Facility.find({ category: "Ward Bed" });
    const adminCabins = await Facility.find({ category: "Admin Cabin" });
    const doctorProfilesCount = await doctorModel.countDocuments();
    const doctorUsersCount = await User.countDocuments({ role: "Doctor" });
    const patientsCount = await User.countDocuments({ role: "Patient" });
    assert.equal(doctorProfilesCount, 6);
    assert.equal(doctorUsersCount, 6);
    assert.equal(patientsCount, 18);
    assert.equal(cabins.length, 6);
    assert.equal(beds.length, 8);
    assert.equal(adminCabins.length, 2);
    assert.equal(beds.filter((b) => b.status === "Occupied").length, 2);
    assert.equal(cabins.filter((c) => c.status === "Occupied").length, 1);
  });

  it("logs in all 4 seeded demo accounts and verifies GET /api/auth/me", async () => {
    const logins = [
      ["admin@arogyacare.org", "admin123", "Admin"],
      ["doctor@arogyacare.org", "doctor123", "Doctor"],
      ["reception@arogyacare.org", "reception123", "Receptionist"],
      ["patient@arogyacare.org", "patient123", "Patient"],
    ];

    for (const [email, password, expectedRole] of logins) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email, password });

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.user.role, expectedRole);
      assert.ok(res.body.token);

      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      assert.equal(decoded.role, expectedRole);
      assert.equal(decoded.name, res.body.user.name);

      const meRes = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${res.body.token}`);
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.user.email, email);

      if (expectedRole === "Admin") adminToken = res.body.token;
      if (expectedRole === "Doctor") doctorToken = res.body.token;
      if (expectedRole === "Receptionist") receptionToken = res.body.token;
      if (expectedRole === "Patient") {
        patientToken = res.body.token;
        patient1Id = res.body.user.id;
      }
    }
  });

  it("verifies dynamic 34-day seed timeline (Nov 29, 2026 - Jan 1, 2027), zero slot/bed collisions, and exact bill math", async () => {
    const appts = await appointmentModel.find({}).lean();
    assert.ok(appts.length >= 65 && appts.length <= 115, `Unexpected seeded appt count: ${appts.length}`);

    const parseSlotDateKey = (k) => {
      const [dd, mm, yyyy] = k.split("_").map(Number);
      return new Date(Date.UTC(yyyy, mm - 1, dd));
    };

    const startUtc = Date.UTC(2026, 10, 29); // Nov 29, 2026
    const endUtc = Date.UTC(2027, 0, 1);    // Jan 1, 2027
    const dayCounts = new Map();
    const docSlotKeys = new Set();

    for (const appt of appts) {
      const d = parseSlotDateKey(appt.slotDate);
      assert.ok(d.getTime() >= startUtc && d.getTime() <= endUtc, `Out of window slotDate: ${appt.slotDate}`);
      dayCounts.set(appt.slotDate, (dayCounts.get(appt.slotDate) || 0) + 1);

      const composite = `${appt.docId}__${appt.slotDate}__${appt.slotTime}`;
      assert.equal(docSlotKeys.has(composite), false, `Slot collision detected: ${composite}`);
      docSlotKeys.add(composite);

      if (appt.checkedInAt && appt.bookedAt) {
        assert.ok(new Date(appt.checkedInAt) >= new Date(appt.bookedAt), "checkedInAt must follow bookedAt");
      }
      if (appt.completedAt && appt.checkedInAt) {
        assert.ok(new Date(appt.completedAt) >= new Date(appt.checkedInAt), "completedAt must follow checkedInAt");
      }
      if (appt.billedAt && appt.completedAt) {
        assert.ok(new Date(appt.billedAt) >= new Date(appt.completedAt), "billedAt must follow completedAt");
      }
    }

    assert.equal(dayCounts.size, 34, "Every day in Nov 29, 2026 - Jan 1, 2027 must have seeded appointments");
    for (const [dayKey, cnt] of dayCounts.entries()) {
      if (dayKey !== "29_11_2026") {
        assert.ok(cnt >= 1 && cnt <= 3, `Expected 1-3 appointments on ${dayKey}, found ${cnt}`);
      } else {
        assert.ok(cnt >= 1, `Expected seeded workflow states on ${dayKey}`);
      }
    }

    // Verify slots_booked on Doctor documents matches active seeded appointments
    const docs = await doctorModel.find({}).lean();
    for (const doc of docs) {
      const bookedMap = doc.slots_booked || {};
      for (const [dateKey, times] of Object.entries(bookedMap)) {
        for (const t of times) {
          assert.ok(docSlotKeys.has(`${doc._id}__${dateKey}__${t}`), `Orphan slots_booked entry ${doc._id} ${dateKey} ${t}`);
        }
      }
    }

    // Verify exact GST billing math & timestamps on seeded bills
    const bills = await Bill.find({}).lean();
    assert.ok(bills.length >= 3);
    for (const b of bills) {
      const medTotal = (b.medicines || []).reduce((s, m) => s + Number(m.unitPrice) * Number(m.quantity), 0);
      const bedTotal = Number(b.bedDays || 0) * Number(b.bedDailyRate || 0);
      const expectedSubtotal = Number(b.consultationFee) + medTotal + bedTotal;
      const expectedGst = Math.round(expectedSubtotal * Number(b.gstRate || 0.05));
      const expectedGrand = expectedSubtotal + expectedGst;

      assert.equal(b.medicineTotal, medTotal);
      assert.equal(b.bedCharges, bedTotal);
      assert.equal(b.subtotal, expectedSubtotal);
      assert.equal(b.gstAmount, expectedGst);
      assert.equal(b.grandTotal, expectedGrand);
      assert.equal(b.totalAmount, expectedGrand);
      if (b.status === "Paid") {
        assert.ok(b.paidAt && new Date(b.paidAt) >= new Date(b.generatedAt));
      }
    }

    // Verify Facility occupancy synchronization (Checked-In -> Occupied Cabin CAB-102, Admitted -> Occupied Beds GEN-01 & ICU-01)
    const cabins = await Facility.find({ category: "Doctor Cabin" }).lean();
    const occupiedCabins = cabins.filter((c) => c.status === "Occupied");
    assert.equal(occupiedCabins.length, 1);
    assert.equal(occupiedCabins[0].unitCode, "CAB-102");

    const beds = await Facility.find({ category: "Ward Bed" }).lean();
    const occupiedBeds = beds.filter((b) => b.status === "Occupied").map((b) => b.unitCode).sort();
    assert.deepEqual(occupiedBeds, ["GEN-01", "ICU-01"]);

    // Verify AuditLog seeded entries exist for lifecycle actions
    const auditLogs = await AuditLog.find({}).lean();
    const seededActions = new Set(auditLogs.map((l) => l.action));
    assert.ok(seededActions.has("PATIENT_REGISTERED"));
    assert.ok(seededActions.has("APPOINTMENT_CHECKED_IN"));
    assert.ok(seededActions.has("CONSULTATION_COMPLETED"));
    assert.ok(seededActions.has("BILL_GENERATED"));
    assert.ok(seededActions.has("BILL_MARKED_PAID"));
  });

  it("public POST /api/auth/register strictly defaults to Patient, generates UHID, and blocks duplicate phone", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Second Patient",
      email: "patient2@hms.com",
      password: "password123",
      phone: "9911223344",
      role: "Admin",
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, "Patient");
    assert.match(res.body.user.uhid, /^UHID-2026-\d{4}$/);
    patient2Token = res.body.token;

    const dupPhoneRes = await request(app).post("/api/auth/register").send({
      name: "Duplicate Phone User",
      email: "patient3@hms.com",
      password: "password123",
      phone: "9911223344",
    });
    assert.equal(dupPhoneRes.status, 409);
    assert.equal(dupPhoneRes.body.success, false);
  });

  it("enforces Admin-only user management (Doctor/Receptionist/Patient receive 403)", async () => {
    for (const token of [doctorToken, receptionToken, patientToken]) {
      const res = await request(app)
        .get("/api/users")
        .set("Authorization", `Bearer ${token}`);
      assert.equal(res.status, 403);
    }

    const adminCreate = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Night Receptionist",
        email: "night.reception@hms.com",
        password: "password123",
        role: "Receptionist",
        phone: "9988776655",
      });
    assert.equal(adminCreate.status, 201);
    assert.equal(adminCreate.body.user.role, "Receptionist");
  });

  it("enforces complete 5-step OPD workflow & auto-calculated billing (600 + medicines + 5% GST)", async () => {
    const slotDate = "29_12_2026";
    const slotTime = "03:00 PM";

    // Step 1: Patient books appointment (Scheduled, cabinCode attached, NO bill yet)
    const bookRes = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.body.appointment.status, "Scheduled");
    assert.equal(bookRes.body.appointment.cabinCode, "CAB-101");
    assert.equal(bookRes.body.appointment.amount, 600);
    const apptId = bookRes.body.appointment._id;

    // Out-of-order guard: Doctor cannot submit consultation before Check-In (400)
    const earlyConsult = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({
        appointmentId: apptId,
        diagnosis: "Early Consult Attempt",
      });
    assert.equal(earlyConsult.status, 400);

    // Out-of-order guard: Receptionist cannot generate bill before Completed (400)
    const earlyBill = await request(app)
      .post(`/api/billing/generate/${apptId}`)
      .set("Authorization", `Bearer ${receptionToken}`);
    assert.equal(earlyBill.status, 400);

    // Step 2: Receptionist checks in patient (Scheduled -> Checked-In, CAB-101 -> Occupied)
    const checkInRes = await request(app)
      .patch(`/api/appointments/${apptId}/checkin`)
      .set("Authorization", `Bearer ${receptionToken}`);
    assert.equal(checkInRes.status, 200);
    assert.equal(checkInRes.body.appointment.status, "Checked-In");
    const cabinDuringVisit = await Facility.findOne({ unitCode: "CAB-101" });
    assert.equal(cabinDuringVisit.status, "Occupied");

    // Step 3: Doctor submits consultation & structured medicines + admissionRecommended
    const consultPayload = {
      appointmentId: apptId,
      patientId: patient1Id,
      diagnosis: "Acute Bronchitis",
      clinicalNotes: "Rest and fluids",
      admissionRecommended: true,
      recommendedWard: "General Ward",
      medicines: [
        {
          name: "Paracetamol 500mg",
          dosage: "1 Tab BID",
          durationDays: 3,
          unitPrice: 50,
          quantity: 2,
        },
        {
          name: "Amoxicillin 500mg",
          dosage: "1 Cap TID",
          durationDays: 5,
          unitPrice: 120,
          quantity: 1,
        },
      ],
    };

    // Admin, Receptionist, and Patient blocked from POST /api/consultations (403)
    assert.equal(
      (
        await request(app)
          .post("/api/consultations")
          .set("Authorization", `Bearer ${adminToken}`)
          .send(consultPayload)
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .post("/api/consultations")
          .set("Authorization", `Bearer ${receptionToken}`)
          .send(consultPayload)
      ).status,
      403
    );
    assert.equal(
      (
        await request(app)
          .post("/api/consultations")
          .set("Authorization", `Bearer ${patientToken}`)
          .send(consultPayload)
      ).status,
      403
    );

    const docConsult = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${doctorToken}`)
      .send(consultPayload);
    assert.equal(docConsult.status, 201);
    assert.equal(docConsult.body.consultation.medicineSubtotal, 220);
    assert.equal(docConsult.body.appointment.status, "Completed");
    assert.equal(
      docConsult.body.appointment.admissionStatus,
      "Pending Bed Allocation"
    );

    // Doctor Cabin automatically freed back to Available
    const cabinAfterConsult = await Facility.findOne({ unitCode: "CAB-101" });
    assert.equal(cabinAfterConsult.status, "Available");

    // Poka-Yoke: Allocating an already-occupied Ward Bed (GEN-01) returns 409 Conflict
    const occupiedBed = await Facility.findOne({ unitCode: "GEN-01" });
    const conflictBedRes = await request(app)
      .post(`/api/facilities/beds/${occupiedBed._id}/allocate`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId: patient1Id, appointmentId: apptId });
    assert.equal(conflictBedRes.status, 409);

    // Receptionist allocates Available Ward Bed (GEN-02 @ ₹1200/day)
    const freeBed = await Facility.findOne({ unitCode: "GEN-02" });
    const allocBedRes = await request(app)
      .post(`/api/facilities/beds/${freeBed._id}/allocate`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ patientId: patient1Id, appointmentId: apptId });
    assert.equal(allocBedRes.status, 200);
    assert.equal(allocBedRes.body.bed.status, "Occupied");
    assert.equal(allocBedRes.body.appointment.assignedBedCode, "GEN-02");
    assert.equal(allocBedRes.body.appointment.admissionStatus, "Admitted");

    // Step 4: Receptionist generates auto-calculated bill (600 + 220 + 1200 = 2020, GST 5% = 101, Total = 2121)
    const genBill = await request(app)
      .post(`/api/billing/generate/${apptId}`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ consultationFee: 1 }); // Attempted override must be ignored
    assert.equal(genBill.status, 201);
    const bill = genBill.body.bill;
    assert.equal(bill.consultationFee, 600);
    assert.equal(bill.medicineTotal, 220);
    assert.equal(bill.bedCode, "GEN-02");
    assert.equal(bill.bedDays, 1);
    assert.equal(bill.bedCharges, 1200);
    assert.equal(bill.subtotal, 2020);
    assert.equal(bill.gstAmount, 101);
    assert.equal(bill.grandTotal, 2121);
    assert.equal(bill.status, "Pending");
    assert.equal(genBill.body.appointment.status, "Billed");

    // Patient & Doctor blocked from marking bill Paid (403)
    const patPay = await request(app)
      .patch(`/api/billing/${bill._id}/pay`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ paymentMode: "UPI" });
    assert.equal(patPay.status, 403);
    assert.match(patPay.body.message, /Patients cannot process or mark bills as paid/i);

    const docPay = await request(app)
      .patch(`/api/billing/${bill._id}/pay`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ paymentMode: "Cash" });
    assert.equal(docPay.status, 403);

    // Step 5: Receptionist marks bill Paid -> automatically discharges bed GEN-02 back to Available
    const recPay = await request(app)
      .patch(`/api/billing/${bill._id}/pay`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMode: "UPI" });
    assert.equal(recPay.status, 200);
    assert.equal(recPay.body.bill.status, "Paid");
    assert.equal(recPay.body.bill.paymentMode, "UPI");
    assert.ok(recPay.body.bill.paidAt);

    const bedAfterPay = await Facility.findOne({ unitCode: "GEN-02" });
    assert.equal(bedAfterPay.status, "Available");
    assert.equal(bedAfterPay.occupantPatientId, null);

    const billedAppt = await appointmentModel.findById(apptId).lean();
    assert.equal(billedAppt.payment, true);
    assert.equal(billedAppt.admissionStatus, "Discharged");

    // Receptionist blocked from creating facility units or staff accounts (403)
    const recCreateFac = await request(app)
      .post("/api/facilities")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ unitCode: "GEN-99", category: "Ward Bed", wardType: "General Ward" });
    assert.equal(recCreateFac.status, 403);

    // Doctor calling POST /api/billing/generate/:id or POST /api/users returns 403
    const docGenBill = await request(app)
      .post(`/api/billing/generate/${apptId}`)
      .set("Authorization", `Bearer ${doctorToken}`);
    assert.equal(docGenBill.status, 403);

    const docCreateUser = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({
        name: "Unauthorized Staff",
        email: "unauth@hms.com",
        password: "password123",
        role: "Receptionist",
        phone: "9876543299",
      });
    assert.equal(docCreateUser.status, 403);

    // Doctor A isolation: cannot query Doctor B's appointments or submit consultation for Doctor B's Checked-In visit
    const docB = await doctorModel.findOne({ email: "meera.nair@arogyacare.org" });
    const docBAppt = await appointmentModel.findOne({ docId: String(docB._id), status: "Checked-In" });
    assert.ok(docBAppt, "Seeded Doctor B Checked-In appointment must exist");

    const docAReadDocB = await request(app)
      .get("/api/appointments/doctor")
      .query({ doctorId: String(docB._id) })
      .set("Authorization", `Bearer ${doctorToken}`);
    assert.equal(docAReadDocB.status, 403);

    const docAConsultDocB = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({
        appointmentId: String(docBAppt._id),
        diagnosis: "Cross-doctor hijack attempt",
      });
    assert.equal(docAConsultDocB.status, 403);

    // Doctor A can read own patient's clinical history (200), blocked for unassigned patient (403)
    const ownHistory = await request(app)
      .get(`/api/patients/${patient1Id}/history`)
      .set("Authorization", `Bearer ${doctorToken}`);
    assert.equal(ownHistory.status, 200);
    assert.ok(ownHistory.body.consultations.length >= 1);

    const unassignedPat = await User.findOne({ email: "arjun.rawat@arogyacare.org" });
    const otherHistory = await request(app)
      .get(`/api/patients/${unassignedPat._id}/history`)
      .set("Authorization", `Bearer ${doctorToken}`);
    assert.equal(otherHistory.status, 403);

    // Admin validation: reject numeric name ("Dr123") and 9-digit phone ("999999999") with 400
    const adminBadName = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dr123",
        email: "bad.doc@hms.com",
        password: "password123",
        role: "Doctor",
        phone: "9876543288",
      });
    assert.equal(adminBadName.status, 400);

    const adminBadPhone = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dr Rajesh Verma",
        email: "bad.phone.doc@hms.com",
        password: "password123",
        role: "Doctor",
        phone: "999999999",
      });
    assert.equal(adminBadPhone.status, 400);

    // Admin creating valid Doctor auto-assigns a unique Doctor Cabin (CAB-106)
    const adminGoodDoc = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dr Rajesh Verma",
        email: "rajesh.verma@hms.com",
        password: "password123",
        role: "Doctor",
        phone: "9876543288",
        speciality: "Neurologist",
      });
    assert.equal(adminGoodDoc.status, 201);
    const createdDocProfile = await doctorModel.findById(
      adminGoodDoc.body.user.doctorId
    );
    assert.match(createdDocProfile.cabinCode, /^CAB-\d+$/);

    // Admin Dashboard KPIs include wardBreakdown and facility occupancy
    const adminDash = await request(app)
      .get("/api/dashboard/admin")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminDash.status, 200);
    assert.ok(Array.isArray(adminDash.body.kpis.wardBreakdown));

    // Patient CANNOT cancel a Checked-In / Completed / Billed appointment (400)
    const cancelBilled = await request(app)
      .patch(`/api/appointments/${apptId}/cancel`)
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(cancelBilled.status, 400);
    assert.match(
      cancelBilled.body.message,
      /Cannot cancel an appointment after check-in or consultation/i
    );

    // Patient /my timeline includes linked consultation & bill
    const myAppts = await request(app)
      .get("/api/appointments/my")
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(myAppts.status, 200);
    const matched = myAppts.body.appointments.find(
      (a) => String(a._id) === String(apptId)
    );
    assert.ok(matched?.consultation, "Timeline should include consultation");
    assert.ok(matched?.bill, "Timeline should include itemized bill");
  });

  it("enforces Frozen RBAC on /api/billing & Patient isolation", async () => {
    const docBills = await request(app)
      .get("/api/billing")
      .set("Authorization", `Bearer ${doctorToken}`);
    assert.equal(docBills.status, 403);

    const pat2Bill = await request(app)
      .get(`/api/billing/${seededBillId}`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2Bill.status, 403);

    const pat1Bills = await request(app)
      .get("/api/billing/my")
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(pat1Bills.status, 200);
    assert.ok(
      pat1Bills.body.bills.every((b) => String(b.patientId) === patient1Id)
    );
  });

  it("rejects invalid Poka-Yoke names and phone numbers with 400 Bad Request", async () => {
    const badName = await request(app).post("/api/auth/register").send({
      name: "00001Raghav Jindal",
      email: "badname@hms.com",
      password: "password123",
      phone: "9876543219",
    });
    assert.equal(badName.status, 400);
    assert.equal(
      badName.body.message,
      "Name must contain only letters and spaces"
    );

    const shortPhone = await request(app).post("/api/auth/register").send({
      name: "Raghav Jindal",
      email: "shortphone@hms.com",
      password: "password123",
      phone: "999999999",
    });
    assert.equal(shortPhone.status, 400);
    assert.equal(
      shortPhone.body.message,
      "Enter a valid 10-digit mobile number"
    );

    const dummyPhone = await request(app).post("/api/auth/register").send({
      name: "Raghav Jindal",
      email: "dummyphone@hms.com",
      password: "password123",
      phone: "9999999999",
    });
    assert.equal(dummyPhone.status, 400);
    assert.equal(
      dummyPhone.body.message,
      "Enter a valid 10-digit mobile number"
    );
  });

  it("enforces Poka-Yoke double-booking, past-date rejection, Patient isolation & curated themes", async () => {
    const slotDate = "28_12_2026";
    const slotTime = "02:30 PM";

    const book1 = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(book1.status, 201);
    const apptId = book1.body.appointment._id;

    const bookConflict = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patient2Token}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(bookConflict.status, 409);

    // Privacy-safe booked-slots endpoint returns taken slots with zero PII
    const bookedSlotsRes = await request(app)
      .get("/api/appointments/booked-slots")
      .query({ doctorId: doctorProfileId, date: slotDate });
    assert.equal(bookedSlotsRes.status, 200);
    assert.ok(bookedSlotsRes.body.bookedSlots.includes(slotTime));
    assert.equal(JSON.stringify(bookedSlotsRes.body).includes("patient"), false);
    assert.equal(JSON.stringify(bookedSlotsRes.body).includes("Rohan"), false);

    // Patient CAN cancel own Scheduled appointment (200), then slot is released
    const patCancelScheduled = await request(app)
      .patch(`/api/appointments/${apptId}/cancel`)
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(patCancelScheduled.status, 200);
    assert.equal(patCancelScheduled.body.appointment.status, "Cancelled");

    const bookedAfterCancel = await request(app)
      .get("/api/appointments/booked-slots")
      .query({ doctorId: doctorProfileId, date: slotDate });
    assert.equal(bookedAfterCancel.body.bookedSlots.includes(slotTime), false);

    // Re-book for remaining isolation tests
    const rebook = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(rebook.status, 201);
    const activeApptId = rebook.body.appointment._id;

    // Receptionist checks in activeApptId -> Patient can no longer cancel Checked-In visit (400)
    await request(app)
      .patch(`/api/appointments/${activeApptId}/checkin`)
      .set("Authorization", `Bearer ${receptionToken}`);
    const patCancelCheckedIn = await request(app)
      .patch(`/api/appointments/${activeApptId}/cancel`)
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(patCancelCheckedIn.status, 400);
    assert.match(
      patCancelCheckedIn.body.message,
      /Cannot cancel an appointment after check-in or consultation/i
    );

    const pastBook = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate: "1_1_2020", slotTime: "10:00 AM" });
    assert.equal(pastBook.status, 400);

    const pat2View = await request(app)
      .get(`/api/appointments/${apptId}`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2View.status, 403);

    const pat2Cancel = await request(app)
      .patch(`/api/appointments/${apptId}/cancel`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2Cancel.status, 403);

    const docListRes = await request(app).get("/api/doctors");
    assert.equal(docListRes.status, 200);
    const patAddDoc = await request(app)
      .post("/api/doctors")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ name: "Fake Doctor" });
    assert.equal(patAddDoc.status, 403);

    const profTamper = await request(app)
      .put("/api/users/profile")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ role: "Admin" });
    assert.equal(profTamper.status, 403);

    const validTheme = await request(app)
      .put("/api/auth/preferences")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ darkMode: true, theme: "Emerald Care" });
    assert.equal(validTheme.status, 200);

    const badHexTheme = await request(app)
      .put("/api/auth/preferences")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ theme: "#ff0000" });
    assert.equal(badHexTheme.status, 400);
  });

  it("exposes newly Admin-created Doctors with Cabin to Patient GET /api/doctors and enables immediate booking", async () => {
    // 1. Admin creates a new Doctor via POST /api/doctors with assigned Doctor Cabin CAB-110
    const addDocRes = await request(app)
      .post("/api/doctors")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dr Siddharth Sen",
        email: "siddharth.sen@hms.com",
        password: "doctor123",
        speciality: "Cardiologist",
        fee: 850,
        cabinCode: "CAB-110",
      });
    assert.equal(addDocRes.status, 201);
    const createdDoc = addDocRes.body.doctor;
    assert.ok(createdDoc?._id);
    assert.equal(createdDoc.available, true);
    assert.equal(createdDoc.cabinCode, "CAB-110");
    assert.equal(createdDoc.fees, 850);

    // 2. Calling GET /api/doctors as Patient immediately returns the new Doctor
    const patDoctorsRes = await request(app)
      .get("/api/doctors")
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(patDoctorsRes.status, 200);
    const matched = (patDoctorsRes.body.doctors || []).find(
      (d) => String(d._id) === String(createdDoc._id)
    );
    assert.ok(matched, "Newly created doctor must appear in GET /api/doctors");
    assert.equal(matched.available, true);
    assert.equal(matched.cabinCode, "CAB-110");
    assert.equal(matched.fees, 850);

    // Also verify case-insensitive specialty filtering works
    const filteredRes = await request(app)
      .get("/api/doctors")
      .set("Authorization", `Bearer ${patientToken}`)
      .query({ speciality: "cardiologist" });
    assert.equal(filteredRes.status, 200);
    assert.ok(
      filteredRes.body.doctors.some(
        (d) => String(d._id) === String(createdDoc._id)
      )
    );

    // 3. Patient can immediately book an appointment slot with that new Doctor
    const bookNewDocRes = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({
        docId: createdDoc._id,
        slotDate: "29_12_2026",
        slotTime: "11:00 AM",
      });
    assert.equal(bookNewDocRes.status, 201);
    assert.equal(bookNewDocRes.body.appointment.status, "Scheduled");
    assert.equal(bookNewDocRes.body.appointment.cabinCode, "CAB-110");
  });

  it("supports public /api/doctors, guest booking auto-registration (isNewUser=true/false), and Poka-Yoke guards", async () => {
    // 1. Unauthenticated GET /api/doctors & booked-slots return 200 OK
    const publicDocsRes = await request(app).get("/api/doctors");
    assert.equal(publicDocsRes.status, 200);
    assert.ok(Array.isArray(publicDocsRes.body.doctors) && publicDocsRes.body.doctors.length > 0);

    const publicSlotsRes = await request(app)
      .get("/api/appointments/booked-slots")
      .query({ doctorId: doctorProfileId, date: "30_12_2026" });
    assert.equal(publicSlotsRes.status, 200);

    // 2. Invalid name or phone rejected with 400 Bad Request
    const badGuestName = await request(app)
      .post("/api/appointments/public-book")
      .send({
        doctorId: doctorProfileId,
        slotDate: "30_12_2026",
        slotTime: "10:00 AM",
        patientName: "001Guest",
        phone: "9811223344",
        email: "guest1@hms.com",
      });
    assert.equal(badGuestName.status, 400);

    const badGuestPhone = await request(app)
      .post("/api/appointments/public-book")
      .send({
        doctorId: doctorProfileId,
        slotDate: "30_12_2026",
        slotTime: "10:00 AM",
        patientName: "Kavya Nair",
        phone: "12345",
        email: "kavya.nair@hms.com",
      });
    assert.equal(badGuestPhone.status, 400);

    // 3. Valid new guest booking auto-registers Patient (UHID-2026-XXXX) & returns tempPassword + JWT
    const guestBook1 = await request(app)
      .post("/api/appointments/public-book")
      .send({
        doctorId: doctorProfileId,
        slotDate: "30_12_2026",
        slotTime: "10:00 AM",
        patientName: "Kavya Nair",
        phone: "9811223344",
        email: "kavya.nair@hms.com",
      });
    assert.equal(guestBook1.status, 201);
    assert.equal(guestBook1.body.isNewUser, true);
    assert.match(guestBook1.body.uhid, /^UHID-2026-\d{4}$/);
    assert.equal(guestBook1.body.tempPassword, "Welcome@123");
    assert.ok(guestBook1.body.token);
    assert.equal(guestBook1.body.user.role, "Patient");
    assert.equal(guestBook1.body.appointment.status, "Scheduled");
    assert.equal(guestBook1.body.appointment.patientUhid, guestBook1.body.uhid);

    // 4. Double-booking same slot returns 409 Conflict
    const doubleBookGuest = await request(app)
      .post("/api/appointments/public-book")
      .send({
        doctorId: doctorProfileId,
        slotDate: "30_12_2026",
        slotTime: "10:00 AM",
        patientName: "Another Patient",
        phone: "9811223355",
        email: "another@hms.com",
      });
    assert.equal(doubleBookGuest.status, 409);

    // 5. Booking another slot with same phone/email links existing UHID (isNewUser=false) without duplicate User
    const guestBook2 = await request(app)
      .post("/api/appointments/public-book")
      .send({
        doctorId: doctorProfileId,
        slotDate: "30_12_2026",
        slotTime: "10:30 AM",
        patientName: "Kavya Nair",
        phone: "9811223344",
        email: "kavya.nair@hms.com",
      });
    assert.equal(guestBook2.status, 201);
    assert.equal(guestBook2.body.isNewUser, false);
    assert.equal(guestBook2.body.uhid, guestBook1.body.uhid);
    assert.equal(guestBook2.body.tempPassword, undefined);

    const userCount = await User.countDocuments({ phone: "9811223344" });
    assert.equal(userCount, 1);
  });

  it("maintains single source of truth across GET /api/doctors, GET /api/users?role=Doctor, Doctor Cabins & Dashboard KPIs", async () => {
    const [docsRes, docUsersRes, facRes, adminDashRes] = await Promise.all([
      request(app).get("/api/doctors"),
      request(app)
        .get("/api/users")
        .query({ role: "Doctor" })
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/facilities")
        .query({ category: "Doctor Cabin" })
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/dashboard/admin")
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    assert.equal(docsRes.status, 200);
    assert.equal(docUsersRes.status, 200);
    assert.equal(facRes.status, 200);
    assert.equal(adminDashRes.status, 200);

    const beforeCount = docsRes.body.doctors.length;
    assert.ok(beforeCount >= 6);
    assert.equal(docUsersRes.body.users.length, beforeCount);
    assert.equal(facRes.body.units.length, beforeCount);
    assert.equal(adminDashRes.body.kpis.doctors, beforeCount);

    // Every doctor in BOTH endpoints carries cabinCode, speciality, fees, email, phone & available
    for (const d of docsRes.body.doctors) {
      assert.ok(d.cabinCode);
      assert.ok(d.speciality);
      assert.ok(typeof d.fees === "number");
      assert.ok(d.email);
      assert.equal(typeof d.available, "boolean");
    }
    for (const u of docUsersRes.body.users) {
      assert.ok(u.cabinCode);
      assert.ok(u.speciality);
      assert.ok(typeof u.fees === "number");
      assert.ok(u.email);
      assert.equal(typeof u.available, "boolean");
    }

    // Admin adds another Doctor via POST /api/doctors -> all 4 views increment by +1 immediately
    const addNextDoc = await request(app)
      .post("/api/doctors")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dr Tanvi Kulkarni",
        email: "tanvi.kulkarni@hms.com",
        password: "doctor123",
        phone: "9876543999",
        speciality: "Orthopedist",
        fee: 800,
      });
    assert.equal(addNextDoc.status, 201);

    const [docsAfter, docUsersAfter, facAfter, dashAfter] = await Promise.all([
      request(app).get("/api/doctors"),
      request(app)
        .get("/api/users")
        .query({ role: "Doctor" })
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/facilities")
        .query({ category: "Doctor Cabin" })
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/dashboard/admin")
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    assert.equal(docsAfter.body.doctors.length, beforeCount + 1);
    assert.equal(docUsersAfter.body.users.length, beforeCount + 1);
    assert.equal(facAfter.body.units.length, beforeCount + 1);
    assert.equal(dashAfter.body.kpis.doctors, beforeCount + 1);

    // Atomic delete via DELETE /api/users/:id removes User + Doctor + Cabin
    const createdDocUser = docUsersAfter.body.users.find(
      (u) => u.email === "tanvi.kulkarni@hms.com"
    );
    assert.ok(createdDocUser?._id);
    const delRes = await request(app)
      .delete(`/api/users/${createdDocUser._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(delRes.status, 200);

    const [docsFinal, docUsersFinal, facFinal] = await Promise.all([
      request(app).get("/api/doctors"),
      request(app)
        .get("/api/users")
        .query({ role: "Doctor" })
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/facilities")
        .query({ category: "Doctor Cabin" })
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    assert.equal(docsFinal.body.doctors.length, beforeCount);
    assert.equal(docUsersFinal.body.users.length, beforeCount);
    assert.equal(facFinal.body.units.length, beforeCount);
  });

  it("computes timestamp-driven Operational KPIs (/api/dashboard/kpis) & enforces Admin-only immutable AuditLog", async () => {
    const kpiRes = await request(app)
      .get("/api/dashboard/kpis")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(kpiRes.status, 200);
    const k = kpiRes.body.kpis;
    assert.equal(typeof k.avgOpdWaitingTimeMinutes, "number");
    assert.equal(k.opdWaitingTargetMinutes, 15);
    assert.ok(["On Target", "Breach"].includes(k.opdWaitingStatus));
    assert.ok(k.opdWaitingSamples >= 2);
    assert.equal(typeof k.avgBillingTatMinutes, "number");
    assert.equal(k.billingTatTargetMinutes, 10);
    assert.ok(["On Target", "Breach"].includes(k.billingTatStatus));
    assert.ok(k.billingTatSamples >= 1);
    assert.equal(typeof k.doctorCabinUtilizationPct, "number");
    assert.equal(typeof k.wardBedUtilizationPct, "number");

    // Admin can fetch GET /api/audit-logs and sees real transition history
    const adminAuditRes = await request(app)
      .get("/api/audit-logs")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminAuditRes.status, 200);
    const actions = new Set((adminAuditRes.body.logs || []).map((l) => l.action));
    for (const expectedAction of [
      "GUEST_BOOKED",
      "PATIENT_REGISTERED",
      "APPOINTMENT_CHECKED_IN",
      "CONSULTATION_COMPLETED",
      "BILL_GENERATED",
      "BILL_MARKED_PAID",
      "DOCTOR_PROVISIONED",
    ]) {
      assert.ok(actions.has(expectedAction), `Missing audit action ${expectedAction}`);
    }

    // Patient, Receptionist, and Doctor receive 403 Forbidden on /api/audit-logs
    for (const nonAdminToken of [patientToken, receptionToken, doctorToken]) {
      const denied = await request(app)
        .get("/api/audit-logs")
        .set("Authorization", `Bearer ${nonAdminToken}`);
      assert.equal(denied.status, 403);
    }

    // Immutability guard blocks updates/deletes on AuditLog
    const sampleLog = adminAuditRes.body.logs[0];
    await assert.rejects(
      () => AuditLog.updateOne({ _id: sampleLog._id }, { $set: { action: "TAMPERED" } }),
      /immutable/i
    );
    await assert.rejects(
      () => AuditLog.deleteOne({ _id: sampleLog._id }),
      /immutable/i
    );
  });
});
