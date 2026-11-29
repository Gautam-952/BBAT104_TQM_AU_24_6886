# System Architecture Document — ArogyaCare HMS
## BBAT104 Total Quality Management Project | Q03 – Improve Usability

---

| Field            | Details                                |
| :--------------- | :------------------------------------- |
| **System Name**  | ArogyaCare HMS                         |
| **Course**       | BBAT104 – Fundamentals of TQM          |
| **Quality Goal** | Q03 – Improve Usability                |
| **Stack**        | React + Vite (5173), Express + MongoDB (4000) |
| **Date**         | 2026                                   |

---

## 1. Architectural Overview

**ArogyaCare HMS** follows a **Unified Single-Port MERN Architecture** with strict Role-Based Access Control (RBAC), centralized live auto-sync (`AppContext.jsx`), and a single MongoDB source of truth across all 4 roles (`Admin`, `Doctor`, `Receptionist`, `Patient`):

```text
┌─────────────────────────────────────────────────────────────────────┐
│               PRESENTATION LAYER (frontend/, Port 5173)             │
│   React 18 + Vite + Tailwind CSS + Dark Mode & 4 Clinical Themes    │
│   Public /doctors & Guest Booking · Unified /login · Role Routes    │
├─────────────────────────────────────────────────────────────────────┤
│            STATE & LIVE AUTO-SYNC LAYER (AppContext.jsx)            │
│   refreshHospitalData() · Axios JWT Interceptor · Poka-Yoke Inputs  │
└────────────────────────────────┬────────────────────────────────────┘
                                 │ HTTP REST JSON (JWT Bearer)
┌────────────────────────────────▼────────────────────────────────────┐
│               API & RBAC LAYER (backend/, Port 4000)                │
│   auth.js (authenticate + authorizeRoles)                           │
│   Routes: /api/auth, /api/users, /api/patients, /api/doctors,       │
│           /api/appointments, /api/consultations, /api/billing,      │
│           /api/facilities, /api/dashboard, /api/admin               │
├─────────────────────────────────────────────────────────────────────┤
│                BUSINESS & WORKFLOW CONTROLLERS                      │
│   OPD State Machine · Guest Auto-UHID · Cabin/Bed Occupancy · GST   │
└────────────────────────────────┬────────────────────────────────────┘
                                 │ Mongoose ODM
┌────────────────────────────────▼────────────────────────────────────┐
│           PERSISTENCE LAYER (MongoDB — arogyacare_hms)              │
│   Collections: User · Doctor · Appointment · Consultation ·         │
│                Bill · Facility                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Data Flow & OPD State Machine

1. **Public Guest or Patient Booking:** `Scheduled` appointment created; Doctor `slots_booked` updated atomically (`409 Conflict` prevents double-booking).
2. **Front-Desk Check-In (`Receptionist` / `Admin`):** Transitions `Scheduled → Checked-In` and marks the Doctor's assigned `Doctor Cabin` (`CAB-101+`) as `Occupied`.
3. **Consultation & Rx (`Doctor`):** Writes structured diagnosis + priced medicines (`Consultation`), transitions `Checked-In → Completed`, releases the `Doctor Cabin`, and optionally queues inpatient admission (`Pending Bed Allocation`).
4. **Inpatient Ward Allocation (`Receptionist`):** Assigns an available `Ward Bed` (`General Ward`, `Semi-Private`, `ICU`).
5. **Automated Itemized Billing (`Receptionist`):** Computes `Doctor Fee + Medicines + Bed Charges + 5% GST`, creates `Bill`, transitions `Completed → Billed`, and processes payment (`Pending → Paid`).
