# 05 — Review 4 Artefacts: Statistical Quality Control (SQC) & Continuous Improvement (PDCA)
## ArogyaCare HMS — BBAT104 Total Quality Management Project (Q03: Improve Usability | 15 Marks — CO2, CO3)

---

## 1. Defect Frequency Checksheet & Pareto Analysis (80/20 Rule)

All **25 defect occurrences** logged across Reviews 1–4 (`DEF-001` through `DEF-010`) were tallied by root engineering category and ordered descending to isolate the **vital few** categories driving **80% of system errors**:

| Rank | Root Defect Category | Mapped Defects | Tally | Frequency | Share (%) | Cumulative Count | Cumulative % | Pareto Class |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :--- |
| **1** | **RBAC & State Guards** | `DEF-001..004` | `|||| |||| |` | **11** | 44.0% | 11 | **44.0%** | **Vital Few** |
| **2** | **Input & Billing Validation** | `DEF-005..007` | `|||| ||||` | **9** | 36.0% | 20 | **80.0%** | **Vital Few** |
| **3** | **Cross-Role Data Synchronization** | `DEF-008` | `||` | **2** | 8.0% | 22 | 88.0% | Useful Many |
| **4** | **UI Ergonomics & Layout Overflow** | `DEF-009` | `||` | **2** | 8.0% | 24 | 96.0% | Useful Many |
| **5** | **Legacy Repository Clutter** | `DEF-010` | `|` | **1** | 4.0% | 25 | 100.0% | Useful Many |
| — | **Total** | `DEF-001..010` | — | **25** | **100.0%** | **25** | **100.0%** | — |

### Visual Pareto Chart (ASCII Representation + Interactive SVG in Admin Dashboard → *SQC & TQM Audit*)

```text
Freq |                                                              Cum %
  25 |                                                             ● 100%
     |                                                     ● 96%
  20 |                                             ● 88%
     |                             ● 80% --------------------------+-- 80% Cutoff
  15 |
     |          ███████████
  10 |          ███████████        ███████████
     |          ███████████ ● 44%  ███████████
   5 |          ███████████        ███████████
     |          ███████████        ███████████    ███      ███      █
   0 +----------+------------------+--------------+--------+--------+----
        RBAC & State         Input & Bill     Data Sync   UI/Nav   Clutter
           (11)                  (9)             (2)       (2)       (1)
```

**Pareto Conclusion:** **2 of 5 categories (40%)** — *RBAC & State Guards* (`11`) and *Input & Billing Validation* (`9`) — accounted for **`20 / 25 = 80.0%`** of all defects. Implementing server-side `authorizeRoles()`, strict OPD state checks, shared regex validators, and auto-calculated itemized billing resolved the vital majority of project risk.

---

## 2. Ishikawa (Fishbone) Root-Cause Analysis Diagram

Categorized strictly across all four BBAT104 syllabus branches (**People**, **Process**, **Software Code**, **Infrastructure**) to diagnose hospital scheduling delays, billing discrepancies, and usability friction:

```text
   PEOPLE                              PROCESS
     \                                   \
      +-- High front-desk turnover        +-- Disconnected walk-in intake vs. online slots
      +-- Visual strain on long shifts    +-- Manual fee typing at billing counter
      +-- Reluctance toward complex menus +-- Verbal cabin/bed status checks causing wait
       \                                   \
────────+───────────────────────────────────+──────────────────────────────────▶  EFFECT:
       /                                   /                                      OPD Delays, Billing
      +-- Unlinked Doctor vs. User docs   +-- Client-only button hiding vs API    Errors & Low UI
      +-- Missing regex & 409 slot locks  +-- Unbounded custom hex themes         Usability (Q03)
      +-- Wide navbar causing 1024px pan  +-- Stale prototype folders/fallbacks
     /                                   /
   SOFTWARE CODE                       INFRASTRUCTURE
```

