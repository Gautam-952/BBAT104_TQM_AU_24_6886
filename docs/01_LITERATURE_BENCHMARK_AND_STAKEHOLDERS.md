# 01 — Literature Review, Healthcare Standards, Benchmarks & Stakeholder Analysis
## ArogyaCare HMS — BBAT104 Total Quality Management Project (Q03: Improve Usability)

---

## 1. Problem Statement & Project Objective

Outpatient clinics and multi-specialty hospitals frequently struggle with fragmented workflows—walk-in patients wait unnecessarily due to manual queue tracking, doctors lack unified visibility into prior visits, double-booked slots or room assignments trigger front-desk friction, and disconnected billing counters produce manual fee calculation errors.

**Objective of ArogyaCare HMS:** Deliver a cohesive, single-port MERN Hospital Management System (`http://localhost:5173` + `http://localhost:4000`) rooted in **TQM Quality Goal Q03 (Improve Usability)** and **Poka-Yoke (mistake-proofing)**. Rather than shipping dozens of disconnected CRUD screens, the platform deeply implements one end-to-end OPD/IPD care journey—from public `/doctors` discovery and guest auto-registration (`UHID-2026-XXXX`) to cabin-tracked check-in, digital prescriptions, ward bed occupancy, itemized GST billing, timestamp-driven process KPIs, and immutable audit logging.

---

## 2. Healthcare Quality Context: NABH 6th Edition Standards (Analytical Mapping)

> **Important Scope Disclaimer:** ArogyaCare HMS is **NABH-informed** in its software design and quality controls. It is an academic engineering system and is **not** claiming formal NABH organizational accreditation, which requires institutional clinical governance and external assessment.

Relevant chapters from the **NABH 6th Edition Hospital Accreditation Standards** were analyzed to translate real hospital expectations into testable software controls:

| NABH Chapter | Focus Area | Concrete Software Influence in ArogyaCare HMS | Scope Status |
| :--- | :--- | :--- | :--- |
| **AAC** *(Access, Assessment & Continuity)* | Standardized registration, continuity of care | Permanent internal `UHID-2026-XXXX` per patient; duplicate phone/email blocking; sequential OPD state machine (`Scheduled → Checked-In → Completed → Billed`). | **In Scope (P0)** |
| **COP** *(Care of Patients)* | Structured clinical documentation & continuity | `Consultation` records tied to `appointmentId` storing symptoms, diagnosis, clinical notes, follow-up date, and patient medical history timeline (`MyAppointments`, `PatientsWorkspace`). | **In Scope (P0)** |
| **MOM** *(Management of Medication)* | Safe structured prescribing | Structured `MEDICINE_CATALOG` selection (`name`, `dosage`, `durationDays`, `unitPrice`, `quantity`) eliminating ambiguous free-text pricing/dosing on bills. | **In Scope (P1)** |
| **PRE** *(Patient Rights & Education)* | Transparency & patient access to records | Patient portal provides read-only itemized receipts (`Pending`/`Paid`), visit timeline, prescribed medicines, and explicit `403` isolation of other patients' data. | **In Scope (P0)** |
| **PSQ** *(Patient Safety & Quality Improvement)* | Measurable KPIs, incident prevention, audit | Timestamp KPI endpoint (`GET /api/dashboard/kpis`) measuring OPD Waiting Time (`≤ 15 min`), Billing TAT (`≤ 10 min`), Facility utilization, and Poka-Yoke controls. | **In Scope (P0/QI)** |
| **ROM** *(Responsibilities of Management)* | Operational visibility & governance | Admin Dashboard Overview (`DashboardWorkspace.jsx`) showing live KPIs, ward breakdown, and read-only billing audit. | **In Scope (P0)** |
| **FMS** *(Facilities Management & Safety)* | Room/bed visibility & maintenance control | Unified `Facility` model managing `Doctor Cabin` (`CAB-101+`), `Ward Bed` (`GEN`/`SEM`/`ICU`), `Admin Cabin`, `Available`/`Occupied`/`Maintenance` guards (`409` double-allocation lock). | **In Scope (P2)** |
| **HRM** *(Human Resource Management)* | Staff identity & role authorization | Unique individual login per staff member (`Admin`, `Doctor`, `Receptionist`), 1-to-1 `User ↔ Doctor ↔ Doctor Cabin` reconciliation, `bcrypt` credentials. | **In Scope (P0)** |
| **IMS** *(Information Management System)* | Information accuracy, RBAC, auditability | Server-side `authorizeRoles(...)` enforcement, curated accessible themes (`Q03`), and append-only `AuditLog` (`GET /api/audit-logs`). | **In Scope (P0)** |
| **HIC / IPC** *(Hospital Infection Control)* | Isolation rooms, infection surveillance | Conceptual reservation via `Facility` statuses; formal surveillance alerts deferred to future phase. | **Future Scope (P3)** |

