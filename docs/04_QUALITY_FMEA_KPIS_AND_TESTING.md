# 04 — Review 3 Artefacts: SIPOC, CTQ Tree, FMEA Risk Audit, Defect Log & Verification
## ArogyaCare HMS — BBAT104 Total Quality Management Project (Q03: Improve Usability | 15 Marks — CO2)

---

## 1. SIPOC Process Map (5-Step Automated OPD / Facility / Billing Journey)

| **S — Suppliers** | **I — Inputs** | **P — Process (Automated 5-Step Flow)** | **O — Outputs** | **C — Customers** |
| :--- | :--- | :--- | :--- | :--- |
| Public Guest / Registered Patient; Reception Desk; Hospital Admin (Doctor & Facility Master) | Validated Name & 10-digit Mobile; Doctor ID + Cabin; Free Date/Time Slot (`DD_M_YYYY`) | **Step 1 — Book (`Scheduled`):** Public `/doctors` or Portal checks `booked-slots`, validates regex/past-date (`400`/`409`), assigns `UHID-2026-XXXX` if new (`bookedAt` recorded). | Confirmed slot, `UHID-2026-XXXX`, simulated SMS/Email credentials (`Welcome@123`), `AuditLog: GUEST_BOOKED` | Patient / Guest Visitor; Doctor Queue; Reception Desk |
| Patient arriving at OPD Desk; Receptionist; `Facility` Doctor Cabin (`CAB-101+`) | Appointment ID (`Scheduled`); Doctor Cabin status (`Available`) | **Step 2 — Check-In (`Checked-In`):** Receptionist clicks Check-In (`PATCH /checkin`); Cabin atomically marked `Occupied` (`409` if busy); `checkedInAt` recorded. | Live OPD Queue entry, Cabin `Occupied`, `AuditLog: APPOINTMENT_CHECKED_IN` | Consulting Doctor; Patient in Waiting Area |
| Consulting Doctor (`doctorId`); Patient History; Structured `MEDICINE_CATALOG` | `Checked-In` Appointment; Symptoms, Diagnosis, Priced Medicines, Optional Ward Request | **Step 3 — Consultation (`Completed`):** Doctor writes Dx + priced `medicines[]` (`POST /api/consultations`), releases Cabin -> `Available`, sets `completedAt`. | Digital Prescription (`Consultation`), Released Cabin, Optional IPD Bed Request, `AuditLog: CONSULTATION_COMPLETED` | Patient; Reception Billing & Bed Desk |
| Receptionist; `Facility` Ward Beds (`GEN`/`SEM`/`ICU`); Consultation Rx | `Completed` Visit; Recommended Ward Type; Available Ward Bed | **Step 4 — Ward Bed Allocation *(If IPD Admitted)*:** Receptionist allocates `Available` Ward Bed (`POST /beds/:bedId/allocate`), locking single bed per patient (`409` conflict guard). | `Admitted` Bed Assignment (`bedCode`, `dailyRate`, `assignedAt`), `AuditLog: BED_ALLOCATED` | Inpatient; Nursing/Ward Operations; Billing Desk |
| Receptionist; `Doctor.fees`; `Consultation.medicines`; `Facility.dailyRate` | `Completed` Appointment; Locked Doctor Fee + Rx Total + Bed Days + GST % | **Step 5 — Auto-Billing & Discharge (`Billed → Paid`):** Preview & Generate (`BILL-2026-XXXX`, `generatedAt`), then Collect Payment (`Cash`/`Card`/`UPI`, `paidAt`), discharging Ward Bed -> `Available`. | Itemized GST Invoice (`Pending`/`Paid`), Patient Receipt View, Discharged Bed, `AuditLog: BILL_*` & `BED_DISCHARGED` | Patient (Read-Only Receipt); Hospital Admin Finance Audit; Quality Manager KPIs |

---

## 2. CTQ (Critical-to-Quality) Tree for Quality Goal **Q03 — Improve Usability**