| Branch | Identified Root Causes | Corrective Elimination in ArogyaCare HMS |
| :--- | :--- | :--- |
| **People** | Front-desk time pressure; shift-long visual glare; unfamiliar multi-portal tools | Single `/login` + 4 One-Click Demo roles, Light/Dark Mode, 4 curated accessible presets, inline validation hints |
| **Process** | Unsynchronized manual registration, booking, cabin check-in, and billing fee entry | Connected `Scheduled → Checked-In → Completed → Billed` workflow with guest auto-UHID and automated 5% GST invoicing |
| **Software Code** | Separate `Doctor`/`User` profiles (`5` vs `2` mismatch); missing state guards; wide header layout | Startup 1:1 `User↔Doctor↔Cabin` reconciler, `refreshHospitalData()` live sync, `overflow-x-hidden` 3-zone header, strict state guards |
| **Infrastructure** | External DB failure halting local demo; legacy Python/duplicate portal confusion; missing tamper audit | Automatic `mongodb-memory-server` fallback (`arogyacare_hms`), cleaned MERN-only repo, immutable `AuditLog` (`GET /api/audit-logs`) |

---

## 3. Executed PDCA (Plan–Do–Check–Act) Cycle Log

| Cycle | **Plan** *(Hypothesis & Target)* | **Do** *(Engineering Change)* | **Check** *(Verified Result)* | **Act** *(Standardization)* |
| :---: | :--- | :--- | :--- | :--- |
| **PDCA-1** | Lock down RBAC privileges and stop malformed names/phones (`00001...`, `999999999`) at API & DB layers. | Added `validators.js` (`NAME_REGEX`, `PHONE_REGEX`), `User.js` pre-validate `UHID-2026-XXXX`, role lockdown on `/api/auth/register`, and `authorizeRoles` `403` guards. | Negative tests #3, #4, #6, #7 confirm `400 Bad Request` on invalid inputs and `403 Forbidden` on cross-role billing/user tampering. | Standardized shared `validators.js` across `backend/utils/` and `frontend/src/utils/`. |
| **PDCA-2** | Eliminate manual fee discrepancies (₹500 vs ₹600) and out-of-order clinical/billing jumps. | Built state-driven OPD pipeline (`Scheduled → Checked-In → Completed → Billed`), linked `Facility` Cabins & Ward Beds, and server-side GST billing. | Test #5 passes full 5-step flow verifying Cabin Occupied/Released, exact `600 + medicines + bed + 5% GST`, and Bed discharge on payment. | Removed all manual fee input controls permanently from UI and API. |
| **PDCA-3** | Fix Admin vs. Patient Doctor count mismatch (`5` vs `2`) and allow zero-login guest booking. | Built 1:1 `User↔Doctor↔Cabin` startup reconciler in `seed.js`, `POST /api/appointments/public-book` with Auto-UHID modal, and `AppContext.refreshHospitalData()`. | Tests #9, #10, #11 confirm equal Doctor/User/Cabin counts (`6/6/6` + dynamic sync) and idempotent guest booking (`isNewUser: true/false`). | Standardized focus/visibilitychange + post-mutation `refreshHospitalData()` across every workspace. |
| **PDCA-4** | Eliminate horizontal header scroll, measure operational TATs from timestamps, and log critical mutations immutably. | Rebuilt 3-zone compact `Navbar.jsx`, locked 4 curated themes, added `bookedAt/checkedInAt/completedAt/billedAt/paidAt`, `GET /api/dashboard/kpis`, `AuditLog`, & **SQC & TQM Audit** UI tab. | Test #12 passes timestamp KPI checks (`OPD Wait ≤ 15m`, `Billing TAT ≤ 10m`), `403` audit guards, & `AuditLog` immutability; `vite build` passes cleanly (`0` errors). | Archived Review 1–4 TQM artefacts in `docs/01..05` and Admin **SQC & TQM Audit** hub. |

---

