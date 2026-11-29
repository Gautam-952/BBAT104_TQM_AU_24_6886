# Software Requirements Specification (SRS) — ArogyaCare HMS
## BBAT104 Fundamentals of Total Quality Management | Quality Goal: **Q03 — Improve Usability**

---

| Attribute | Value |
| :--- | :--- |
| **System Name** | ArogyaCare HMS (Outpatient & Inpatient Care Portal) |
| **Course / Goal** | BBAT104 – Total Quality Management · **Q03: Improve Usability** |
| **Architecture** | Unified MERN SPA (`http://localhost:5173`) + REST API (`http://localhost:4000`) |
| **Authentication** | JWT Bearer Tokens + `bcrypt` Password Hashing + 4-Role Frozen RBAC |

---

## 1. Introduction & Scope

### 1.1 Purpose
This Software Requirements Specification defines the functional, security, and usability requirements for **ArogyaCare HMS**. The platform modernizes hospital front-desk, clinical, ward, and billing workflows by pairing **TQM Quality Goal Q03 (Improve Usability)** with automated **Poka-Yoke** error-prevention.

### 1.2 System Boundaries
ArogyaCare HMS operates as a single unified React web application backed by an Express/MongoDB REST service (`arogyacare_hms`). It serves:
- **Unauthenticated Public Visitors:** Home, About, Contact, Live Doctor Directory (`/doctors`), Live Slot Availability, and Guest Appointment Booking with automatic UHID creation.
- **Four Authenticated Roles:** `Admin`, `Doctor`, `Receptionist`, and `Patient`, routed through one `/login` entry point to role-locked workspaces.

---

## 2. User Classes & Frozen RBAC Permission Matrix

| User Class | Permitted Operations | Explicitly Blocked (`HTTP 403`) | Primary UI Routes |
| :--- | :--- | :--- | :--- |
| **Public Guest** | Browse doctors (`/api/doctors`), view taken slots (`/api/appointments/booked-slots`), register (`POST /api/auth/register` forced to `Patient`), guest book (`POST /api/appointments/public-book`) | Any authenticated `/api/users`, `/api/patients`, `/api/billing`, `/api/facilities`, `/api/consultations`, `/api/dashboard` endpoints (`401 Unauthorized`) | `/`, `/doctors`, `/appointment/:docId`, `/about`, `/contact`, `/login` |
| **Patient** | View own dashboard, book slots for self, cancel own `Scheduled` visits, view own prescriptions & itemized bills (`Pending`/`Paid`), update own non-privileged profile & Q03 preferences | Creating/updating/deleting users or doctors, viewing/cancelling another patient's visit or bill, marking any bill Paid, accessing facilities write endpoints | `/patient/dashboard`, `/doctors`, `/my-appointments`, `/patient/consultations`, `/patient/billing`, `/my-profile` |
| **Receptionist** | Register walk-in patients (Auto-UHID), book/reschedule/cancel appointments, check in `Scheduled` visits (marks Doctor Cabin `Occupied`), allocate/release Ward Beds, preview/generate itemized bills & collect payments | User/role governance (`/api/users`), Doctor roster creation/deletion, Facility unit creation/maintenance toggles, creating/editing clinical consultations | `/reception/dashboard`, `/reception/patients`, `/reception/appointments`, `/reception/facilities`, `/reception/billing`, `/reception/calendar` |
| **Doctor** | View own dashboard + assigned Doctor Cabin status, view own OPD queue (`docId === req.user.doctorId`), read assigned patient history, write/update/delete clinical consultations & structured prescriptions (`Completed` + Cabin release) | Querying another doctor's appointments (`403`), accessing `/api/billing/*` (`403`), managing users (`/api/users`), registering patients or collecting payments | `/doctor/dashboard`, `/doctor/consultations`, `/doctor/patients`, `/doctor/calendar`, `/my-profile` |
| **Admin** | Full user/role CRUD (`/api/users`), add/update/delete doctors & assign cabins, toggle doctor availability, create Facility units & toggle `Maintenance`, audit all appointments & bills (read-only audit UI), view master KPIs | Writing/editing/deleting clinical notes & prescriptions (`POST/PUT/DELETE /api/consultations` -> `403`), collecting bill payments in Billing Audit UI | `/admin/dashboard`, `/admin/users`, `/admin/doctors`, `/admin/facilities`, `/admin/appointments`, `/admin/billing`, `/admin/calendar` |

---

## 3. Functional Requirements (`FR-01` – `FR-10`)

- **`FR-01` Public Doctor Directory & Case-Insensitive Filtering:**
  `GET /api/doctors` shall be publicly accessible without JWT, returning available/active doctors sorted newest-first with `cabinCode`, `speciality`, `fees`, `email`, `phone`, and `available`. `Doctors.jsx` shall auto-fetch live doctors on navigation and filter case-insensitively with an `All Specialties` default view.
- **`FR-02` Guest Booking & Automatic Patient Registration:**
  `POST /api/appointments/public-book` shall accept `{ doctorId, slotDate, slotTime, patientName, phone, email }`, validate name/phone/slot availability first, and either auto-create a `Patient` account (`UHID-2026-XXXX`, temporary password `Welcome@123`, `isNewUser: true`, JWT returned) or link to an existing matching Patient UHID (`isNewUser: false`, zero duplicate users). The UI shall display an on-screen simulated SMS/Email credential confirmation modal.
