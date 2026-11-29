# Software Requirements Specification (SRS) — ArogyaCare HMS
## BBAT104 – Fundamentals of Total Quality Management
### ArogyaCare HMS | Q03 – Improve Usability

---

| Field            | Details                              |
| :--------------- | :----------------------------------- |
| **System Name**  | ArogyaCare HMS                       |
| **Course**       | BBAT104 – Fundamentals of TQM        |
| **Session**      | 2026–27                              |
| **Quality Goal** | Q03 – Improve Usability              |
| **Stack**        | MERN (MongoDB, Express, React, Vite) |

---

## 1. Introduction

### 1.1 Purpose
This document specifies the functional and quality requirements for **ArogyaCare HMS**, demonstrating **TQM Quality Goal Q03 – Improve Usability** alongside clinical **Poka-Yoke** error-prevention across outpatient (OPD) and inpatient hospital workflows.

### 1.2 Scope
The system unifies all hospital operations on a single web frontend (`http://localhost:5173`) and REST backend (`http://localhost:4000`), serving four RBAC roles (`Admin`, `Doctor`, `Receptionist`, `Patient`) plus unauthenticated guest doctor browsing and instant registration.

---

## 2. Functional Requirements

1. **Unified Authentication & Auto-UHID:**
   - Single `/login` entry point with 4 demo accounts and public `Patient` sign-up generating `UHID-2026-XXXX`.
   - Strict Frozen RBAC middleware enforcing HTTP `403 Forbidden` on unauthorized cross-role actions.
2. **Public `/doctors` Browse & Guest Booking:**
   - Unauthenticated visitors can filter doctors by specialty/cabin/search, view live available slots, and book directly—auto-creating a `Patient` account (`UHID-2026-XXXX`) or linking to their existing UHID.
3. **Single Source of Truth & Automated OPD Pipeline:**
   - 1-to-1 linked `Doctor ↔ User ↔ Doctor Cabin`.
   - Sequential workflow: `Scheduled → Checked-In → Completed → Billed`, automated cabin/bed occupancy updates, and auto-calculated itemized GST invoices.
4. **Poka-Yoke Safeguards:**
   - Letters-only patient/doctor names, 10-digit Indian mobile validation, past-date blocking, live occupied-slot locking (`409 Conflict`), and post-check-in cancel prevention.

---

## 3. Five Q03 Usability Features

1. **Dark Mode:** Global light/dark toggle persisted per user account.
2. **Curated Clinical Themes:** 4 accessible color presets (`Clinical Blue`, `Emerald Care`, `High Contrast`, `Warm Neutral`) validated server-side.
3. **Dashboard Overview:** Live role-scoped KPIs synced automatically across mutations and window focus.
4. **Search Filters:** Instant multi-criteria search across doctors, patients, UHIDs, appointments, and bills.
5. **Calendar View:** Interactive daily, weekly, and monthly schedule inspection.
