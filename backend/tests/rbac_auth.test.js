import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import connectDB, { disconnectDB } from "../config/mongodb.js";
import seedDatabase from "../config/seed.js";
import createApp from "../app.js";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";

process.env.USE_IN_MEMORY_DB = "true";
process.env.JWT_SECRET = "test_hms_secret_2026";

let app;
let adminToken;
let doctorToken;
let receptionToken;
let patientToken;
let patient2Token;
let patient1Id;
let patient2Id;
let doctorProfileId;

describe("BBAT104 HMS — 4-Role JWT Auth, Auto-UHID, Frozen RBAC & Poka-Yoke", () => {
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
    doctorProfileId = String(doc._id);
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
      role: "Admin", // Attempted privilege escalation must be ignored
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, "Patient");
    assert.match(res.body.user.uhid, /^UHID-2026-\d{4}$/);
    patient2Token = res.body.token;
    patient2Id = res.body.user.id;

    // Poka-Yoke duplicate phone check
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

  it("enforces Frozen RBAC on /api/consultations (Doctor allowed; Admin, Receptionist, Patient blocked on write)", async () => {
    const payload = {
      patientId: patient1Id,
      diagnosis: "Acute Gastritis",
      clinicalNotes: "Avoid spicy food for 1 week",
      prescriptions: [
        { medicine: "Pantoprazole 40mg", dosage: "1 Tab", frequency: "OD", duration: "5 days" },
      ],
    };

    // Admin explicitly blocked from POST /api/consultations
    const adminPost = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);
    assert.equal(adminPost.status, 403);

    // Receptionist explicitly blocked from clinical diagnosis/prescription endpoints
    const recPost = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send(payload);
    assert.equal(recPost.status, 403);

    const recGet = await request(app)
      .get("/api/consultations")
      .set("Authorization", `Bearer ${receptionToken}`);
    assert.equal(recGet.status, 403);

    // Patient blocked from creating consultation
    const patPost = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${patientToken}`)
      .send(payload);
    assert.equal(patPost.status, 403);

    // Doctor allowed to POST and PUT /api/consultations
    const docPost = await request(app)
      .post("/api/consultations")
      .set("Authorization", `Bearer ${doctorToken}`)
      .send(payload);
    assert.equal(docPost.status, 201);
    const consultationId = docPost.body.consultation._id;

    // Admin explicitly blocked from PUT /api/consultations/:id
    const adminPut = await request(app)
      .put(`/api/consultations/${consultationId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ diagnosis: "Tampered" });
    assert.equal(adminPut.status, 403);

    const docPut = await request(app)
      .put(`/api/consultations/${consultationId}`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ clinicalNotes: "Updated follow-up advice" });
    assert.equal(docPut.status, 200);

    // Patient 1 can view own consultation, Patient 2 is blocked (403)
    const pat1Get = await request(app)
      .get(`/api/consultations/${consultationId}`)
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(pat1Get.status, 200);

    const pat2Get = await request(app)
      .get(`/api/consultations/${consultationId}`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2Get.status, 403);
  });

  it("enforces Frozen RBAC on /api/billing (Doctor explicitly blocked 403; Patient isolated to own bills)", async () => {
    // Doctor blocked from billing
    const docBills = await request(app)
      .get("/api/billing")
      .set("Authorization", `Bearer ${doctorToken}`);
    assert.equal(docBills.status, 403);

    // Receptionist creates a bill for Patient 1
    const recCreate = await request(app)
      .post("/api/billing")
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({
        patientId: patient1Id,
        totalAmount: 750,
        items: [{ description: "Lab Blood Panel", amount: 750 }],
      });
    assert.equal(recCreate.status, 201);
    const billId = recCreate.body.bill._id;

    // Admin can view billing overview
    const adminBills = await request(app)
      .get("/api/billing")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminBills.status, 200);

    // Patient 2 cannot view Patient 1's bill
    const pat2Bill = await request(app)
      .get(`/api/billing/${billId}`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2Bill.status, 403);

    // Patient 1 can view own bill
    const pat1Bill = await request(app)
      .get(`/api/billing/${billId}`)
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(pat1Bill.status, 200);

    // Patient attempting to mark bill as Paid receives 403 Forbidden
    const patPayPut = await request(app)
      .put(`/api/billing/${billId}/pay`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ paymentMethod: "UPI" });
    assert.equal(patPayPut.status, 403);
    assert.match(patPayPut.body.message, /Patients cannot process or mark bills as paid/i);

    const patPayPatch = await request(app)
      .patch(`/api/billing/${billId}/pay`)
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ paymentMethod: "UPI" });
    assert.equal(patPayPatch.status, 403);

    // Doctor attempting to mark bill as Paid receives 403 Forbidden
    const docPay = await request(app)
      .put(`/api/billing/${billId}/pay`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ paymentMethod: "Cash" });
    assert.equal(docPay.status, 403);
    assert.match(docPay.body.message, /Only Receptionist or Admin/i);

    // Receptionist can process payment
    const recPay = await request(app)
      .patch(`/api/billing/${billId}/pay`)
      .set("Authorization", `Bearer ${receptionToken}`)
      .send({ paymentMethod: "UPI" });
    assert.equal(recPay.status, 200);
    assert.equal(recPay.body.bill.status, "Paid");
  });

  it("rejects invalid Poka-Yoke names and phone numbers with 400 Bad Request", async () => {
    // Numeric/special-char name rejected
    const badName = await request(app).post("/api/auth/register").send({
      name: "00001Raghav Jindal",
      email: "badname@hms.com",
      password: "password123",
      phone: "9876543219",
    });
    assert.equal(badName.status, 400);
    assert.equal(badName.body.message, "Name must contain only letters and spaces");

    // 9-digit phone rejected
    const shortPhone = await request(app).post("/api/auth/register").send({
      name: "Raghav Jindal",
      email: "shortphone@hms.com",
      password: "password123",
      phone: "999999999",
    });
    assert.equal(shortPhone.status, 400);
    assert.equal(shortPhone.body.message, "Enter a valid 10-digit mobile number");

    // Repeated dummy 10-digit phone rejected
    const dummyPhone = await request(app).post("/api/auth/register").send({
      name: "Raghav Jindal",
      email: "dummyphone@hms.com",
      password: "password123",
      phone: "9999999999",
    });
    assert.equal(dummyPhone.status, 400);
    assert.equal(dummyPhone.body.message, "Enter a valid 10-digit mobile number");

    // Schema-level Mongoose validation check directly on User model
    await assert.rejects(
      () =>
        User.create({
          name: "00001Raghav Jindal",
          email: "schemabad@hms.com",
          password: "password123",
          phone: "9876543218",
        }),
      (err) => err.name === "ValidationError"
    );
  });

  it("enforces Poka-Yoke double-booking prevention and Patient appointment isolation", async () => {
    const slotDate = "28_12_2026";
    const slotTime = "02:30 PM";

    // Patient 1 books slot
    const book1 = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(book1.status, 201);
    const apptId = book1.body.appointment._id;

    // Patient 2 tries same doctor, same date & slot -> Poka-Yoke 409 Conflict
    const bookConflict = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patient2Token}`)
      .send({ docId: doctorProfileId, slotDate, slotTime });
    assert.equal(bookConflict.status, 409);

    // Past date booking rejected with 400 Bad Request
    const pastBook = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ docId: doctorProfileId, slotDate: "1_1_2020", slotTime: "10:00 AM" });
    assert.equal(pastBook.status, 400);

    // Patient 2 cannot view or cancel Patient 1's appointment (403)
    const pat2View = await request(app)
      .get(`/api/appointments/${apptId}`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2View.status, 403);

    const pat2Cancel = await request(app)
      .patch(`/api/appointments/${apptId}/cancel`)
      .set("Authorization", `Bearer ${patient2Token}`);
    assert.equal(pat2Cancel.status, 403);

    // Patient /my endpoints return only own records
    const patMyAppts = await request(app)
      .get("/api/appointments/my")
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(patMyAppts.status, 200);
    assert.ok(patMyAppts.body.appointments.length >= 1);
    assert.ok(
      patMyAppts.body.appointments.every(
        (a) => String(a.patientId || a.userId) === patient1Id
      )
    );

    const patMyRx = await request(app)
      .get("/api/consultations/my")
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(patMyRx.status, 200);

    const patMyBills = await request(app)
      .get("/api/billing/my")
      .set("Authorization", `Bearer ${patientToken}`);
    assert.equal(patMyBills.status, 200);
    assert.ok(
      patMyBills.body.bills.every((b) => String(b.patientId) === patient1Id)
    );

    // Patient cannot create or mutate doctors (403) while GET /api/doctors works (200)
    const docListRes = await request(app).get("/api/doctors");
    assert.equal(docListRes.status, 200);
    const patAddDoc = await request(app)
      .post("/api/doctors")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ name: "Fake Doctor" });
    assert.equal(patAddDoc.status, 403);

    // Patient can update own profile fields but cannot mutate role or uhid (403)
    const profOk = await request(app)
      .put("/api/users/profile")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ age: 28, gender: "Male", address: { line1: "22 Mall Road", line2: "Nainital" } });
    assert.equal(profOk.status, 200);
    assert.equal(profOk.body.user.age, 28);

    const profTamper = await request(app)
      .put("/api/users/profile")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ role: "Admin" });
    assert.equal(profTamper.status, 403);

    // Theme preferences: accept 4 curated presets, reject custom hex or unknown themes (400)
    const validTheme = await request(app)
      .put("/api/auth/preferences")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ darkMode: true, theme: "Emerald Care" });
    assert.equal(validTheme.status, 200);
    assert.equal(validTheme.body.preferences.theme, "Emerald Care");

    const badHexTheme = await request(app)
      .put("/api/auth/preferences")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ theme: "#ff0000" });
    assert.equal(badHexTheme.status, 400);

    const badCustomColor = await request(app)
      .put("/api/auth/preferences")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({ theme: "Clinical Blue", customColor: "#123456" });
    assert.equal(badCustomColor.status, 400);

    // Receptionist can check-in Patient 1's appointment
    const checkInRes = await request(app)
      .put(`/api/appointments/${apptId}/check-in`)
      .set("Authorization", `Bearer ${receptionToken}`);
    assert.equal(checkInRes.status, 200);
    assert.equal(checkInRes.body.appointment.checkedIn, true);
  });
});