- **`FR-03` Unified Authentication & Auto-UHID Self-Registration:**
  `POST /api/auth/register` shall ignore any client-supplied `role`, enforce `role = "Patient"`, hash passwords with `bcrypt` (`10` salt rounds), auto-generate sequential `UHID-2026-XXXX`, and reject duplicate emails/phones with `409 Conflict`.
- **`FR-04` Poka-Yoke Input & Booking Guards:**
  Both client (`frontend/src/utils/validators.js`) and server (`backend/utils/validators.js`, `User.js`, `doctorModel.js`) shall reject non-alphabetic names (`^[A-Za-z]+(?: [A-Za-z]+)*$`, 2–60 chars) and invalid/dummy 10-digit Indian mobiles (`^[6-9]\d{9}$`, rejecting repeated digits like `9999999999`) with `400 Bad Request`. Past-date bookings and already-occupied slots shall be rejected (`400` / `409`), and booked/past slots shall be disabled visually.
- **`FR-05` State-Driven OPD Workflow State Machine:**
  Appointments shall progress strictly along `Scheduled` → `Checked-In` (Receptionist/Admin check-in) → `Completed` (Doctor consultation submission) → `Billed` (Receptionist invoice generation). Cancellation by a Patient shall be permitted ONLY when `status === "Scheduled"` (`400` after check-in or consultation).
- **`FR-06` Doctor Consultation & Structured Medicine Catalog:**
  `POST /api/consultations` (Doctor-only) shall validate `appointment.status === "Checked-In"` and doctor ownership, store diagnosis, structured priced `medicines[]` (defaulting from `MEDICINE_CATALOG`), compute `medicineSubtotal`, optionally flag `admissionRecommended` + `recommendedWard`, mark the appointment `Completed`, and release the occupied Doctor Cabin.
- **`FR-07` Automated Doctor Cabin & Ward Bed Occupancy Engine:**
  Every Doctor shall be permanently paired with a `Doctor Cabin` (`CAB-101+`). Check-in marks the cabin `Occupied`; consultation completion resets it to `Available`. Receptionists allocate `Available` Ward Beds (`General Ward` ₹1,200/day, `Semi-Private` ₹2,500/day, `ICU` ₹5,000/day) to queued admissions (`409` if already occupied or in `Maintenance`).
- **`FR-08` Auto-Calculated Itemized Billing & Automated Bed Discharge:**
  Manual fee entry is prohibited. `GET /api/billing/preview/:appointmentId` and `POST /api/billing/generate/:appointmentId` calculate `consultationFee` (from Doctor profile) + `medicineTotal` + `bedCharges` (`bedDays × bedDailyRate`) + GST (`5%` default) into `BILL-2026-XXXX`. Marking a bill `Paid` (`Cash` / `Card` / `UPI`) discharges any occupied Ward Bed back to `Available`.
- **`FR-09` Single Source of Truth Synchronization:**
  Startup seeding (`backend/config/seed.js`) and Admin CRUD (`/api/users`, `/api/doctors`, `/api/admin`) shall maintain 1-to-1 parity across `Doctor`, `User (role: "Doctor")`, and `Facility (category: "Doctor Cabin")` so all 4 roles and Dashboard KPIs reflect identical counts.
- **`FR-10` Admin Master Governance:**
  Admin can provision/update/delete users, onboard doctors with cabin assignment, toggle availability, create Facility units, mark units in `Maintenance`, and audit all appointments and invoices.

---

## 4. Non-Functional Requirements (`NFR-01` – `NFR-06`)

- **`NFR-01` Visual Ergonomics & Curated Accessibility (`Q03.1` & `Q03.2`):**
  Dark Mode toggle (`#0f172a` slate dark / `#f8fafc` light) and 4 high-readability theme presets (`Clinical Blue` `#5f6FFF`, `Emerald Care` `#10b981`, `High Contrast` `#ca8a04`, `Warm Neutral` `#f97316`) persisted in MongoDB. Invalid theme names/hex codes rejected with `400 Bad Request`.
- **`NFR-02` Responsive Zero-Overflow Navigation (`Q03` Layout):**
  Root container (`overflow-x-hidden max-w-full`) and compact 3-zone header (`BrandLogo + Role Badge` | `overflow-x-auto` nav strip | `Theme` popover + User Chip + `Logout`) prevent viewport horizontal scroll across mobile (`390px`), laptop (`1024px`–`1280px`), and desktop (`1440px+`).
- **`NFR-03` Live Auto-Sync (`refreshHospitalData()`):**
  Frontend state automatically refreshes after every mutation, on login/logout, and on browser tab `focus` / `visibilitychange`.
- **`NFR-04` Security & Data Isolation:**
  Passwords hashed with `bcrypt` (`10` rounds), stripped from all API responses, stateless JWT (`expiresIn: "7d"`), and strict patient/doctor ownership scoping in every controller.
- **`NFR-05` Resiliency & Zero-Config Persistence:**
  `mongodb.js` connects cleanly to configured `MONGODB_URI` or falls back automatically to `mongodb-memory-server` (`arogyacare_hms`) with idempotent seeding and startup reconciliation.
- **`NFR-06` Automated Verifiability:**
  Core RBAC, Poka-Yoke, OPD state machine, Guest auto-registration, Billing, and Single Source of Truth invariants are covered by automated assertions in `backend/tests/rbac_auth.test.js`.