```text
                       ┌──────────────────────────────────────────┐
                       │   NEED: Ergonomic, Error-Free Hospital   │
                       │   Usability Across 4 Roles (Q03 Goal)    │
                       └────────────────────┬─────────────────────┘
         ┌──────────────────────────────────┼──────────────────────────────────┐
         ▼                                  ▼                                  ▼
┌─────────────────────┐          ┌─────────────────────┐          ┌─────────────────────┐
│ DRIVER 1:           │          │ DRIVER 2:           │          │ DRIVER 3:           │
│ Visual Ergonomics & │          │ Zero-Ambiguity Nav  │          │ Error-Proof OPD     │
│ Low Eye Strain      │          │ & Live Visibility   │          │ Automation          │
└─────────┬───────────┘          └─────────┬───────────┘          └─────────┬───────────┘
          │                                │                                │
   • Persisted Dark Mode            • 3-Zone Responsive Nav          • 0 Slot Double-Bookings
     (#0f172a / #f8fafc)              (0px horizontal page             (UI disabled + 409 lock)
   • 4 Curated Accessible             scroll: 390px..1440px)         • 0 Manual Billing Errors
     Themes (No Raw Hex)            • <1s Search Filters &             (Doctor.fees + Rx + GST)
     (400 Bad Request guard)          Daily/Wk/Mo Calendars          • 1:1 Doctor-User-Cabin Sync
                                    • Live Process KPIs                (6/6/6 Parity + Auto-Refresh)
```

| Need | Quality Driver | Measurable CTQ Parameter | Target / Threshold | Verified Implementation |
| :--- | :--- | :--- | :--- | :--- |
| Low shift fatigue | Visual Ergonomics | Light/Dark Mode toggle + Curated Themes | `2` modes + `4` strict accessible presets | `AppContext.jsx`, `User.js` enum, `Navbar.jsx` popover |
| No clipped controls | Responsive Layout | Page horizontal overflow (`scrollWidth <= innerWidth`) | `0` horizontal page slide (`390px`–`1440px`) | `index.css` (`overflow-x: hidden`), `App.jsx`, `Navbar.jsx` |
| Rapid record lookup | Search & Scheduling | Multi-criteria live search & calendar views | Instant filter across UHID, Doctor, Status, Cabin | `Doctors.jsx`, `CalendarView.jsx`, `*Workspace.jsx` |
| Mistake-proof entry | Poka-Yoke Integrity | Double-booking / manual fee discrepancy / invalid phone rate | `0%` slot conflicts, `0%` manual fee overrides, `400`/`409` blocks | `validators.js`, `appointmentController.js`, `billingController.js` |
| Process speed | Operational TAT KPIs | Avg OPD Wait & Billing Turnaround (from DB timestamps) | OPD Wait `≤ 15 mins`; Billing TAT `≤ 10 mins` | `GET /api/dashboard/kpis`, `DashboardWorkspace.jsx` |

---

## 3. FMEA Risk Matrix ($\text{RPN} = \text{Severity} \times \text{Occurrence} \times \text{Detection}$)

Scale (`1–10`): $S$ = Impact Severity, $O$ = Likelihood Before/After Control, $D$ = Likelihood Failure Escapes Detection ($1$ = immediately caught/blocked).

