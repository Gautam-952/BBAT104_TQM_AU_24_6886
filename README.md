# ArogyaCare HMS — Outpatient & Inpatient Care Portal
### BBAT104 Fundamentals of Total Quality Management | Assigned Quality Goal: **Q03 — Improve Usability**

---

## 1. Project Overview & TQM Alignment

**ArogyaCare HMS** is a unified single-port Hospital Management System built on the MERN stack (`MongoDB` + `Express` + `React` + `Vite` + `Tailwind CSS`) implementing **Quality Goal Q03 (Improve Usability)** alongside clinical **Poka-Yoke**, **FMEA risk mitigation**, **SQC (Pareto / Ishikawa / Checksheets)**, and **PDCA continuous improvement**.

- **Unified Architecture:** React SPA (`http://localhost:5173`) + Express REST API (`http://localhost:4000`) + MongoDB (`arogyacare_hms` with automatic `mongodb-memory-server` fallback).
- **Single Source of Truth:** Startup 1-to-1 reconciliation across `Doctor`, `User (role: "Doctor")`, and `Facility (Doctor Cabin CAB-101+)` plus live `AppContext.refreshHospitalData()` auto-sync across all 4 roles.
- **Timestamp KPIs & Immutable Audit Trail:** Tracks `bookedAt`, `checkedInAt`, `completedAt`, `billedAt`, `generatedAt`, and `paidAt` for live Operational Process KPIs (`GET /api/dashboard/kpis`) and logs every state transition to an append-only `AuditLog` (`GET /api/audit-logs`, Admin-only).

---

## 2. Complete Documentation Package (`docs/`)

| Document | BBAT104 Review Mapping | Contents |
| :--- | :--- | :--- |
| **[01 — Literature, Benchmarks & Stakeholders](docs/01_LITERATURE_BENCHMARK_AND_STAKEHOLDERS.md)** | Baseline & Literature | NABH 6th Edition chapter mapping *(analytical/informed only)*, ABDM/UHID boundary, 2-system benchmark & gap analysis, Stakeholder Register, `P0` vs. `P1–P4` scope |
| **[02 — SRS & Traceability Matrix](docs/02_SRS_AND_TRACEABILITY.md)** | Review 1 (10 Marks) | Test-ready `SR-PAT-001`–`SR-UX-011`, full Requirements Traceability Matrix (RTM), As-Is vs. To-Be workflows, State Machines, Frozen 4-Role RBAC Matrix |
| **[03 — Architecture & Database Design](docs/03_ARCHITECTURE_AND_DATABASE.md)** | Review 1 & 2 | Layered modular architecture diagram, E2E OPD/Facility/Billing sequence diagram, normalized ER diagram, 7-model Mongoose data dictionary, full REST API reference |
| **[04 — FMEA, CTQ, SIPOC & Test Evidence](docs/04_QUALITY_FMEA_KPIS_AND_TESTING.md)** | Review 3 (15 Marks) | SIPOC Process Map, Q03 CTQ Tree, 10-row FMEA Matrix (`-94.5%` RPN reduction), Standardized Defect Log (`DEF-001..010`), Timestamp KPIs & `12/12` automated test evidence |
| **[05 — SQC, Pareto, Fishbone & PDCA](docs/05_REVIEW_4_SQC_AND_PDCA.md)** | Review 4 (15 Marks) | Defect Checksheet & 80/20 Pareto Chart (`20/25 = 80.0%`), 4-branch Ishikawa Diagram, 4 executed PDCA Cycles, 70-Mark Checklist & 2-Min Viva Script |

---

## 3. Role-by-Role User Manual (`http://localhost:5173`)

### A. Public Guest Visitor (No Login Required)
1. Open `http://localhost:5173/doctors` (or click **All Doctors** in the header).
2. Search by doctor name, specialty, or cabin (`CAB-101+`), or filter by **All Specialties** / **Available Only**.
3. Click any doctor card to open `/appointment/:docId`, pick a future date and free time slot (booked/past slots are visually locked), enter **Full Name**, **10-Digit Mobile**, and **Email**, and click **Confirm Appointment**.
4. View the confirmation modal with your assigned **`UHID-2026-XXXX`**, Doctor Cabin, and simulated SMS/Email temporary password (`Welcome@123`), then click **Open My Patient Portal** to sign straight in.

