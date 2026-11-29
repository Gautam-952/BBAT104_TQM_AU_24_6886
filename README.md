# ArogyaCare HMS — Outpatient & Inpatient Care Portal
### BBAT104 Fundamentals of Total Quality Management | Assigned Quality Goal: **Q03 — Improve Usability**

---

## 1. Project Overview & Quality Objective (Q03: Usability)

**ArogyaCare HMS** is a unified single-port Hospital Management System built on the MERN stack (`MongoDB` + `Express` + `React` + `Vite` + `Tailwind CSS`) to eliminate appointment scheduling conflicts, manual billing mistakes, fragmented multi-portal logins, and high-friction clinical navigation.

Designed around **Quality Goal Q03 (Improve Usability)** and clinical **Poka-Yoke** error-proofing:
- **Zero-Friction Guest & Registered Access:** Unauthenticated patients can browse `/doctors`, view live slot availability, and book an OPD visit directly—auto-creating a `UHID-2026-XXXX` patient account with simulated SMS/Email credential confirmation.
- **Single Source of Truth:** Every specialist maintains a 1-to-1 linked `User` (`role: "Doctor"`), `Doctor` profile, and dedicated `Doctor Cabin` (`CAB-101+`), reconciled at startup and synced live across Admin, Receptionist, Doctor, and Patient workspaces.
- **State-Driven OPD/IPD & Facility Automation:** Automated transitions from `Scheduled` → `Checked-In` (cabin occupied) → `Completed` (cabin released + optional ward admission queue) → Ward Bed allocation → Auto-Calculated Itemized Bill (`Doctor Fee + Medicines + Bed Days + 5% GST`) → `Paid` (inpatient bed discharged).

---

## 2. Core Capabilities

1. **Unified Single-Port Entry (`http://localhost:5173` + `http://localhost:4000`):**
   - Public routes (`/`, `/doctors`, `/doctors/:speciality`, `/appointment/:docId`, `/about`, `/contact`) plus one unified `/login` page with **4 One-Click Demo Logins** (`Admin`, `Doctor`, `Receptionist`, `Patient`).
   - Unauthenticated guest booking (`POST /api/appointments/public-book`) automatically registers new patients (`UHID-2026-XXXX`, temporary password `Welcome@123`) or links bookings to an existing matching patient UHID.
