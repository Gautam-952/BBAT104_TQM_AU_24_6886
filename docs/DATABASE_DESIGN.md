# Database Design Specification — ArogyaCare HMS
## BBAT104 Total Quality Management Project | Q03 – Improve Usability

---

## 1. Engine & Entity-Relationship (ER) Diagram

- **Database Engine:** MongoDB (`arogyacare_hms`), connected via Mongoose (`backend/config/mongodb.js`), with zero-config `mongodb-memory-server` fallback when `MONGODB_URI` is unset or unreachable.
- **Collections:** `users`, `doctors`, `facilities`, `appointments`, `consultations`, `bills`.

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
```

---

## 2. Collection-by-Collection Field Specifications

### 2.1 `User` (`backend/models/User.js`, collection: `users`)
| Field | Type | Constraints / Indexes | Default / Rules |
| :--- | :--- | :--- | :--- |
| `name` | `String` | `required`, `trim`, `minlength: 2`, `maxlength: 60`, `match: /^[A-Za-z]+(?: [A-Za-z]+)*$/` | Alphabetic letters & single spaces only |
| `email` | `String` | `required`, `unique`, `lowercase`, `trim` | Validated via `validator.isEmail` |
| `password` | `String` | `required` | Pre-save hashed via `bcrypt` (salt rounds `10`) |
| `role` | `String` | `required`, `enum: ["Admin", "Doctor", "Receptionist", "Patient"]` | `"Patient"` (forced on public register) |
| `uhid` | `String` | `unique`, `sparse`, `trim` | Auto-generated `UHID-2026-XXXX` for `Patient` only; `undefined` for staff |
| `phone` | `String` | `unique`, `sparse`, `trim`, `match: /^[6-9]\d{9}$/` | Rejects repeated dummy digits (`9999999999`) |
| `image` | `String` | — | Default inline SVG avatar |
| `address` | `Object` | — | `{ line1: "", line2: "" }` |
| `age` | `Number` | `min: 0`, `max: 130` | `null` |
| `gender` | `String` | — | `"Not Selected"` |
| `dob` | `String` | — | `"Not Selected"` |
| `bloodGroup` | `String` | — | `""` |
| `doctorId` | `ObjectId` | `ref: "doctor"` | `null` (populated 1:1 when `role === "Doctor"`) |
| `preferences.darkMode` | `Boolean` | — | `false` |
| `preferences.theme` | `String` | `enum: ["Clinical Blue", "Emerald Care", "High Contrast", "Warm Neutral"]` | `"Clinical Blue"` |
| `createdAt` | `Date` | — | `Date.now` |

### 2.2 `Doctor` (`backend/model/doctorModel.js`)
| Field | Type | Constraints / Indexes | Default / Rules |
| :--- | :--- | :--- | :--- |
| `name` | `String` | `required`, `trim`, `isValidName` validator | Letters and spaces only |
| `email` | `String` | `required`, `unique` | Matches linked `User.email` |
| `password` | `String` | `required` | Placeholder link marker (`User.password` handles auth) |
| `image` | `String` | `required` | Clinical SVG avatar or uploaded URL |
| `speciality` | `String` | `required` | Default `"General Physician"` |
| `degree` | `String` | `required` | Default `"MBBS, MD"` |
| `experience` | `String` | `required` | Default `"5 Years"` |
| `about` | `String` | `required` | Clinical bio |
| `available` | `Boolean` | — | `true` |
| `fee` / `fees` | `Number` | `fee` `required`, `min: 0` | Pre-validate hook keeps `fee` & `fees` synced |
| `cabinCode` | `String` | — | `""` (assigned `CAB-101+`) |
| `userId` | `ObjectId` | `ref: "User"` | `null` (1:1 link to Doctor's login `User`) |
| `phone` | `String` | — | `""` (synced with linked `User.phone`) |
| `address` | `Object` | `required` | `{ line1: "CAB-XXX, OPD Wing", line2: "ArogyaCare Medical Center" }` |
| `date` | `Number` | `required` | Creation epoch timestamp (used for newest-first sort) |
| `slots_booked` | `Object` | — | `{}` (`{ "DD_M_YYYY": ["10:00 AM", ...] }`) |

### 2.3 `Facility` (`backend/models/Facility.js`)
| Field | Type | Constraints / Indexes | Default / Rules |
| :--- | :--- | :--- | :--- |
| `unitCode` | `String` | `required`, `unique`, `trim`, `uppercase` | e.g., `CAB-101`, `ADM-01`, `GEN-01`, `SEM-01`, `ICU-01` |
| `label` | `String` | `trim` | `""` |
| `category` | `String` | `required`, `enum: ["Doctor Cabin", "Ward Bed", "Admin Cabin"]` | Unit classification |
| `wardType` | `String` | `required`, `enum: ["OPD", "General Ward", "Semi-Private", "ICU", "Administration"]` | Sub-unit location |
| `dailyRate` | `Number` | `min: 0` | `0` (Cabins), `1200` (General), `2500` (Semi-Private), `5000` (ICU) |
| `status` | `String` | `enum: ["Available", "Occupied", "Maintenance"]` | `"Available"` |
| `assignedDoctorId` | `ObjectId` | `ref: "doctor"` | `null` (set for `Doctor Cabin`) |
| `occupantPatientId` | `ObjectId` | `ref: "User"` | `null` |
| `occupantAppointmentId` | `ObjectId` | `ref: "appointment"` | `null` |
| `assignedAt` | `Date` | — | `null` |
| `createdAt` | `Date` | — | `Date.now` |

### 2.4 `Appointment` (`backend/models/Appointment.js`)
| Field | Type | Constraints / Indexes | Default / Rules |
| :--- | :--- | :--- | :--- |
| `patientId` | `ObjectId` | `ref: "User"` | Backfilled from `userId` in pre-validate hook |
| `userId` | `String` | `required` | String representation of `patientId` |
| `docId` | `String` | `required` | Target `Doctor._id` |
| `slotDate` | `String` | `required` | `"DD_M_YYYY"` format |
| `slotTime` | `String` | `required` | e.g., `"10:00 AM"` |
| `userData` / `docData` | `Object` | `required` | Sanitized snapshots at booking time |
| `patientUhid` | `String` | — | `""` |
| `cabinCode` | `String` | — | Doctor's assigned `CAB-XXX` |
| `amount` | `Number` | `required` | Doctor consultation fee snapshot |
| `date` | `Number` | `required` | Booking epoch timestamp |
| `status` | `String` | `enum: ["Scheduled", "Checked-In", "Completed", "Billed", "Cancelled"]` | `"Scheduled"` (kept synced with `checkedIn`, `isCompleted`, `cancelled`) |
| `payment` | `Boolean` | — | `false` (becomes `true` when bill is `Paid`) |
| `notes` | `String` | — | `""` |
| `admissionStatus` | `String` | `enum: ["None", "Pending Bed Allocation", "Admitted", "Discharged"]` | `"None"` |
| `assignedBedId` | `ObjectId` | `ref: "Facility"` | `null` |
| `assignedBedCode` | `String` | — | `""` |

### 2.5 `Consultation` (`backend/models/Consultation.js`)
| Field | Type | Constraints / Indexes | Default / Rules |
| :--- | :--- | :--- | :--- |
| `appointmentId` | `ObjectId` | `ref: "appointment"` | `null` |
| `patientId` | `ObjectId` | `ref: "User"`, `required` | Target Patient |
| `patientName` / `patientUhid` | `String` | `patientName` `required` | Snapshot at consultation |
| `doctorId` | `ObjectId` | `ref: "User"`, `required` | Authoring Doctor User |
| `doctorProfileId` / `doctorName` | `String` | `doctorName` `required` | Authoring Doctor Profile |
| `symptoms` / `diagnosis` / `clinicalNotes` | `String` | `diagnosis` `required`, `trim` | Clinical record text |
| `medicines` | `[MedicineItem]` | Sub-schema `{ name, dosage, durationDays >= 1, unitPrice >= 0, quantity >= 1 }` | `[]` |
| `medicineSubtotal` | `Number` | `min: 0` | Auto-summed in pre-save hook (`unitPrice * quantity`) |
| `admissionRecommended` | `Boolean` | — | `false` |
| `recommendedWard` | `String` | `enum: ["General Ward", "Semi-Private", "ICU", null]` | `null` |
| `followUpDate` | `String` | — | `""` |

### 2.6 `Bill` (`backend/models/Bill.js`)
| Field | Type | Constraints / Indexes | Default / Rules |
| :--- | :--- | :--- | :--- |
| `billNumber` | `String` | `unique`, `sparse` | Auto-generated `BILL-2026-XXXX` in pre-validate hook |
| `appointmentId` | `ObjectId` | `ref: "appointment"`, `unique`, `sparse` | Prevents duplicate billing per appointment |
| `consultationId` | `ObjectId` | `ref: "Consultation"` | `null` |
| `patientId` | `ObjectId` | `ref: "User"`, `required` | Target Patient |
| `patientName` / `patientUhid` | `String` | `patientName` `required` | Snapshot |
| `doctorId` / `doctorName` | `String` | — | Doctor metadata |
| `consultationFee` | `Number` | `required`, `min: 0` | Locked from `Doctor.fees` |
| `medicines` | `[BilledMedicine]` | `{ name, dosage, durationDays, unitPrice, quantity, lineTotal }` | `[]` |
| `medicineTotal` | `Number` | `required`, `min: 0` | `0` |
| `bedCode` / `bedWardType` / `bedDays` / `bedDailyRate` / `bedCharges` | `String` / `Number` | `min: 0` | Inpatient stay breakdown (`0` for OPD-only) |
| `subtotal` | `Number` | `required`, `min: 0` | `consultationFee + medicineTotal + bedCharges` |
| `gstRate` / `gstAmount` | `Number` | `required`, `min: 0` | Default `gstRate: 0.05` (`5%`) |
| `grandTotal` / `totalAmount` | `Number` | `required`, `min: 0` | `subtotal + gstAmount` (kept in sync via pre-validate) |
| `status` | `String` | `enum: ["Pending", "Paid", "Cancelled"]` | `"Pending"` |
| `paymentMode` | `String` | `enum: ["Cash", "Card", "UPI", null]` | `null` |
| `paidAt` | `Date` | — | `null` |
| `createdBy` | `ObjectId` | `ref: "User"` | `null` |

---

## 3. State Machines & Referential Integrity Rules

1. **Appointment Lifecycle (`Appointment.status`):**
   - `Scheduled` → `Checked-In` (Receptionist/Admin check-in; locks Cabin as `Occupied`)
   - `Checked-In` → `Completed` (Doctor consultation submission; releases Cabin to `Available`)
   - `Completed` → `Billed` (Receptionist bill generation; unique `Bill.appointmentId` prevents double-billing)
   - `Scheduled` → `Cancelled` (frees `Doctor.slots_booked`; Patients receive `400 Bad Request` if status is already `Checked-In`, `Completed`, or `Billed`).
2. **Facility Occupancy (`Facility.status`):**
   - `Doctor Cabin`: Paired 1-to-1 with a `Doctor` via `assignedDoctorId`; toggled `Occupied` ↔ `Available` by OPD check-in and consultation completion.
   - `Ward Bed`: Allocated strictly when `status === "Available"` (`409 Conflict` if `Occupied` or `Maintenance`); discharged back to `Available` when the associated `Bill` is marked `Paid` or released explicitly.
3. **1-to-1 Doctor Deletion Integrity:**
   - Deleting a Doctor via either `DELETE /api/users/:id` or `DELETE /api/doctors/:id` atomically deletes the linked `User`, `Doctor`, and `Doctor Cabin` (`Facility`), preventing orphaned profiles or dangling cabins.