### B. Patient (`patient@arogyacare.org` / `patient123` → `/patient/dashboard`)
- **Overview & Appointments (`/my-appointments`):** Track live visit timeline (`Scheduled → Checked-In → Completed → Billed`), cancel `Scheduled` appointments (blocked post check-in), view inline **Prescriptions**, and inspect read-only **Itemized Receipts**.
- **Bills (`/patient/billing`) & Profile (`/my-profile`):** Audit `Pending` / `Paid` bills (no payment buttons shown) and toggle **Dark Mode** or **4 Curated Clinical Themes** (`Clinical Blue`, `Emerald Care`, `High Contrast`, `Warm Neutral`) from the header `Theme ▾` menu.

### C. Receptionist (`reception@arogyacare.org` / `reception123` → `/reception/dashboard`)
- **Walk-In Patients (`/reception/patients`):** Register walk-in patients with Poka-Yoke name/10-digit phone checks and auto-generated `UHID-2026-XXXX`.
- **Appointments & Check-In (`/reception/appointments`):** Book/reschedule appointments and trigger **Check-In** (`Scheduled → Checked-In`, marking the Doctor's Cabin `Occupied`).
- **Cabins & Beds (`/reception/facilities`):** Monitor Doctor Cabins and allocate/release Ward Beds (`GEN` ₹1,200/d, `SEM` ₹2,500/d, `ICU` ₹5,000/d) for queued admissions.
- **Automated Billing (`/reception/billing`):** Preview and generate auto-calculated itemized GST invoices (`Doctor Fee + Medicines + Bed Charges + 5% GST`) and collect payment (`Cash`/`Card`/`UPI`), automatically discharging occupied inpatient beds.

### D. Doctor (`doctor@arogyacare.org` / `doctor123` → `/doctor/dashboard`)
- **Dashboard & Cabin Status:** View personal appointment queue metrics and live occupancy of your assigned Doctor Cabin (`CAB-101+`).
- **Consultations & Rx (`/doctor/consultations`):** Select a `Checked-In` patient, enter symptoms/diagnosis, add priced medicines from `MEDICINE_CATALOG`, optionally request inpatient ward admission, and submit (`Completed` + Cabin released).
- **Patient History (`/doctor/patients`) & Schedule (`/doctor/calendar`):** Review clinical history strictly for patients assigned to your appointments and browse Daily/Weekly/Monthly calendars.

### E. Admin (`admin@arogyacare.org` / `admin123` → `/admin/dashboard`)
- **Overview & Live Process KPIs:** Monitor Active Doctors, Registered Patients, Ward Breakdown, and live timestamp KPIs (**Avg OPD Waiting Time ≤ 15m**, **Billing TAT ≤ 10m**, **Cabin/Bed Utilization %**).
- **SQC & TQM Audit Tab:** Switch to **SQC & TQM Audit** inside the Admin Dashboard to view the interactive **Pareto Chart**, **FMEA Risk Reduction Summary**, and **PDCA Cycle Tracker**.
- **Staff, Doctors & Facilities (`/admin/users`, `/admin/doctors`, `/admin/facilities`):** Create/manage accounts, onboard Doctors with linked `User` + `Doctor Cabin`, toggle availability/maintenance, and inspect read-only Billing (`/admin/billing`) & immutable **Audit Trail** (`/admin/audit-logs`).

---

## 4. Quick Setup & Automated Verification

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

```bash
# Run full backend integration suite (12/12 subtests passing)
cd backend && npm test

# Build frontend production bundle (0 errors)
cd frontend && npm run build
```

---

*ArogyaCare HMS — BBAT104 Fundamentals of Total Quality Management (Q03: Improve Usability)*
