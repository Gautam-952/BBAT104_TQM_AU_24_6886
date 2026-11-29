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
    const admin = await User.findOne({ email: "admin@hms.com" });
    const doctor = await User.findOne({ email: "doctor@hms.com" });
    const reception = await User.findOne({ email: "reception@hms.com" });
    const patient = await User.findOne({ email: "patient@hms.com" });

    assert.equal(admin?.role, "Admin");
    assert.equal(admin?.uhid, undefined);
    assert.equal(doctor?.role, "Doctor");
    assert.equal(doctor?.uhid, undefined);
    assert.equal(reception?.role, "Receptionist");
    assert.equal(reception?.uhid, undefined);
    assert.equal(patient?.role, "Patient");
    assert.match(patient?.uhid || "", /^UHID-2026-\d{4}$/);

    const doc = await doctorModel.findOne({ email: "doctor@hms.com" });
    assert.ok(doc, "Seeded doctor profile must exist");
    assert.equal(doc.fees, 600);
    doctorProfileId = String(doc._id);

    const existingBill = await Bill.findOne({ patientId: patient._id });
    assert.ok(existingBill, "Seeded itemized bill must exist");
    assert.equal(existingBill.consultationFee, 600);
    seededBillId = String(existingBill._id);
  });

  it("logs in all 4 seeded demo accounts and verifies GET /api/auth/me", async () => {
    const logins = [
      ["admin@hms.com", "admin123", "Admin"],
      ["doctor@hms.com", "doctor123", "Doctor"],
      ["reception@hms.com", "reception123", "Receptionist"],
      ["patient@hms.com", "patient123", "Patient"],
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

    // Step 1: Patient books appointment (Scheduled, NO bill created yet)
    const bookRes = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.body.appointment.status, "Scheduled");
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

    // Step 2: Receptionist checks in patient (Scheduled -> Checked-In)
    const checkInRes = await request(app)
      .patch(`/api/appointments/${apptId}/checkin`)
      .set("Authorization", `Bearer ${receptionToken}`);
    assert.equal(checkInRes.status, 200);
    assert.equal(checkInRes.body.appointment.status, "Checked-In");

    // Step 3: Doctor submits consultation & structured medicines (Checked-In -> Completed)
    const consultPayload = {
      appointmentId: apptId,
      patientId: patient1Id,
      diagnosis: "Acute Bronchitis",
      clinicalNotes: "Rest and fluids",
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

    // Step 4: Receptionist generates auto-calculated bill (600 + 220 = 820, GST 5% = 41, Total = 861)
    const genBill = await request(app)
      .post(`/api/billing/generate/${apptId}`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ consultationFee: 1 }); // Attempted override must be ignored
    assert.equal(genBill.status, 201);
    const bill = genBill.body.bill;
    assert.equal(bill.consultationFee, 600);
    assert.equal(bill.medicineTotal, 220);
    assert.equal(bill.subtotal, 820);
    assert.equal(bill.gstAmount, 41);
    assert.equal(bill.grandTotal, 861);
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

    // Step 5: Receptionist marks bill Paid
    const recPay = await request(app)
      .patch(`/api/billing/${bill._id}/pay`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMode: "UPI" });
    assert.equal(recPay.status, 200);
    assert.equal(recPay.body.bill.status, "Paid");
    assert.equal(recPay.body.bill.paymentMode, "UPI");
    assert.ok(recPay.body.bill.paidAt);

    const billedAppt = await appointmentModel.findById(apptId).lean();
    assert.equal(billedAppt.payment, true);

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
});