## 4. Final 70-Mark BBAT104 Readiness Checklist & 2-Minute Live Viva Script

### 4.1 70-Mark Assessment Readiness Checklist

| Assessment Component | Marks | Evidence Location | Status |
| :--- | :---: | :--- | :---: |
| **Review 1: Setup & SRS** | 10 | `docs/01_*`, `docs/02_SRS_AND_TRACEABILITY.md`, `docs/03_ARCHITECTURE_AND_DATABASE.md` | ✅ Ready |
| **Review 2: Base System & Q03 Features** | 15 | MERN Single-Port App (`5173`/`4000`), 6 Doctors/Users/Cabins, Dark Mode + 4 Curated Themes + Dashboards + Filters + Calendar | ✅ Ready |
| **Review 3: FMEA & Risk Audit** | 15 | `docs/04_QUALITY_FMEA_KPIS_AND_TESTING.md` (SIPOC, CTQ Tree, 10-Row FMEA `-94.5% RPN`, `DEF-001..010`, `12/12` tests) | ✅ Ready |
| **Review 4: SQC & Continuous Improvement** | 15 | `docs/05_REVIEW_4_SQC_AND_PDCA.md` + Admin UI **SQC & TQM Audit** tab (Pareto, Fishbone, Checksheets, PDCA-1..4, KPIs) | ✅ Ready |
| **Final Demo & Viva** | 10 | Live End-to-End Demo Script below + `node server.js` + `npm run dev` | ✅ Ready |
| **Documentation & Repo Health** | 5 | Clean directory tree, `README.md` User Manual, zero dead prototype files, zero personal/template clutter | ✅ Ready |

### 4.2 2-Minute Live Viva Demonstration Script

1. **[0:00–0:30] Public Guest Booking & Auto-UHID (`http://localhost:5173/doctors`):**
   - Show unauthenticated `/doctors` displaying live synced Doctors with **Cabin badges (`CAB-101+`)** and **Fees**, plus the Dark Mode & 4 Clinical Theme switcher in `Theme ▾`.
   - Pick an open slot on a doctor's calendar, enter a valid Guest Name, 10-digit Mobile, and Email (briefly demonstrate inline Poka-Yoke error if an invalid phone is typed), and submit -> show the confirmation modal displaying `UHID-2026-XXXX` and temporary password `Welcome@123`.
2. **[0:30–1:00] Receptionist Check-In (`[Demo: Receptionist]` on `/login`):**
   - Log in with one click -> go to `Appointments`, check in the newly booked patient -> point out the Doctor's Cabin (`CAB-101`) automatically turning `Occupied` on `Cabins & Beds`.
3. **[1:00–1:25] Doctor Consultation & Rx (`[Demo: Doctor]` on `/login`):**
   - Log in with one click -> open `OPD Queue` -> select the `Checked-In` visit, enter diagnosis + pick structured priced medicines from the catalog, optionally flag inpatient admission, and submit -> visit moves to `Completed` and Cabin releases back to `Available`.
4. **[1:25–1:45] Receptionist Auto-Calculated Billing & Bed Discharge (`[Demo: Receptionist]`):**
   - Open `Billing` -> click **Generate Itemized Bill** -> show locked `Doctor Fee + Medicines + Bed Charges + 5% GST` (zero manual fee typing) -> collect payment via `UPI` -> invoice becomes `Paid`.
5. **[1:45–2:00] Admin KPIs, SQC Hub & Audit Trail (`[Demo: Admin]` on `/login`):**
   - Open `Overview` showing **Live Operational Process KPIs** (`Avg OPD Waiting Time ≤ 15m`, `Billing TAT ≤ 10m`, `Cabin/Bed Utilization %`), switch to the **SQC & TQM Audit** tab (Visual Pareto Chart, FMEA `-94.5%`, PDCA Tracker), and open **Audit Trail** (`/admin/audit-logs`) showing every live transition recorded immutably.
