# 02 — Software Requirements Specification & Traceability Matrix
## ArogyaCare HMS — BBAT104 Total Quality Management Project (Q03: Improve Usability)

---

## 1. Test-Ready Software Requirements (`SR-*`)

Every requirement below is implemented in the current MERN codebase and verified by automated assertions or UI checks:

| ID | Requirement Specification | Priority |
| :--- | :--- | :---: |
| **`SR-PAT-001`** | The system shall enforce alphabetic-only names (`^[A-Za-z]+(?: [A-Za-z]+)*$`, 2–60 chars) and 10-digit Indian mobile numbers (`^[6-9]\d{9}$`, rejecting repeated dummy digits), auto-generating a unique `UHID-2026-XXXX` exclusively for `Patient` accounts and blocking duplicate email/phone (`409 Conflict`). | **P0** |
| **`SR-AUTH-002`** | Public self-registration (`POST /api/auth/register`) shall strip any client-supplied `role` and force `role = "Patient"`; authenticated API requests shall validate HMAC JWTs and enforce strict `403 Forbidden` guards via `authorizeRoles(...)`. | **P0** |
| **`SR-APT-003`** | `GET /api/doctors` and `GET /api/appointments/booked-slots` shall be publicly accessible without JWT; `GET /api/appointments/booked-slots` shall return occupied dates/times with zero patient PII; past dates (`400`) and occupied slots (`409`) shall be rejected. | **P0** |
| **`SR-GST-004`** | `POST /api/appointments/public-book` shall validate slot availability first, auto-create a new `Patient` (`UHID-2026-XXXX`, temporary password `Welcome@123`, `isNewUser: true`, JWT returned) when no matching `phone`/`email` exists, or link to the existing `UHID` (`isNewUser: false`) without creating duplicate accounts. | **P0** |
| **`SR-OPD-005`** | Appointments shall follow the controlled state machine `Scheduled → Checked-In → Completed → Billed` (or `Cancelled`). Patients may cancel ONLY while `status === "Scheduled"` (`400` after check-in or consultation). | **P0** |
| **`SR-CLN-006`** | Only `Doctor` may submit consultations (`POST /api/consultations`), strictly requiring a `Checked-In` appointment assigned to `req.user.doctorId`, storing structured priced `medicines[]`, updating status to `Completed`, and releasing the occupied `Doctor Cabin`. | **P0/P1** |
| **`SR-FAC-007`** | Every Doctor shall maintain a 1-to-1 `Doctor ↔ User ↔ Doctor Cabin` link. Check-in marks the cabin `Occupied`; Ward Beds (`General Ward` ₹1,200/d, `Semi-Private` ₹2,500/d, `ICU` ₹5,000/d) reject double-allocation or `Maintenance` beds (`409`). | **P2** |
| **`SR-BIL-008`** | Manual fee override is prohibited. Billing preview/generation (`Receptionist`, `Admin`) auto-computes `Doctor.fees + medicines + (bedDays * dailyRate) + 5% GST`. Collecting payment (`PUT/PATCH /api/billing/:id/pay`) transitions `Pending → Paid` and discharges any occupied Ward Bed. Doctor gets `403` on all billing endpoints. | **P0** |
| **`SR-KPI-009`** | `GET /api/dashboard/kpis` shall compute live **Average OPD Waiting Time** `(completedAt - checkedInAt)` vs. `15 min` target, **Billing TAT** `(paidAt - generatedAt)` vs. `10 min` target, and **Cabin / Ward Bed Utilization %**, surfacing `On Target` or `Breach` badges. | **P0/QI** |
| **`SR-AUD-010`** | An immutable append-only `AuditLog` shall record key workflow transitions (`GUEST_BOOKED`, `PATIENT_REGISTERED`, `APPOINTMENT_CHECKED_IN`, `CONSULTATION_COMPLETED`, `BED_ALLOCATED`, `BED_DISCHARGED`, `BILL_GENERATED`, `BILL_MARKED_PAID`, `DOCTOR_PROVISIONED`); `GET /api/audit-logs` shall allow `Admin` only (`403` for other roles). | **P0/Sec** |
| **`SR-UX-011`** | The React UI (`Q03`) shall provide persisted Dark Mode, 4 server-validated theme presets (`Clinical Blue`, `Emerald Care`, `High Contrast`, `Warm Neutral`) with zero arbitrary hex input, multi-field search filters, Calendar views, responsive zero-overflow header, and `refreshHospitalData()` live auto-sync. | **P1/Q03** |