---

## 3. Indian Digital Health Context (ABDM Integration Boundary)

Modern Indian hospital software should avoid painting itself into an isolated data silo while still respecting privacy boundaries:

| Concept | Role in ArogyaCare HMS | Privacy & Interoperability Boundary |
| :--- | :--- | :--- |
| **`UHID` (`UHID-2026-XXXX`)** | **Internal Permanent Primary Key** for every `Patient` (`User.uhid`, unique sparse index). | Generated automatically on self-signup, walk-in registration, and guest booking. Never relies on Aadhaar or external IDs. |
| **`ABHA`** *(Ayushman Bharat Health Account)* | **External Ecosystem Attribute** (Interoperability Boundary). | Not stored or authenticated against ABDM M1/M2/M3 sandbox APIs in this academic release; architecture isolates `User.uhid` so an optional future `abhaAddress` / `abhaNumber` connector can link without altering core relational keys. |
| **Gov. IDs (Aadhaar / PAN)** | **Strictly Excluded.** | Zero government identity numbers are collected or stored; all seeded records are synthetic. |
| **Encounter / Episode** | Modeled cleanly via linked `Appointment` + `Consultation` + `Bill`. | One `Patient` accumulates multiple timestamped encounters without overwriting historical records. |

---

## 4. Benchmark of Existing Hospital Systems & Gap Analysis

Two classes of existing Indian hospital systems plus the NABH clinician-built digital hospital benchmark (*Small Hospital, Big Leap*) were evaluated at the workflow level:

| Evaluation Criterion | Large Multi-Specialty Corporate HIS *(e.g., Enterprise HIS Suites)* | Entry-Level Clinic / Standalone EMR Software | **ArogyaCare HMS (To-Be Target)** |
| :--- | :--- | :--- | :--- |
| **Appointment & Guest Onboarding** | Often requires call-center confirmation or separate registration app before slot booking. | Static slot forms or shared login portals without live conflict locking. | **Public `/doctors` browse + Guest booking** auto-generates `UHID-2026-XXXX` and displays temporary credentials immediately (`409` conflict guard). |
| **New vs. Returning Detection** | Front-desk search with manual deduplication workflows. | Frequently allows duplicate patient profiles across phones/emails. | Automated **phone + email lookup** (`public-book`) + unique `phone`/`email` DB indexes preventing duplicate patients. |
| **Doctor ↔ Cabin Sync** | Complex ERP setup requiring manual room mapping across modules. | Rarely tracks live OPD cabin occupancy automatically. | **1-to-1 `Doctor ↔ User ↔ Doctor Cabin`** reconciled at startup; check-in occupies cabin automatically, consultation releases it. |
| **Billing Integrity** | Separate cashier terminal; manual fee adjustments prone to discrepancies. | Manual line-item typing leading to pricing mistakes and missed medicine charges. | **Zero manual fee entry:** Itemized GST bill auto-calculated from `Doctor.fees` + `Consultation.medicines` + `Facility` bed days. |
| **Usability & Quality KPIs (`Q03`)** | Dense enterprise menus with high cognitive load for front-desk staff. | Count-only dashboards (total patients/revenue) with no process TAT tracking. | Compact 3-zone UI, Dark Mode + 4 curated themes, live `AppContext` sync, timestamp KPIs (`Waiting Time`, `Billing TAT`), and immutable `AuditLog`. |

**Identified Gap Addressed:** Entry-level clinic systems lack closed-loop stateful automation (letting reception bill skipped visits or Doctors overwrite slots), while enterprise HIS suites suffer from heavy UI cognitive load. **ArogyaCare HMS** bridges both gaps by combining lightweight Q03-ergonomic React workspaces with strict server-side state machines, automatic cabin/bed/billing linkage, and real timestamp KPIs.

---

## 5. Stakeholder Register

