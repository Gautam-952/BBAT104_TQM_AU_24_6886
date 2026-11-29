# ArogyaCare HMS — BBAT104 TQM Project
## Assigned Quality Goal: Q03 — Improve Usability

---

## 1. Project & Institutional Information

| Field | Details |
| :--- | :--- |
| **Hospital / System Name** | ArogyaCare HMS |
| **Course** | BBAT104 – Fundamentals of Total Quality Management |
| **Academic Session** | 2026–27 |
| **Assigned Quality Goal** | **Q03 – Improve Usability** |
| **5 Mandatory Q03 Features** | 1. Dark Mode, 2. Curated Clinical Themes, 3. Dashboard Overview, 4. Search Filters, 5. Calendar |
| **Technology Stack** | **Unified MERN Stack:** Node.js, Express, MongoDB/Mongoose (`backend/`, port `4000`), React + Vite + Tailwind CSS (`frontend/`, port `5173`), JWT + Bcrypt RBAC |

---

## 2. Project Overview & TQM Quality Goal (Q03)

**ArogyaCare HMS** is a unified single-port Outpatient & Inpatient Hospital Management System built around **Quality Goal Q03 (Improve Usability)** and clinical **Poka-Yoke** error-proofing:
* **Visual Ergonomics:** One-click Light/Dark Mode toggle and 4 curated clinical color themes (`Clinical Blue`, `Emerald Care`, `High Contrast`, `Warm Neutral`) persisted per user.
* **Single Source of Truth:** Every Doctor has a 1-to-1 linked `User` (`role: 'Doctor'`), `Doctor` profile, and assigned `Doctor Cabin` (`CAB-101`–`CAB-106+`), synchronized live across Admin, Receptionist, Doctor, and Patient views.
* **State-Driven OPD Workflow:** `Scheduled` → `Checked-In` (assigns Doctor Cabin) → `Completed` (digital prescription + optional Ward Bed recommendation) → `Billed` (auto-calculated Doctor Fee + Medicines + Bed Charges + 5% GST).
* **Public /doctors & Guest Auto-Registration:** Unauthenticated patients can browse `/doctors`, view live slot availability, and book directly with automatic `UHID-2026-XXXX` provisioning.

---

## 3. Unified 4-Role RBAC Matrix (`http://localhost:5173`)

All 4 roles authenticate through `frontend/src/pages/Login.jsx` (with **One-Click Demo Login** buttons) or public registration:

