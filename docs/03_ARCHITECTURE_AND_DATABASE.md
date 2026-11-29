# 03 — System Architecture & Database Design Specification
## ArogyaCare HMS — BBAT104 Total Quality Management Project (Q03: Improve Usability)

---

## 1. Layered Modular Architecture

```mermaid
flowchart TB
  subgraph Client["Presentation & Sync Layer (frontend/ — Vite Port 5173)"]
    Pages["Public Views (Home, Doctors, Appointments Guest/Auth) & Role Workspaces (staff/*)"]
    Ctx["AppContext.jsx (refreshHospitalData(), Dark Mode, 4 Clinical Themes, Auth Session)"]
    Http["api/axiosClient.js (JWT Bearer Injector + 401 Global Dispatch)"]
    Pages --> Ctx
    Pages --> Http
  end

  subgraph Server["Application & RBAC Layer (backend/ — Express Port 4000)"]
    Routers["11 Express Routers (/auth, /users, /patients, /doctors, /appointments, /consultations, /facilities, /billing, /dashboard, /audit-logs, /admin)"]
    MW["middleware/auth.js (authenticate & authorizeRoles) · utils/validators.js"]
    Ctrls["Domain Controllers (OPD State Machine, Cabin/Bed Engine, Auto-GST Billing, Timestamp KPIs, Audit Trail)"]
    Routers --> MW --> Ctrls
  end

  subgraph Persistence["Data & Reconciliation Layer (MongoDB — arogyacare_hms)"]
    Cols["7 Mongoose Models: User | Doctor | Facility | Appointment | Consultation | Bill | AuditLog"]
    Seed["config/seed.js (6 Canonical Doctors + Startup 1:1 Reconciliation)"]
  end

  Http -->|REST JSON + Bearer JWT| Routers
  Ctrls -->|Mongoose ODM & Schema Constraints| Cols
  Seed --> Cols
```

---

## 2. End-to-End Automated OPD, Facility & Billing Sequence Diagram

```mermaid
sequenceDiagram
  actor P as Patient / Guest
  actor R as Receptionist
  actor D as Doctor
  participant API as Backend Controllers
  participant FAC as Facility (Cabin / Bed)
  participant BILL as Bill Engine
  participant AUD as AuditLog

  P->>API: POST /api/appointments/public-book (or /api/appointments)
  API->>AUD: GUEST_BOOKED / APPOINTMENT_BOOKED (+ PATIENT_REGISTERED if new)
  API-->>P: 201 Created (Appointment status: "Scheduled", bookedAt set, UHID-2026-XXXX)

  R->>API: PATCH /api/appointments/:id/checkin
  API->>FAC: Doctor Cabin (CAB-10X) -> "Occupied"
  API->>AUD: APPOINTMENT_CHECKED_IN
  API-->>R: Appointment -> "Checked-In" (checkedInAt set)

  D->>API: POST /api/consultations (diagnosis, medicines[], admissionRecommended)
  API->>FAC: Doctor Cabin (CAB-10X) -> "Available"
  API->>AUD: CONSULTATION_COMPLETED
  API-->>D: Appointment -> "Completed" (completedAt set; admissionStatus if IPD)

  opt Inpatient Admission Recommended
    R->>API: POST /api/facilities/beds/:bedId/allocate
    API->>FAC: Ward Bed -> "Occupied" (assignedBedId, assignedBedCode)
    API->>AUD: BED_ALLOCATED
  end

  R->>API: GET /api/billing/preview/:id & POST /api/billing/generate/:id
  API->>BILL: Compute Doctor.fees + medicines + (bedDays * dailyRate) + 5% GST
  API->>AUD: BILL_GENERATED
  API-->>R: Bill -> "Pending" (BILL-2026-XXXX, generatedAt), Appointment -> "Billed" (billedAt)

  R->>API: PATCH /api/billing/:id/pay (Cash / Card / UPI)
  API->>BILL: Bill -> "Paid" (paidAt)
  API->>FAC: Discharge occupied Ward Bed -> "Available"
  API->>AUD: BILL_MARKED_PAID (+ BED_DISCHARGED if inpatient)
```