| ID | Failure Mode | Potential Effect | Root Cause | Initial $S$ | Initial $O$ | Initial $D$ | **Initial RPN** | Implemented Poka-Yoke / RBAC Control | Post $S$ | Post $O$ | Post $D$ | **Post RPN** |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :--- | :-: | :-: | :-: | :-: |
| `FM-01` | Duplicate Patient `UHID` / phone registration | Split clinical history & billing confusion | Missing phone uniqueness check on walk-in/guest intake | 8 | 6 | 5 | **240** | `PHONE_REGEX` + unique sparse index + `public-book` phone/email lookup + `409` duplicate alert | 8 | 1 | 1 | **8** |
| `FM-02` | Appointment slot double-booking | Two patients arrive for same doctor & slot | Concurrent submissions or unblocked UI times | 8 | 7 | 4 | **224** | Live `/booked-slots` disabled UI + server `assertSlotBookable` `409 Conflict` | 8 | 1 | 2 | **16** |
| `FM-03` | Double Ward Bed or Doctor Cabin assignment | Two patients assigned same bed/cabin | Unchecked facility status during check-in/admission | 8 | 5 | 5 | **200** | `Facility.status === "Available"` guard + single-bed-per-patient check (`409`) | 8 | 1 | 2 | **16** |
| `FM-04` | Manual fee entry discrepancy (₹500 vs ₹600) | Revenue leakage or patient overcharge disputes | Editable invoice fee box & manual medicine math | 7 | 7 | 5 | **245** | Removed manual fee entry; `computeItemizedBreakdown` pulls `Doctor.fees` + Rx + Bed Days + `5%` GST | 7 | 1 | 1 | **7** |
| `FM-05` | Premature consultation or out-of-order billing | Rx written without arrival or bill created without Rx | Missing server transition checks | 7 | 5 | 5 | **175** | Strict state machine: Rx requires `Checked-In`; Bill requires `Completed` (`400`) | 7 | 1 | 2 | **14** |
| `FM-06` | Unauthorized RBAC action (Patient paying / Staff Rx) | Financial tampering or unauthorized clinical edits | UI-only hiding without API route protection | 9 | 5 | 4 | **180** | Server `authenticate` + `authorizeRoles(...)` (`403 Forbidden`) + Patient payment buttons hidden | 9 | 1 | 1 | **9** |
| `FM-07` | Numeric name / 9-digit dummy phone corruption | Unusable UHID demographics & unreachable alerts | Unvalidated free-text signup inputs | 6 | 8 | 4 | **192** | `NAME_REGEX`, `PHONE_REGEX`, `REPEATED_DIGITS_REGEX` in client & Mongoose (`400`) | 6 | 1 | 1 | **6** |
| `FM-08` | Post-check-in appointment cancellation | Ghost queue entries after doctor consultation started | Cancel action enabled for all statuses | 6 | 5 | 5 | **150** | Backend blocks Patient cancel when `status !== "Scheduled"` (`400`); UI hides button | 6 | 1 | 1 | **6** |
| `FM-09` | Doctor roster desync across Admin & Patient views | Newly onboarded doctors invisible on `/doctors` | Unlinked `Doctor` vs `User` records & stale React cache | 6 | 6 | 5 | **180** | Startup 1:1 `User↔Doctor↔Cabin` reconciler, atomic CRUD, `refreshHospitalData()` sync | 6 | 1 | 2 | **12** |
| `FM-10` | Low-contrast hex theme / horizontal navbar overflow | Unreadable contrast & horizontal viewport slide at `1024px` | Arbitrary `<input type="color">` & wide desktop navbar | 5 | 6 | 4 | **120** | Locked 4 accessible presets (`400` on hex) + `overflow-x-hidden` compact 3-zone header | 5 | 1 | 2 | **10** |
| **Total** | **10 Core Clinical & Operational Risks** | — | — | — | — | — | **1,906** | **All 10 Controls Enforced in Production Code** | — | — | — | **104** |

- **Overall Aggregate Risk Reduction:** $\frac{1906 - 104}{1906} = \mathbf{94.5\%\ RPN\ Reduction}$.

---

## 4. Standardized Defect Logging Matrix (`DEF-001` to `DEF-010`)

| Defect ID | Category | Defect Description | Severity | Count | Resolution / Poka-Yoke Fix | Status |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: |
| `DEF-001` | RBAC & State Guards | Public `/api/auth/register` previously allowed `role: "Admin"` privilege escalation if sent in JSON body | Critical | 2 | Forced `role = "Patient"` & ignored client role in `authController.register` | **Closed** |
| `DEF-002` | RBAC & State Guards | Patient & Doctor could access/attempt billing payment endpoints without immediate `403` guard | Critical | 3 | Locked `/api/billing/:id/pay` to `Receptionist, Admin`; blocked Doctor from all billing (`403`); removed Patient pay button | **Closed** |
| `DEF-003` | RBAC & State Guards | Consultation endpoint accepted visits prior to reception check-in | High | 3 | Enforced `appt.status === "Checked-In"` in `createConsultation` (`400 Bad Request`) | **Closed** |
| `DEF-004` | RBAC & State Guards | Patient could cancel an appointment after check-in or consultation completion | Medium | 3 | Blocked Patient cancel whenever `status !== "Scheduled"` (`400`) & hid UI Cancel button | **Closed** |
| `DEF-005` | Input & Billing Validation | Numeric names (`"00001Raghav Jindal"`), 9-digit phones (`"999999999"`), & repeated dummy digits passed validation | High | 3 | Enforced `NAME_REGEX` & `PHONE_REGEX` in Mongoose + `validators.js` (`400`) | **Closed** |
| `DEF-006` | Input & Billing Validation | Manual bill fee input created ₹500 vs ₹600 mismatches and ignored prescribed medicines | High | 3 | Replaced manual input with `computeItemizedBreakdown` (`Doctor.fees + medicines + bedDays + GST`) | **Closed** |
| `DEF-007` | Input & Billing Validation | Concurrent slot bookings or double Ward Bed allocations risked overlapping assignments | Critical | 3 | Added `409 Conflict` slot/bed/cabin occupancy guards + visual disabled slots | **Closed** |
| `DEF-008` | Cross-Role Data Sync | Seed/Admin Doctor accounts showed count mismatch (`5` on Patient side vs `1–2` on Admin `Users` list) | High | 2 | Added 6 canonical Doctors, startup 1:1 `User↔Doctor↔Cabin` reconciler, & `refreshHospitalData()` | **Closed** |
| `DEF-009` | UI Ergonomics & Overflow | Top header overflowed horizontally at `1024px`/`1280px` & raw color picker allowed low-contrast hex values | Medium | 2 | Built compact 3-zone overflow-safe Navbar (`overflow-x-hidden`) & locked to 4 curated presets | **Closed** |
| `DEF-010` | Legacy Repo Clutter | Unused Python prototype (`app/`, `admin/`), static `doc1..15` photos, & template brand text caused ambiguity | Low | 1 | Audited & removed dead folders/files, rebranded cleanly to **ArogyaCare HMS** | **Closed** |