| Role | Demo Credentials | Landing Route | Permitted Capabilities | Blocked (HTTP `403`) |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin@hms.com` / `admin123` | `/admin/dashboard` | User & role provisioning, Doctor roster & Cabin assignment, Facility governance, Master appointments, Read-only billing audit | Clinical notes/Rx (`POST /api/consultations`), Collecting bill payments |
| **Doctor** | `doctor@hms.com` / `doctor123` | `/doctor/dashboard` | Assigned OPD queue, Patient medical history, Consultations & structured Rx (`POST /api/consultations`) | User management (`/api/users`), Billing (`/api/billing`), Viewing another doctor's appointments |
| **Receptionist** | `reception@hms.com` / `reception123` | `/reception/dashboard` | Patient registration (Auto-UHID), OPD booking & check-in, Ward bed allocation/release, Auto-calculated itemized billing & payment collection | User management (`/api/users`), Clinical notes/Rx (`POST /api/consultations`) |
| **Patient** | `patient@hms.com` / `patient123` | `/patient/dashboard` | Own appointments, live doctor booking, own prescriptions & itemized bills (`Pending`/`Paid` read-only) | Viewing/editing other patients' data, Paying bills (`403`) |

---

## 4. Cleaned Repository Structure

```text
Hospital-TQM-Project/
├── backend/
│   ├── config/
│   │   ├── cloudinary.js         # Optional Cloudinary image configuration
│   │   ├── mongodb.js            # MongoDB + in-memory fallback (`arogyacare_hms`)
│   │   └── seed.js               # Canonical 6 Doctors, 4 roles, Facilities & Startup Reconciler
│   ├── controllers/
│   │   ├── adminController.js    # Doctor creation & roster management
│   │   ├── appointmentController.js # OPD state machine & public guest booking
│   │   ├── authController.js     # JWT auth, Auto-UHID registration & Q03 preferences
│   │   ├── billingController.js  # Auto-calculated itemized billing & RBAC payment
│   │   ├── consultationController.js # Clinical notes, structured Rx & Cabin release
│   │   ├── dashboardController.js # Live role-scoped KPI aggregation
│   │   ├── doctorController.js   # Live public Doctor directory & availability
│   │   ├── facilityController.js # Doctor Cabins, Admin Cabins & Ward Bed occupancy
│   │   └── usersController.js    # Admin CRUD, Patient UHID intake & Cabin sync
│   ├── middleware/
│   │   ├── auth.js               # JWT `authenticate` & `authorizeRoles`
│   │   ├── authAdmin.js          # Admin route guard
│   │   └── multer.js             # Multipart upload handler
│   ├── model/
│   │   ├── appointmentModel.js   # Shim to Appointment model
│   │   └── doctorModel.js        # Doctor profile schema (`userId` & `cabinCode`)
│   ├── models/
│   │   ├── Appointment.js        # Scheduled -> Checked-In -> Completed -> Billed
│   │   ├── Bill.js               # Itemized GST invoice schema
│   │   ├── Consultation.js       # Clinical notes, structured medicines & ward request
│   │   ├── Facility.js           # Unified Doctor Cabin, Ward Bed & Admin Cabin schema
│   │   └── User.js               # 4-role User schema with Auto-UHID & Q03 preferences
│   ├── routes/
│   │   ├── adminRoute.js
│   │   ├── appointmentsRoute.js
│   │   ├── authRoute.js
│   │   ├── billingRoute.js
│   │   ├── consultationRoute.js
│   │   ├── dashboardRoute.js
│   │   ├── doctorsRoute.js
│   │   ├── facilityRoute.js
│   │   ├── patientsRoute.js
│   │   └── usersRoute.js
│   ├── tests/
│   │   └── rbac_auth.test.js     # Automated integration & RBAC test suite
│   ├── utils/
│   │   └── validators.js         # Poka-Yoke name & 10-digit Indian phone validators
│   ├── app.js                    # Express app factory
│   └── server.js                 # Server startup & DB seeding
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── api/axiosClient.js    # Shared Axios instance with JWT interceptor
│       ├── assets/               # Active UI images & clinical specialty icons
│       ├── components/           # Navbar, BrandLogo, Footer, Banner, Header, TopDoctors, etc.
│       ├── context/AppContext.jsx # Centralized `refreshHospitalData()` auto-sync & Q03 themes
│       ├── pages/
│       │   ├── staff/            # Role-guarded workspaces (Dashboard, Appointments, Billing, Consultations, Facilities, Users, Doctors, Patients, Calendar)
│       │   ├── About.jsx
│       │   ├── Appointments.jsx  # Live slot calendar + guest auto-registration modal
│       │   ├── Contact.jsx
│       │   ├── Doctors.jsx       # Live searchable & filterable doctor directory
│       │   ├── Home.jsx
│       │   ├── Login.jsx         # Unified /login + 4 One-Click Demo buttons
│       │   ├── MyAppointments.jsx # Visit timeline, inline Rx & itemized bill view
│       │   └── MyProfile.jsx     # Profile & Dark Mode / 4-Theme Preferences
│       ├── utils/
│       │   ├── roleRoutes.js     # Role-based landing pages & nav tab definitions
│       │   └── validators.js     # Client-side Poka-Yoke validators
│       ├── App.jsx
│       └── main.jsx
│
├── docs/
│   ├── ARCHITECTURE.md           # System architecture specification
│   ├── DATABASE_DESIGN.md        # Data model & relationship specification
│   └── SRS.md                    # Software Requirements Specification (Q03)
│
├── .gitignore
└── README.md
```

---

## 5. Running & Testing ArogyaCare HMS

### Start Backend API (port `4000`)
```bash
cd backend
npm install
npm start
```

### Start Unified Frontend (port `5173`)
```bash
cd frontend
npm install
npm run dev
```

### Automated Verification
```bash
# Backend JWT, Auto-UHID, OPD Workflow, Single Source of Truth & RBAC tests
cd backend && npm test

# Frontend production bundle check
cd frontend && npm run build
```

---

*Academic Session 2026–27 | ArogyaCare HMS | BBAT104 Total Quality Management Project (Q03: Usability)*