| Stakeholder | Core Need / Pain Point | Information Needed | System Touchpoint | Success Measure |
| :--- | :--- | :--- | :--- | :--- |
| **Guest Visitor / Patient** | Book quickly without losing slot; transparent charges & prescriptions | Available doctors, cabins, fees, free slots, generated `UHID`, Rx, itemized bill | `/doctors`, `/appointment/:docId`, `/patient/dashboard`, `/my-appointments`, `/patient/billing` | Avg OPD waiting time `≤ 15 mins`; zero booking conflicts |
| **Receptionist** | Fast walk-in registration without duplicates; automated billing & bed view | Live `UHID` lookup, `Scheduled` check-in queue, `Available` Ward Beds, auto-preview invoice | `/reception/dashboard`, `/reception/patients`, `/reception/appointments`, `/reception/facilities`, `/reception/billing` | Duplicate phone rate `0%`; Billing TAT `≤ 10 mins` |
| **Doctor** | Focused OPD queue; full patient history; fast structured Rx | Checked-in patients in assigned Cabin, prior consultations, priced medicine catalog | `/doctor/dashboard`, `/doctor/consultations`, `/doctor/patients`, `/doctor/calendar` | Consultation cycle captured cleanly; zero cross-doctor data leaks (`403`) |
| **Hospital Admin / Quality Manager** | Live operational visibility, unified doctor roster, tamper-proof governance | Live doctor/patient counts, Cabin/Bed utilization `%`, OPD Wait & Billing TAT, Audit Trail | `/admin/dashboard`, `/admin/users`, `/admin/doctors`, `/admin/facilities`, `/admin/billing`, `/admin/audit-logs` | `100%` 1-to-1 Doctor/User/Cabin parity; complete Audit Trail coverage |

---

## 6. Scope & Prioritization (`P0` vs. `P1–P4`)

| Priority | Scope Modules | Status in ArogyaCare HMS |
| :--- | :--- | :--- |
| **P0 — Core OPD Journey** | Unified JWT + 4-Role RBAC, Auto-UHID (`UHID-2026-XXXX`), Poka-Yoke validators, 1-to-1 Doctor/User/Cabin management, Public `/doctors` & Guest Booking, Sequential OPD Workflow (`Scheduled → Checked-In → Completed → Billed`) | **Implemented & Tested (`12/12` assertions)** |
| **P1 — Connected Care & Quality (`Q03`)** | Structured Diagnosis & Priced `MEDICINE_CATALOG` Prescriptions, Patient Visit Timeline, Automated GST Itemized Billing, Q03 Dark Mode + 4 Curated Themes + Calendar + Search Filters, Timestamp KPIs (`/api/dashboard/kpis`), Immutable `AuditLog` (`/api/audit-logs`) | **Implemented & Tested** |
| **P2 — Facility & Ward Operations** | Unified `Facility` (`Doctor Cabin`, `Ward Bed`: General/Semi-Private/ICU, `Admin Cabin`), Inpatient Admission Queue, Bed Allocation/Discharge tied to Paid Bills | **Implemented & Tested** |
| **P3 — Enterprise Expansion** | Laboratory LIS (`Order → Sample → Result`), Pharmacy Inventory Ledger, Nursing Vitals Flow, OT Scheduling, Insurance TPA Claims | **Deferred Roadmap** *(Not faked in UI)* |
| **P4 — National Interoperability** | ABDM ABHA/HPR/HFR APIs, FHIR R4 / HL7 bundles, DICOM PACS viewer | **Architecture Ready / External Boundary Documented** |

---

## 7. References

1. **NABH — Hospital Accreditation Programme (10 Chapters):** https://nabh.co/programmes/hospitals-accreditation-programme-hco/
2. **NABH — 6th Edition Hospital Accreditation Standards:** https://portal.nabh.co/images/Standards/NABH%20Hospital%20Accreditation%20Standard%206th%20Edition%20January%202025.pdf
3. **NABH — Digital Health Standards & Toolkit for Hospitals:** https://nabh.co/digital-health-standards/ and https://nabh.co/digital-library/digital-toolkit-for-hospitals/
4. **NABH Case Study (*Small Hospital, Big Leap*):** https://nabh.co/case-study/small-hospital-big-leap-a-clinician-built-digital-hospital/
5. **ABDM — Official Portal & Building Blocks (ABHA/HPR/HFR/UHI):** https://abdm.gov.in/ and https://abdm.gov.in/strapicms/uploads/ABHA_Brochure_Piano_final_b972459053.pdf
6. **ABDM — Promoting Interoperability in Digital Health:** https://abdm.gov.in/static/media/Session%202%20-Promoting%20Interoperability%20in%20Digital%20Health.5740ed1d8ec896443683.pdf