2. **4-Role Frozen RBAC Matrix (JWT + Middleware Enforced):**
   - Route-level `authenticate` + `authorizeRoles(...)` middleware returns `403 Forbidden` on unauthorized cross-role API calls (`Patient` blocked from billing payment & other patients' data; `Doctor` blocked from `/api/billing` and `/api/users`; `Admin` & `Receptionist` blocked from clinical notes/prescriptions `POST/PUT/DELETE /api/consultations`).
3. **Automated OPD/IPD & Facility Occupancy Pipeline:**
   - **6 Seeded Doctor Cabins** (`CAB-101`–`CAB-106`), **8 Inpatient Ward Beds** (`GEN-01`–`GEN-03` ₹1,200/day, `SEM-01`–`SEM-02` ₹2,500/day, `ICU-01`–`ICU-03` ₹5,000/day), and **2 Admin Cabins** (`ADM-01`–`ADM-02`).
   - Sequential appointment state machine (`Scheduled` → `Checked-In` → `Completed` → `Billed`, or `Cancelled` only before check-in).
   - Auto-calculated billing pulls doctor consultation fee directly from `Doctor.fees`, structured medicine line items from `Consultation.medicines`, and inpatient stay days from `Facility`, adding configurable GST (default `5%`).
4. **Poka-Yoke Error-Prevention Controls:**
   - Strict alphabetic name validation (`^[A-Za-z]+(?: [A-Za-z]+)*$`, 2–60 chars) and 10-digit Indian mobile validation (`^[6-9]\d{9}$`, rejecting repeated dummy digits like `9999999999`).
   - Duplicate phone/email rejection (`409 Conflict`), past-date rejection (`400 Bad Request`), double-booking & double-bed assignment locks (`409 Conflict`), and post-check-in cancel prevention (`400 Bad Request`).
5. **Five Q03 Usability Pillars:**
   - **Dark Mode:** Light/Dark toggle persisted per user in MongoDB (`preferences.darkMode`).
   - **4 Curated Accessible Clinical Themes:** Server-validated enum presets (`Clinical Blue`, `Emerald Care`, `High Contrast`, `Warm Neutral`) with zero arbitrary hex input.
   - **Role-Scoped Dashboard Overview KPIs:** Real-time `countDocuments`/aggregation metrics auto-synced across mutations and window focus (`refreshHospitalData()`).
   - **Multi-Field Search Filters:** Instant search across UHID, patient/doctor names, blood groups, specialties, cabins, appointment status, and invoice status.
   - **Interactive Schedule & Slot Calendars:** Daily/Weekly/Monthly staff calendar views (`CalendarView.jsx`) and live occupied/past-slot blocking on booking calendars (`Appointments.jsx`).

---

## 3. Role-Based Access & Demo Credentials (`http://localhost:5173/login`)

| Role | Demo Email / Password | Landing Route | Permitted Workspace Scope | Blocked (`403 Forbidden`) |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin@hms.com` / `admin123` | `/admin/dashboard` | User & role CRUD, Doctor + Cabin creation/toggling, Facility management, Master appointments view, Read-only billing audit | Clinical consultations & Rx (`POST /api/consultations`), Frontend payment collection |
| **Doctor** | `doctor@hms.com` / `doctor123` | `/doctor/dashboard` | Own OPD queue (`req.user.doctorId`), Patient clinical history, Structured consultations & Rx (`POST /api/consultations`), Own schedule | User management (`/api/users`), All billing routes (`/api/billing/*`), Other doctors' appointments |
| **Receptionist** | `reception@hms.com` / `reception123` | `/reception/dashboard` | Walk-in Patient registration (`UHID`), Appointment booking/reschedule/check-in, Ward Bed allocation/release, Itemized bill generation & payment collection | User management (`/api/users`), Facility unit creation/maintenance toggles, Clinical consultations |
| **Patient** | `patient@hms.com` / `patient123` | `/patient/dashboard` | Self-booking slots, Visit timeline, Cancelling `Scheduled` visits, Own prescriptions, Own read-only bills (`Pending`/`Paid`) | Viewing/cancelling other patients' records, Creating/paying bills (`403`) |

---

## 4. Clean Repository Structure

```text
Hospital-TQM-Project/
├── backend/
│   ├── config/
│   │   ├── cloudinary.js            # Optional Cloudinary image configuration
│   │   ├── mongodb.js               # MongoDB connection + in-memory fallback (`arogyacare_hms`)
│   │   └── seed.js                  # Canonical 6 Doctors, 4 RBAC roles, Facilities & Startup Reconciler
│   ├── controllers/
│   │   ├── adminController.js       # Admin add-doctor & roster endpoints
│   │   ├── appointmentController.js # OPD state machine, booked-slots & public guest booking
│   │   ├── authController.js        # JWT auth, Patient sign-up (Auto-UHID) & Q03 preferences
│   │   ├── billingController.js     # Auto-calculated GST itemized billing & bed discharge
│   │   ├── consultationController.js# Clinical notes, priced medicines & cabin release
│   │   ├── dashboardController.js   # Live role-scoped KPI aggregation
│   │   ├── doctorController.js      # Public doctor listing & availability toggle
│   │   ├── facilityController.js    # Doctor Cabins, Admin Cabins & Ward Bed occupancy
│   │   └── usersController.js       # Admin user CRUD, 1-to-1 Doctor sync & Patient registration
│   ├── middleware/
│   │   ├── auth.js                  # `authenticate` (JWT -> `req.user`) & `authorizeRoles(...)`
│   │   ├── authAdmin.js             # Admin-only guard wrapper
│   │   └── multer.js                # Multipart upload middleware
│   ├── model/
│   │   ├── appointmentModel.js      # Re-export shim to `models/Appointment.js`
│   │   └── doctorModel.js           # Doctor profile schema (`userId`, `cabinCode`, `fees`, `slots_booked`)
│   ├── models/
│   │   ├── Appointment.js           # `Scheduled -> Checked-In -> Completed -> Billed / Cancelled`
│   │   ├── Bill.js                  # Itemized GST bill schema (`BILL-2026-XXXX`)
│   │   ├── Consultation.js          # Consultation & structured medicine catalog schema
│   │   ├── Facility.js              # `Doctor Cabin`, `Ward Bed`, `Admin Cabin` occupancy schema
│   │   └── User.js                  # 4-role account schema with Auto-UHID (`UHID-2026-XXXX`) & Q03 prefs
│   ├── routes/
│   │   ├── adminRoute.js            # `/api/admin`
│   │   ├── appointmentsRoute.js     # `/api/appointments`
│   │   ├── authRoute.js             # `/api/auth`
│   │   ├── billingRoute.js          # `/api/billing`
│   │   ├── consultationRoute.js     # `/api/consultations`
│   │   ├── dashboardRoute.js        # `/api/dashboard`
│   │   ├── doctorsRoute.js          # `/api/doctors`
│   │   ├── facilityRoute.js         # `/api/facilities`
│   │   ├── patientsRoute.js         # `/api/patients`
│   │   └── usersRoute.js            # `/api/users`
│   ├── tests/
│   │   └── rbac_auth.test.js        # Integration suite covering RBAC, OPD flow, Guest booking & Sync
│   ├── utils/
│   │   └── validators.js            # Shared Poka-Yoke name & 10-digit mobile regex helpers
│   ├── app.js                       # Express application factory
│   └── server.js                    # HTTP server bootstrap & DB seeder
├── frontend/
│   ├── public/vite.svg
│   └── src/
│       ├── api/axiosClient.js       # Axios client with Bearer JWT & 401 handler
│       ├── assets/                  # Active UI illustrations & 6 specialty SVG icons
│       ├── components/              # Navbar, BrandLogo, Footer, Header, Banner, SpecialityMenu, TopDoctors, RelatedDoctors
│       ├── context/AppContext.jsx   # Centralized `refreshHospitalData()` auto-sync & Dark/Theme state
│       ├── pages/
│       │   ├── staff/               # Role workspaces (Dashboard, Users, Doctors, Patients, Appointments, Facilities, Consultations, Billing, Calendar)
│       │   ├── About.jsx
│       │   ├── Appointments.jsx     # Live slot calendar + guest auto-registration & credential modal
│       │   ├── Contact.jsx
│       │   ├── Doctors.jsx          # Public searchable directory with Cabin & Fee cards
│       │   ├── Home.jsx
│       │   ├── Login.jsx            # Unified /login entry + 4 One-Click Demo buttons
│       │   ├── MyAppointments.jsx   # Visit timeline, inline Rx & read-only itemized receipt modal
│       │   └── MyProfile.jsx        # Profile & Dark Mode / 4-Theme Preferences
│       ├── utils/
│       │   ├── roleRoutes.js        # Role home paths, compact nav tabs & route helpers
│       │   └── validators.js        # Client-side Poka-Yoke input validators
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── docs/
│   ├── SRS.md                       # Software Requirements Specification
│   ├── ARCHITECTURE.md              # System Architecture, Sequence Workflows & API Reference
│   └── DATABASE_DESIGN.md           # MongoDB Schema Specifications & ER Model
├── .gitignore
└── README.md
```

---

## 5. Quick Start & Automated Verification

### Run Locally
```bash
# 1. Start Backend API (port 4000 — uses MONGODB_URI or automatic in-memory MongoDB)
cd backend
npm install
node server.js

# 2. Start Unified Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

### Automated Verification
- **Backend Integration Suite (`cd backend && npm test`):**
  Runs `node --test tests/rbac_auth.test.js` against an isolated in-memory MongoDB instance — **11/11 tests pass (`0` failures)**:
  1. Canonical seeding (`6` Doctors, `6` Doctor Users, `6` Doctor Cabins, `8` Ward Beds, `2` Admin Cabins, Auto-UHID).
  2. Multi-role JWT authentication and `GET /api/auth/me` verification across all 4 roles.
  3. Public Patient registration (`UHID-2026-XXXX`, role escalation stripped, duplicate phone `409`).
  4. Admin-only `/api/users` enforcement (`403 Forbidden` for Doctor, Receptionist, Patient).
  5. Complete 5-step OPD workflow & auto-calculated itemized billing (`₹600 + medicines + Bed Charges + 5% GST`).
  6. Frozen RBAC billing enforcement (`403` for Doctor and Patient payment attempts, Patient isolation).
  7. Poka-Yoke input validation rejections (`400 Bad Request` for numeric names and invalid/dummy mobile numbers).
  8. Double-booking `409 Conflict`, privacy-safe `/api/appointments/booked-slots`, post-check-in cancel guard (`400`), and 4 curated theme enum checks.
  9. Admin-created Doctor immediate visibility on `GET /api/doctors` + instant slot booking.
  10. Public `/api/doctors` and guest booking auto-registration (`isNewUser: true/false`, `Welcome@123`, zero duplicate users).
  11. Single Source of Truth parity across `GET /api/doctors`, `GET /api/users?role=Doctor`, `/api/facilities`, `GET /api/dashboard/admin`, and atomic deletion.
- **Frontend Production Build (`cd frontend && npm run build`):**
  Bundles cleanly via Vite (`1677 modules transformed`, `0` build errors).

---

*ArogyaCare HMS — BBAT104 Fundamentals of Total Quality Management (Q03: Improve Usability)*