---

## 3. Normalized Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  USER ||--o| DOCTOR : "doctorId <-> userId (1:1 for Doctors)"
  DOCTOR ||--|| FACILITY : "assignedDoctorId (1:1 Doctor Cabin)"
  USER ||--o{ APPOINTMENT : "patientId (1:N)"
  DOCTOR ||--o{ APPOINTMENT : "docId (1:N)"
  APPOINTMENT ||--o| CONSULTATION : "appointmentId (1:1)"
  USER ||--o{ CONSULTATION : "patientId / doctorId"
  APPOINTMENT ||--o| BILL : "appointmentId (1:1)"
  CONSULTATION ||--o| BILL : "consultationId (0..1)"
  FACILITY ||--o{ APPOINTMENT : "assignedBedId (0..N Ward Bed)"
  USER ||--o| FACILITY : "occupantPatientId (0..1)"
  USER ||--o{ AUDITLOG : "actorId (0..N)"
```

---

## 4. Complete Mongoose Data Dictionary

### 4.1 `User` (`backend/models/User.js`, collection: `users`)
| Field | Type | Constraints / Validators | Default / Notes |
| :--- | :--- | :--- | :--- |
| `name` | `String` | `required`, `minlength: 2`, `maxlength: 60`, `match: /^[A-Za-z]+(?: [A-Za-z]+)*$/` | Alphabetic letters & single spaces only |
| `email` | `String` | `required`, `unique`, `lowercase`, `trim` | Validated via `validator.isEmail` |
| `password` | `String` | `required` | Pre-save `bcrypt` hash (10 salt rounds) |
| `role` | `String` | `required`, `enum: ["Admin", "Doctor", "Receptionist", "Patient"]` | `"Patient"` |
| `uhid` | `String` | `unique`, `sparse`, `trim` | Auto-generated `UHID-2026-XXXX` for `Patient` only |
| `phone` | `String` | `unique`, `sparse`, `match: /^[6-9]\d{9}$/` | Rejects repeated digits (`9999999999`) |
| `doctorId` | `ObjectId` | `ref: "doctor"` | `null` (1:1 link when `role === "Doctor"`) |
| `preferences` | `Object` | `darkMode: Boolean`, `theme: enum["Clinical Blue","Emerald Care","High Contrast","Warm Neutral"]` | `false`, `"Clinical Blue"` |
| `image` / `gender` / `dob` / `bloodGroup` / `age` / `address` | Mixed | `age` `0..130` | Demographics + default SVG avatar |

### 4.2 `Doctor` (`backend/model/doctorModel.js`)
| Field | Type | Constraints / Validators | Default / Notes |
| :--- | :--- | :--- | :--- |
| `name` | `String` | `required`, `isValidName` validator | Letters & single spaces |
| `email` | `String` | `required`, `unique` | Matches linked `User.email` |
| `speciality` / `degree` / `experience` / `about` / `image` | `String` | `required` | Defaults: `"General Physician"`, `"MBBS, MD"`, `"5 Years"`, SVG avatar |
| `available` | `Boolean` | — | `true` |
| `fee` / `fees` | `Number` | `fee` `required`, `min: 0` | Kept synchronized in pre-validate hook |
| `cabinCode` | `String` | — | Assigned `CAB-101+` |
| `userId` | `ObjectId` | `ref: "User"` | 1:1 link to `User` |
| `phone` | `String` | — | Synced from linked `User.phone` |
| `slots_booked` | `Object` | — | `{}` (`{ "DD_M_YYYY": ["10:00 AM", ...] }`) |

### 4.3 `Facility` (`backend/models/Facility.js`)
| Field | Type | Constraints / Validators | Default / Notes |
| :--- | :--- | :--- | :--- |
| `unitCode` | `String` | `required`, `unique`, `uppercase`, `trim` | `CAB-101+`, `GEN-01..03`, `SEM-01..02`, `ICU-01..03`, `ADM-01..02` |
| `category` | `String` | `required`, `enum: ["Doctor Cabin", "Ward Bed", "Admin Cabin"]` | Facility type |
| `wardType` | `String` | `required`, `enum: ["OPD", "General Ward", "Semi-Private", "ICU", "Administration"]` | Area / rate tier |
| `dailyRate` | `Number` | `min: 0` | `0` (Cabins), `1200` (General), `2500` (Semi-Private), `5000` (ICU) |
| `status` | `String` | `enum: ["Available", "Occupied", "Maintenance"]` | `"Available"` |
| `assignedDoctorId` / `occupantPatientId` / `occupantAppointmentId` / `assignedAt` | `ObjectId` / `Date` | Refs to `doctor`, `User`, `appointment` | Occupancy & bed-day billing anchors |

### 4.4 `Appointment` (`backend/models/Appointment.js`)
| Field | Type | Constraints / Validators | Notes |
| :--- | :--- | :--- | :--- |
| `patientId` / `userId` / `docId` | `ObjectId` / `String` | `required` | Linked Patient & Doctor |
| `slotDate` / `slotTime` | `String` | `required` | `"DD_M_YYYY"` + `"10:00 AM"` |
| `status` | `String` | `enum: ["Scheduled", "Checked-In", "Completed", "Billed", "Cancelled"]` | Controlled state machine |
| **`bookedAt` / `checkedInAt` / `completedAt` / `billedAt`** | `Date` | `bookedAt` default `Date.now` | **Operational Process KPI timestamps** |
| `cabinCode` / `patientUhid` / `amount` / `payment` | `String` / `Number` / `Boolean` | — | Snapshot & settlement tracking |
| `admissionStatus` / `assignedBedId` / `assignedBedCode` | `String` / `ObjectId` | `enum: ["None", "Pending Bed Allocation", "Admitted", "Discharged"]` | Inpatient bed linkage |

### 4.5 `Consultation` (`backend/models/Consultation.js`)
| Field | Type | Constraints / Validators | Notes |
| :--- | :--- | :--- | :--- |
| `appointmentId` / `patientId` / `doctorId` | `ObjectId` | `patientId`, `doctorId` `required` | Encounter linkage |
| `symptoms` / `diagnosis` / `clinicalNotes` / `followUpDate` | `String` | `diagnosis` `required` | Structured clinical note |
| `medicines` | `[MedicineItem]` | `{ name, dosage, durationDays >= 1, unitPrice >= 0, quantity >= 1 }` | Populated from `MEDICINE_CATALOG` or custom priced |
| `medicineSubtotal` | `Number` | `min: 0` | Auto-computed in pre-save hook |
| `admissionRecommended` / `recommendedWard` | `Boolean` / `String` | `enum: ["General Ward", "Semi-Private", "ICU", null]` | Queues Ward Bed request |

### 4.6 `Bill` (`backend/models/Bill.js`)
| Field | Type | Constraints / Validators | Notes |
| :--- | :--- | :--- | :--- |
| `billNumber` | `String` | `unique`, `sparse` | Auto-generated `BILL-2026-XXXX` |
| `appointmentId` | `ObjectId` | `unique`, `sparse` | Prevents duplicate billing |
| `consultationFee` / `medicines[]` / `medicineTotal` / `bedCharges` / `subtotal` / `gstRate` / `gstAmount` / `grandTotal` | `Number` / `Array` | `min: 0` | Server-computed only (no manual fee input) |
| `status` / `paymentMode` | `String` | `Pending|Paid|Cancelled` · `Cash|Card|UPI|null` | Settlement status |
| **`generatedAt` / `paidAt`** | `Date` | `generatedAt` default `Date.now` | **Billing Turnaround Time (TAT) timestamps** |

### 4.7 `AuditLog` (`backend/models/AuditLog.js`)
| Field | Type | Constraints / Validators | Notes |
| :--- | :--- | :--- | :--- |
| `actorId` | `ObjectId` | `ref: "User"`, default `null` | Initiating user ID (`null` if guest) |
| `actorRole` | `String` | `required`, `enum: ["Admin", "Doctor", "Receptionist", "Patient", "Guest", "System"]` | Actor role at event time |
| `actorName` | `String` | `trim` | Actor display name |
| `action` | `String` | `required`, `uppercase`, `trim` | e.g. `GUEST_BOOKED`, `APPOINTMENT_CHECKED_IN`, `BILL_MARKED_PAID` |
| `entityType` / `entityId` | `String` | `entityType` `required` | Target collection & document ID |
| `details` | `Mixed` | — | Structured metadata snapshot |
| `timestamp` | `Date` | `default: Date.now`, `immutable: true` | **Pre-hooks reject `updateOne`, `updateMany`, `findOneAndUpdate`, `delete*`** |

---

## 5. Complete REST API Reference (`backend/routes/`)

- **Auth (`/api/auth`):** `POST /register` (Public), `POST /login` (Public), `GET /me` (Auth), `PUT /preferences` (Auth).
- **Users (`/api/users`):** `GET/PUT/PATCH /profile` (Auth self), `GET /` (`Admin`), `POST /` (`Admin`), `PUT /:id` (`Admin`), `DELETE /:id` (`Admin`).
- **Patients (`/api/patients`):** `GET /` (`Admin, Receptionist, Doctor`), `GET /:id` (`Admin, Receptionist, Doctor, Patient` self), `GET /:id/history` (`Doctor`), `POST /` (`Admin, Receptionist`).
- **Doctors (`/api/doctors`, `/api/admin`):** `GET /api/doctors` (Public), `GET /api/doctors/:id` (Public), `POST/PUT/DELETE /api/doctors/:id?` (`Admin`), `POST /api/admin/add-doctor` (`Admin`), `POST /api/admin/all-doctors` (`Admin`), `POST /api/admin/change-availability` (`Admin`).
- **Appointments (`/api/appointments`):** `GET /booked-slots` (Public), `POST /public-book` (Public), `GET /my` (`Patient`), `GET /doctor` (`Doctor`), `GET /` (Auth scoped), `GET /:id` (Auth scoped), `POST /` (`Admin, Receptionist, Patient`), `PATCH/PUT /:id/checkin` (`Admin, Receptionist`), `PATCH /:id/reschedule` (`Admin, Receptionist, Patient`), `PUT /:id/complete` (`Doctor`), `PATCH/PUT /:id/cancel` (Auth scoped; `Patient` blocked if `status !== "Scheduled"`).
- **Consultations (`/api/consultations`):** `GET /catalog` (Auth), `POST /`, `PUT /:id`, `DELETE /:id` (`Doctor` only; `403` for Admin/Receptionist/Patient), `GET /my` (`Patient`), `GET /`, `GET /patient/:patientId`, `GET /:id` (`Doctor, Patient`).
- **Facilities (`/api/facilities`):** `GET /` (Auth), `POST /` (`Admin`), `PATCH /:id/status` (`Admin`), `POST /beds/:bedId/allocate` (`Receptionist, Admin`), `POST /beds/:bedId/release` (`Receptionist, Admin`).
- **Billing (`/api/billing`):** `GET /my` (`Patient`), `GET /preview/:appointmentId` (`Receptionist, Admin`), `POST /generate/:appointmentId` (`Receptionist, Admin`), `GET /`, `GET /:id` (`Admin, Receptionist, Patient` — `403` for `Doctor`), `POST /` (`Receptionist, Admin`), `PUT/PATCH /:id/pay` (`Receptionist, Admin`).
- **Dashboard & KPIs (`/api/dashboard`):** `GET /` (Auth scoped), `GET /kpis` (`Admin, Receptionist, Doctor`), `GET /admin` (`Admin`), `GET /doctor` (`Doctor`).
- **Audit Trail (`/api/audit-logs`):** `GET /` (`Admin` only; `403` for `Patient, Receptionist, Doctor`).