---

## 2. Requirements Traceability Matrix (RTM)

| Stakeholder Requirement | `SR` ID | Business Process | DB Collection(s) | Backend API Route(s) | Frontend Component(s) | Verification (`rbac_auth.test.js` / Build) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Error-free patient intake without duplicates | `SR-PAT-001` | Patient Search → Validate → Auto-UHID | `User` | `POST /api/auth/register`, `POST /api/patients` | `Login.jsx`, `PatientsWorkspace.jsx`, `validators.js` | Tests #1, #3, #7 |
| Strict role boundaries & credential security | `SR-AUTH-002` | Login → JWT Issue → Route Guard | `User` | `POST /api/auth/login`, `GET /api/auth/me`, `/api/users/*` | `Login.jsx`, `App.jsx` (`ProtectedRoute`), `UsersManagement.jsx` | Tests #2, #3, #4, #6, #8 |
| Public slot visibility without PII exposure | `SR-APT-003` | Browse Doctors → Inspect Slots → Conflict Lock | `Doctor`, `Appointment` | `GET /api/doctors`, `GET /api/appointments/booked-slots` | `Doctors.jsx`, `Appointments.jsx`, `AppContext.jsx` | Tests #8, #9, #10 |
| Zero-login guest booking + instant account | `SR-GST-004` | Guest Slot Pick → Dedup → Book + Auto-UHID | `User`, `Appointment`, `Doctor` | `POST /api/appointments/public-book` | `Appointments.jsx` (Guest Form + Credential Modal) | Test #10 |
| Controlled OPD visit progression | `SR-OPD-005` | Scheduled → Checked-In → Completed → Billed | `Appointment` | `POST/PATCH/PUT /api/appointments/*` | `AppointmentsWorkspace.jsx`, `MyAppointments.jsx` | Tests #5, #8 |
| Safe doctor prescribing & history context | `SR-CLN-006` | Checked-In Queue → Dx + Priced Rx | `Consultation`, `Appointment` | `POST /api/consultations`, `GET /api/patients/:id/history` | `ConsultationsWorkspace.jsx`, `PatientsWorkspace.jsx` | Tests #5, #8 |
| Synchronized Doctor Cabins & Ward Beds | `SR-FAC-007` | Startup Reconcile → Cabin Occupy/Release → Bed | `Doctor`, `User`, `Facility` | `GET/POST/PATCH /api/facilities/*`, `/api/doctors/*`, `/api/users/*` | `FacilitiesWorkspace.jsx`, `DoctorsManagement.jsx`, `UsersManagement.jsx` | Tests #1, #5, #9, #11 |
| Automated GST invoicing & bed discharge | `SR-BIL-008` | Preview → Generate `BILL-2026-XXXX` → Pay → Discharge | `Bill`, `Appointment`, `Facility` | `GET/POST /api/billing/preview\|generate`, `PATCH /api/billing/:id/pay` | `BillingWorkspace.jsx`, `AppointmentsWorkspace.jsx`, `MyAppointments.jsx` | Tests #5, #6 |
| Real-time process TAT & wait-time control | `SR-KPI-009` | Event Timestamps → Live KPI Threshold Check | `Appointment`, `Bill`, `Facility` | `GET /api/dashboard/kpis`, `GET /api/dashboard/*` | `DashboardWorkspace.jsx` (Live Operational KPIs) | Test #12 |
| Tamper-proof governance audit trail | `SR-AUD-010` | Append Event → Immutable Store → Admin Inspect | `AuditLog` | `GET /api/audit-logs` | `AuditLogsWorkspace.jsx` (`/admin/audit-logs`) | Test #12 |
| Accessible clinical ergonomics (`Q03`) | `SR-UX-011` | Theme Sync → Auto-Refresh → Calendar/Filters | `User.preferences` | `PUT /api/auth/preferences` | `Navbar.jsx`, `MyProfile.jsx`, `CalendarView.jsx`, `AppContext.jsx` | Test #8 + `vite build` |

