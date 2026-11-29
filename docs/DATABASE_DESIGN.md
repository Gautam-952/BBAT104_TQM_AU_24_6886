# Database Design Document — ArogyaCare HMS
## BBAT104 Total Quality Management Project | Q03 – Improve Usability

---

| Field            | Details                                 |
| :--------------- | :-------------------------------------- |
| **System Name**  | ArogyaCare HMS                          |
| **Course**       | BBAT104 – Fundamentals of TQM           |
| **Quality Goal** | Q03 – Improve Usability                 |
| **Database**     | MongoDB (`arogyacare_hms`) via Mongoose |
| **Date**         | 2026                                    |

---

## 1. Database Configuration

- **Engine:** MongoDB (with automatic `mongodb-memory-server` fallback for zero-config local execution)
- **Database Name:** `arogyacare_hms`
- **Startup Seeder & Reconciler:** `backend/config/seed.js` seeds 6 canonical Doctors (`CAB-101`–`CAB-106`), 4 RBAC roles, 8 Ward Beds, 2 Admin Cabins, and reconciles 1-to-1 `Doctor ↔ User ↔ Doctor Cabin` linkage.

---

## 2. Collections (6 Core Schemas)

1. **`User` (`backend/models/User.js`):**
   - Stores `name`, `email` (unique), `phone` (unique 10-digit Indian mobile), bcrypt `password`, `role` (`Admin`, `Doctor`, `Receptionist`, `Patient`), auto-generated `uhid` (`UHID-2026-XXXX` for Patients), linked `doctorId` (for Doctors), and `preferences` (`darkMode`, 4-preset `theme` enum).
2. **`Doctor` (`backend/model/doctorModel.js`):**
   - Stores `name`, `email` (unique), `phone`, `userId`, `speciality`, `degree`, `experience`, `about`, `available`, `fee` / `fees`, `cabinCode`, `image`, and `slots_booked`.
3. **`Facility` (`backend/models/Facility.js`):**
   - Unified schema for `Doctor Cabin` (`CAB-101+`), `Ward Bed` (`GEN-01..03`, `SEM-01..02`, `ICU-01..03`), and `Admin Cabin` (`ADM-01..02`), tracking `status` (`Available`, `Occupied`, `Maintenance`), `assignedDoctorId`, `occupantPatientId`, and `dailyRate`.
4. **`Appointment` (`backend/models/Appointment.js`):**
   - Links `patientId` and `docId` with `slotDate`, `slotTime`, `cabinCode`, `status` (`Scheduled`, `Checked-In`, `Completed`, `Billed`, `Cancelled`), `admissionStatus`, `bedId`, and `bedDays`.
5. **`Consultation` (`backend/models/Consultation.js`):**
   - Links `appointmentId`, `patientId`, and `doctorId`, storing `symptoms`, `diagnosis`, `clinicalNotes`, priced `medicines[]`, and inpatient `admissionRecommended` + `recommendedWard`.
6. **`Bill` (`backend/models/Bill.js`):**
   - Stores `billNumber` (`INV-2026-XXXX`), itemized `consultationFee`, `medicines[]`, `medicineTotal`, `bedCharges`, `subtotal`, `gstRate` (`0.05`), `gstAmount`, `grandTotal`, and payment `status` (`Pending`, `Paid`, `Cancelled`).
