# System Architecture & Workflows — ArogyaCare HMS
## BBAT104 Total Quality Management Project | Q03 – Improve Usability

---

## 1. High-Level System Architecture

**ArogyaCare HMS** runs a decoupled **React/Vite SPA** (`frontend/`, port `5173`) communicating over HTTP/JSON with an **Express REST API** (`backend/`, port `4000`) backed by **MongoDB (`arogyacare_hms`)** via Mongoose (with automatic `mongodb-memory-server` fallback and idempotent startup seeding/reconciliation).

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (frontend/ - http://localhost:5173)"]
    UI["Public Pages & Role Workspaces (Admin / Doctor / Receptionist / Patient)"]
    Ctx["AppContext.jsx (refreshHospitalData, Theme Presets, Dark Mode, JWT State)"]
    Axios["axiosClient.js (Bearer Token Injector & 401 Handler)"]
    UI --> Ctx
    UI --> Axios
  end

  subgraph Server["Express REST API (backend/ - http://localhost:4000)"]
    Routes["Route Layer (10 Express Routers)"]
    AuthMW["middleware/auth.js (authenticate & authorizeRoles)"]
    Ctrl["Controllers (OPD Workflow, Guest Booking, Billing, Facilities, Users)"]
    Routes --> AuthMW --> Ctrl
  end

  subgraph DB["MongoDB (arogyacare_hms)"]
    Col["Collections: User | Doctor | Facility | Appointment | Consultation | Bill"]
    Seed["config/seed.js (Canonical 6 Doctors + Startup Reconciliation)"]
  end

  Axios -->|HTTPS/JSON + Bearer JWT| Routes
  Ctrl -->|Mongoose ODM + Schema Validators| Col
  Seed --> Col
```

---

## 2. End-to-End Automated OPD, Facility & Billing Sequence Diagram

Every clinical, occupancy, and billing state change progresses strictly in order—rejecting skipped steps with `400 Bad Request` and cross-role violations with `403 Forbidden`:

```mermaid
sequenceDiagram
  actor P as Patient / Guest
  actor R as Receptionist
  actor D as Doctor
  participant API as Backend Controllers
  participant FAC as Facility (Cabin / Bed)
  participant BILL as Bill Engine

  P->>API: POST /api/appointments/public-book (or /api/appointments)
  API-->>P: 201 Created (Appointment status: "Scheduled", UHID-2026-XXXX if new)

  R->>API: PATCH /api/appointments/:id/checkin
  API->>FAC: Mark Doctor Cabin (CAB-10X) -> "Occupied" by Patient
  API-->>R: Appointment -> "Checked-In"

  D->>API: POST /api/consultations (diagnosis, medicines[], admissionRecommended)
  API->>FAC: Release Doctor Cabin (CAB-10X) -> "Available"
  API-->>D: Appointment -> "Completed" (admissionStatus: "Pending Bed Allocation" if IPD)

  opt Inpatient Admission Recommended
    R->>API: POST /api/facilities/beds/:bedId/allocate
    API->>FAC: Mark Ward Bed -> "Occupied" (sets bedId, assignedBedCode)
    API-->>R: admissionStatus -> "Admitted"
  end

  R->>API: GET /api/billing/preview/:appointmentId & POST /api/billing/generate/:appointmentId
  API->>BILL: Compute Doctor.fees + medicines + (bedDays * dailyRate) + 5% GST
  API-->>R: Bill -> "Pending" (BILL-2026-XXXX), Appointment -> "Billed"

  R->>API: PATCH /api/billing/:id/pay (Cash / Card / UPI)
  API->>BILL: Bill -> "Paid", Appointment.payment -> true
  API->>FAC: Discharge occupied Ward Bed -> "Available", admissionStatus -> "Discharged"
```

---

## 3. Single Source of Truth & Live Auto-Sync Strategy

### 3.1 Backend 1-to-1 Reconciliation (`seed.js`, `usersController.js`, `adminController.js`, `doctorsRoute.js`)
- Every Doctor maintains synchronized records across three collections:
  - `User` (`role: "Doctor"`, `doctorId: doc._id`)
  - `Doctor` (`userId: user._id`, `cabinCode: "CAB-10X"`, `fees`, `speciality`, `available`)
  - `Facility` (`category: "Doctor Cabin"`, `unitCode: "CAB-10X"`, `assignedDoctorId: doc._id`)
- **Startup Reconciler (`seedDatabase`):** Automatically creates/links any missing counterpart (`Doctor` without `User`, `User` without `Doctor`, or `Doctor` without `Doctor Cabin`).
- **Atomic Admin Mutations:** Creating, updating, or deleting a Doctor via either `/api/users` or `/api/doctors` updates/deletes all 3 linked entities together.

### 3.2 Frontend `refreshHospitalData()` (`frontend/src/context/AppContext.jsx`)
- Fetches live `GET /api/doctors` globally, plus role-scoped `dashboardKPIs`, `facilities`, `appointments`, and `bills` via `Promise.allSettled`.
- Executes automatically on **app mount**, **login/logout**, **browser `focus` / `visibilitychange`**, and after **every create/update/check-in/consultation/bed/billing mutation**, incrementing `syncVersion` so all open workspaces stay synchronized without manual page reloads.

---

## 4. Security & Poka-Yoke Defense-in-Depth Layers

| Layer | File(s) | Protection Enforced |
| :--- | :--- | :--- |
| **1. Client UI & Validation** | `App.jsx`, `Navbar.jsx`, `frontend/src/utils/validators.js` | `ProtectedRoute` redirects/blocks unauthorized role routes (`403` screen); disables occupied/past slots; live name/phone inline errors; hides staff-only payment/clinical controls |
| **2. Route & JWT Middleware** | `backend/middleware/auth.js`, `authAdmin.js`, `backend/routes/*.js` | Verifies HMAC JWT (`req.user` hydrated with `doctorProfileId`, `role`, `uhid`) and enforces `authorizeRoles(...)` returning `403 Forbidden` on cross-role calls |
| **3. Controller State Guards** | `backend/controllers/*.js`, `backend/utils/validators.js` | Enforces sequential OPD state machine (`Scheduled -> Checked-In -> Completed -> Billed`), patient/doctor ownership isolation, `409 Conflict` slot/bed/phone uniqueness, and `400 Bad Request` on invalid transitions |
| **4. Mongoose Schema Layer** | `backend/models/*.js`, `backend/model/doctorModel.js` | Enforces `match` regex (`NAME_REGEX`, `PHONE_REGEX`), strict `enum` validation (roles, statuses, 4 themes, wards), unique/sparse indexes (`email`, `phone`, `uhid`, `unitCode`, `billNumber`), and `bcrypt` pre-save password hashing |

---

## 5. Complete REST API Reference Table (`backend/routes/`)

### Authentication (`/api/auth`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Registers `Patient` (strips client `role`), auto-generates `UHID-2026-XXXX`, returns JWT (`201`) |
| `POST` | `/api/auth/login` | Public | Authenticates any of the 4 roles via email + password (`200` + JWT) |
| `GET` | `/api/auth/me` | Authenticated | Returns sanitized current user + preferences + `uhid` / `doctorProfileId` |
| `PUT` | `/api/auth/preferences` | Authenticated | Updates `darkMode` boolean & `theme` (strictly 4 curated presets) |

### Users & Patients (`/api/users`, `/api/patients`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/profile` | Authenticated | Reads own sanitized profile |
| `PUT` / `PATCH` | `/api/users/profile` | Authenticated | Updates own non-privileged fields (blocks `role`/`uhid` tampering with `403`) |
| `GET` | `/api/users` | `Admin` | Lists users with `?role=` & `?search=`; enriches Doctors with cabin/fee/speciality |
| `POST` | `/api/users` | `Admin` | Creates staff/patient user; for `Doctor`, atomically creates `Doctor` + `Doctor Cabin` |
| `PUT` | `/api/users/:id` | `Admin` | Updates user & syncs linked `Doctor` profile |
| `DELETE` | `/api/users/:id` | `Admin` | Deletes user; for `Doctor`, atomically deletes `Doctor` profile & `Doctor Cabin` |
| `GET` | `/api/patients` | `Admin`, `Receptionist`, `Doctor` | Lists patients (`Doctor` scoped strictly to own appointment patients) |
| `GET` | `/api/patients/:id` | `Admin`, `Receptionist`, `Doctor`, `Patient` | Reads patient record (Patient self-only; Doctor assigned-only; else `403`) |
| `GET` | `/api/patients/:id/history` | `Doctor` | Returns prior appointments & consultations for Doctor's assigned patient |
| `POST` | `/api/patients` | `Admin`, `Receptionist` | Walk-in patient registration with Auto-UHID (`201`) |

### Doctors (`/api/doctors`, `/api/admin`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/doctors` | Public | Lists doctors sorted newest-first (`?speciality=`, `?search=`, `?available=`) with `cabinCode`, `fees`, `phone`, `email` |
| `GET` | `/api/doctors/:id` | Public | Returns single doctor detail with linked phone & cabin |
| `POST` | `/api/doctors` | `Admin` | Atomically creates `Doctor` profile, linked `User`, and `Doctor Cabin` (`201`) |
| `PUT` | `/api/doctors/:id` | `Admin` | Updates `Doctor` and syncs linked `User` & `Facility` cabin label |
| `DELETE` | `/api/doctors/:id` | `Admin` | Atomically removes `Doctor`, linked `User`, and `Doctor Cabin` |
| `POST` | `/api/admin/add-doctor` | `Admin` | Multipart/JSON doctor creation supporting uploaded avatar or SVG default |
| `POST` | `/api/admin/all-doctors` | `Admin` | Returns all doctor profiles sorted newest-first |
| `POST` | `/api/admin/change-availability` | `Admin` | Toggles doctor `available` boolean |

### Appointments (`/api/appointments`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/appointments/booked-slots` | Public | Returns privacy-safe occupied slots `{ bookedSlots, bookedByDate }` (zero PII) |
| `POST` | `/api/appointments/public-book` | Public | Guest booking with Poka-Yoke check, slot conflict guard (`409`), & auto-registration (`isNewUser` / `UHID`) |
| `GET` | `/api/appointments/my` | `Patient` | Lists Patient's own appointments enriched with `consultation` & `bill` |
| `GET` | `/api/appointments/doctor` | `Doctor` | Lists only `req.user.doctorProfileId` appointments (`403` on cross-doctor query) |
| `GET` | `/api/appointments` | `Admin`, `Receptionist`, `Doctor`, `Patient` | Role-scoped listing with `?status=`, `?docId=`, `?slotDate=`, `?search=` |
| `GET` | `/api/appointments/:id` | Authenticated | Single appointment detail with ownership check (`403`) |
| `POST` | `/api/appointments` | `Admin`, `Receptionist`, `Patient` | Books `Scheduled` visit with past-date (`400`) & slot-conflict (`409`) checks |
| `PATCH` / `PUT` | `/api/appointments/:id/checkin` (or `/check-in`) | `Admin`, `Receptionist` | Transitions `Scheduled -> Checked-In` and marks Doctor Cabin `Occupied` |
| `PATCH` | `/api/appointments/:id/reschedule` | `Admin`, `Receptionist`, `Patient` | Moves slot on `Scheduled` appointments while releasing old slot & locking new slot |
| `PUT` | `/api/appointments/:id/complete` | `Doctor` | Marks assigned `Checked-In` visit `Completed` |
| `PATCH` / `PUT` | `/api/appointments/:id/cancel` | `Admin`, `Receptionist`, `Doctor`, `Patient` | Cancels appointment & frees slot (`Patient` blocked with `400` if `status !== "Scheduled"`) |

### Consultations (`/api/consultations`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/consultations/catalog` | Authenticated | Returns `MEDICINE_CATALOG` preset items |
| `POST` | `/api/consultations` | `Doctor` | Saves diagnosis, priced `medicines[]`, ward request; marks visit `Completed` & releases Cabin |
| `PUT` / `DELETE` | `/api/consultations/:id` | `Doctor` | Updates or deletes consultation authored by `req.user._id` |
| `GET` | `/api/consultations/my` | `Patient` | Lists own prescriptions & consultations |
| `GET` | `/api/consultations` | `Doctor`, `Patient` | Lists consultations scoped to Doctor (`doctorId`) or Patient (`patientId`) |
| `GET` | `/api/consultations/patient/:patientId` | `Doctor`, `Patient` | Patient history scoped by ownership |
| `GET` | `/api/consultations/:id` | `Doctor`, `Patient` | Single consultation detail (`403` for unauthorized access) |

### Facilities (`/api/facilities`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/facilities` | Authenticated | Lists cabins & beds with `{ doctorCabins, wardBeds, adminCabins }` summary |
| `POST` | `/api/facilities` | `Admin` | Creates new `Doctor Cabin`, `Ward Bed`, or `Admin Cabin` (`409` on duplicate `unitCode`) |
| `PATCH` | `/api/facilities/:id/status` | `Admin` | Sets `Available` or `Maintenance` (`400` if currently `Occupied`) |
| `POST` | `/api/facilities/beds/:bedId/allocate` | `Receptionist`, `Admin` | Assigns `Available` Ward Bed to patient (`409` if `Occupied`/`Maintenance`) |
| `POST` | `/api/facilities/beds/:bedId/release` | `Receptionist`, `Admin` | Releases Ward Bed to `Available` (`Discharged`) |

### Billing & Dashboard (`/api/billing`, `/api/dashboard`)
| Method | Endpoint | Allowed Roles | Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/billing/my` | `Patient` | Lists Patient's own bills + totals summary |
| `GET` | `/api/billing/preview/:appointmentId` | `Receptionist`, `Admin` | Computes live non-persisted itemized preview (`fees + medicines + bedCharges + GST`) |
| `POST` | `/api/billing/generate/:appointmentId` | `Receptionist`, `Admin` | Persists `BILL-2026-XXXX`, marks appointment `Billed` (`409` if already billed) |
| `GET` | `/api/billing` | `Admin`, `Receptionist`, `Patient` | Lists bills (`Doctor` receives `403`, `Patient` filtered to own bills) |
| `GET` | `/api/billing/:id` | `Admin`, `Receptionist`, `Patient` | Single invoice lookup (`403` for Doctor or other Patients) |
| `POST` | `/api/billing` | `Receptionist`, `Admin` | Creates direct bill or itemized appointment bill |
| `PUT` / `PATCH` | `/api/billing/:id/pay` | `Receptionist`, `Admin` | Marks `Pending -> Paid` (`Cash`/`Card`/`UPI`) & auto-discharges occupied Ward Bed |
| `GET` | `/api/dashboard` | Authenticated | Returns live role-scoped KPIs & latest appointments |
| `GET` | `/api/dashboard/admin` | `Admin` | Admin-only KPI feed (`doctors`, `activeDoctors`, `patients`, `doctorCabins`, `wardBeds`, revenue) |
| `GET` | `/api/dashboard/doctor` | `Doctor` | Doctor-only KPI feed (`assignedCabin`, `checkedInQueue`, `patients`, `consultations`) |