---

## 3. As-Is vs. To-Be Workflows & State Machines

### 3.1 As-Is Pain Points vs. To-Be Automated Flow
- **As-Is (Manual / Legacy):** Walk-in patients waited while clerks searched paper registers or created duplicate profiles; two operators booked the same doctor time slot; doctors wrote unpriced free-text prescriptions; billing clerks manually summed fees and bed days; management saw only static headcounts without wait times or audit trails.
- **To-Be (ArogyaCare HMS):** Guest or registered patient picks a live free slot (`409` locked) → Receptionist checks in (`Checked-In`, `CAB-10X` becomes `Occupied`, `checkedInAt` recorded) → Doctor reviews patient history and submits diagnosis + priced `medicines[]` (`Completed`, `CAB-10X` released, `completedAt` recorded) → Receptionist allocates any recommended `Ward Bed` (`Available → Occupied`) → Receptionist generates auto-calculated GST bill (`Billed`, `generatedAt` / `billedAt` recorded) and marks `Paid` (`paidAt` recorded, Ward Bed auto-discharged) → Admin monitors timestamp KPIs & immutable `AuditLog`.

### 3.2 Controlled State Machines
- **Appointment State Machine:**
  `Scheduled` *(bookedAt)* ──▶ `Checked-In` *(checkedInAt; Cabin Occupied)* ──▶ `Completed` *(completedAt; Cabin Available)* ──▶ `Billed` *(billedAt; Bill Generated)*
  *(Optional branch: `Scheduled` ──▶ `Cancelled` for Patient; `Scheduled | Checked-In` ──▶ `Cancelled` for Staff, releasing slot)*
- **Facility Unit States:**
  `Available` ◀──▶ `Occupied` *(Doctor Cabin on Check-In/Consultation; Ward Bed on Allocate/Discharge or Bill Paid)*; `Available` ◀──▶ `Maintenance` *(Admin toggle only; blocked when `Occupied`)*.
- **Bill States:**
  `Pending` *(generatedAt)* ──▶ `Paid` *(paidAt, paymentMode: Cash | Card | UPI)*.

---

## 4. 4-Role Frozen RBAC Matrix

| Resource / Action | Public Guest | Patient | Receptionist | Doctor | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Browse Doctors & Booked Slots (`GET /api/doctors`, `/booked-slots`) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Guest Auto-Book (`POST /api/appointments/public-book`) | ✅ | ✅ | — | — | — |
| Book Appointment (`POST /api/appointments`) | ❌ (`401`) | ✅ (Self) | ✅ | ❌ (`403`) | ✅ |
| Cancel `Scheduled` Appointment | ❌ (`401`) | ✅ (Own `Scheduled` only) | ✅ | ✅ (Own only) | ✅ |
| Check-In Patient (`PATCH /api/appointments/:id/checkin`) | ❌ (`401`) | ❌ (`403`) | ✅ | ❌ (`403`) | ✅ |
| Write Diagnosis & Rx (`POST /api/consultations`) | ❌ (`401`) | ❌ (`403`) | ❌ (`403`) | ✅ (Own `Checked-In` only) | ❌ (`403`) |
| Allocate / Discharge Ward Beds | ❌ (`401`) | ❌ (`403`) | ✅ | ❌ (`403`) | ✅ |
| Generate / Collect Payment on Bills | ❌ (`401`) | ❌ (`403`) | ✅ | ❌ (`403`) | ✅ (Audit UI Read-Only) |
| Manage Users, Doctors & Maintenance (`/api/users`, `/api/doctors`) | ❌ (`401`) | ❌ (`403`) | ❌ (`403`) | ❌ (`403`) | ✅ |
| View Timestamp KPIs (`/api/dashboard/kpis`) | ❌ (`401`) | ❌ (`403`) | ✅ | ✅ | ✅ |
| View Immutable Audit Trail (`/api/audit-logs`) | ❌ (`401`) | ❌ (`403`) | ❌ (`403`) | ❌ (`403`) | ✅ |