---

## 5. Timestamp-Driven Operational KPIs & Automated Test Evidence

### 5.1 Live KPI Formulas (`GET /api/dashboard/kpis`)
- **Average OPD Waiting Time (mins):** $\frac{1}{N}\sum \max\left(0,\ \frac{\text{completedAt} - \text{checkedInAt}}{60000}\right)$ — Target `≤ 15 mins` (`On Target` vs. `Breach`).
- **Billing Turnaround Time / TAT (mins):** $\frac{1}{M}\sum \max\left(0,\ \frac{\text{paidAt} - \text{generatedAt}}{60000}\right)$ — Target `≤ 10 mins` (`On Target` vs. `Breach`).
- **Cabin & Ward Bed Utilization (%):** $\text{round}\left(\frac{\text{Occupied}}{\text{Total}} \times 100\right)$ across Doctor Cabins (`CAB-101+`) & Ward Beds (`GEN`/`SEM`/`ICU`).

### 5.2 Automated Integration Test Matrix (`cd backend && npm test` — `12/12` Pass, `0` Failures)

| Case # | Test Subtest (`backend/tests/rbac_auth.test.js`) | Type | Result |
| :-: | :--- | :--- | :---: |
| 1 | `seeds all 4 default role accounts and auto-generates UHID-2026-XXXX for Patient` (6 Doctors / 6 Users / 6 Cabins / 8 Beds) | Data Integrity | **Pass** |
| 2 | `logs in all 4 seeded demo accounts and verifies GET /api/auth/me` | Authentication | **Pass** |
| 3 | `public POST /api/auth/register strictly defaults to Patient, generates UHID, and blocks duplicate phone` | Security / Negative | **Pass** |
| 4 | `enforces Admin-only user management (Doctor/Receptionist/Patient receive 403)` | Role / RBAC | **Pass** |
| 5 | `enforces complete 5-step OPD workflow & auto-calculated billing (600 + medicines + 5% GST)` | E2E Workflow | **Pass** |
| 6 | `enforces Frozen RBAC on /api/billing & Patient isolation` | Role / Billing | **Pass** |
| 7 | `rejects invalid Poka-Yoke names and phone numbers with 400 Bad Request` | Validation (Negative) | **Pass** |
| 8 | `enforces Poka-Yoke double-booking, past-date rejection, Patient isolation & curated themes` | Concurrency / Guard | **Pass** |
| 9 | `exposes newly Admin-created Doctors with Cabin to Patient GET /api/doctors and enables immediate booking` | Sync / Workflow | **Pass** |
| 10 | `supports public /api/doctors, guest booking auto-registration (isNewUser=true/false), and Poka-Yoke guards` | Guest Onboarding | **Pass** |
| 11 | `maintains single source of truth across GET /api/doctors, GET /api/users?role=Doctor, Doctor Cabins & Dashboard KPIs` | Parity / Atomic CRUD | **Pass** |
| 12 | `computes timestamp-driven Operational KPIs (/api/dashboard/kpis) & enforces Admin-only immutable AuditLog` | KPI & Audit Trail | **Pass** |
