# ArogyaCare HMS — Seeded Demo Credentials & Active Account Directory

> **Project:** ArogyaCare HMS — BBAT104 Total Quality Management (**Quality Goal Q03: Improve Usability**)  
> **Source of Truth:** [backend/config/seed.js](backend/config/seed.js) (`npm run seed`) & live MongoDB records  
> **Seeded Dataset Window:** November 29, 2026 – January 1, 2027 (34 days, 26 user accounts, 6 cabins, 8 ward beds)

---

## 1. Administration & Front Desk Accounts

| Role | Full Name | Login Email | Password | Mobile Number | Theme Preference | Dashboard Route |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** | Hospital Admin | `admin@arogyacare.org` | `admin123` | `9876543210` | Clinical Blue | `/admin/dashboard` |
| **Receptionist** | Priya Verma | `reception@arogyacare.org` | `reception123` | `9876543212` | Emerald Care | `/reception/dashboard` |

> **Note:** Admin password falls back to `admin123` unless `ADMIN_PASSWORD` is overridden in environment configuration.

---

## 2. Doctor Accounts (1-to-1 Linked with OPD Doctor Cabins)

Every Doctor account signs in at `/login`, routes to `/doctor/dashboard`, and is linked 1-to-1 with an OPD `Doctor Cabin` unit (`CAB-101` through `CAB-106`).

| Doctor Name | Login Email | Password | Mobile Number | Specialty | Degree / Experience | OPD Fee | Assigned Cabin | Live Cabin State |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Dr Aarav Sharma** | `doctor@arogyacare.org` | `doctor123` | `9876543211` | General Physician | MBBS, MD (8 Yrs) | ₹600 | `CAB-101` | Available |
| **Dr Meera Nair** | `meera.nair@arogyacare.org` | `doctor123` | `9876543221` | Gynecologist | MBBS, MS (OBG) (10 Yrs) | ₹700 | `CAB-102` | Occupied (`UHID-2026-0002`) |
| **Dr Vikram Joshi** | `vikram.joshi@arogyacare.org` | `doctor123` | `9876543222` | Neurologist | MBBS, DM (Neurology) (12 Yrs) | ₹900 | `CAB-103` | Available |
| **Dr Ananya Rao** | `ananya.rao@arogyacare.org` | `doctor123` | `9876543223` | Dermatologist | MBBS, MD (Dermatology) (6 Yrs) | ₹600 | `CAB-104` | Available |
| **Dr Kabir Patel** | `kabir.patel@arogyacare.org` | `doctor123` | `9876543224` | Pediatricians | MBBS, MD (Pediatrics) (9 Yrs) | ₹550 | `CAB-105` | Available |
| **Dr Rohan Verma** | `rohan.verma@arogyacare.org` | `doctor123` | `9876543225` | Gastroenterologist | MBBS, DM (Gastroenterology) (11 Yrs) | ₹750 | `CAB-106` | Available |

---

## 3. Patient Accounts (`UHID-2026-0001` – `UHID-2026-0018`)

All Patient accounts share the demo password **`patient123`**, sign in to `/patient/dashboard`, and hold sequential `UHID-2026-XXXX` identifiers with unique 10-digit Indian mobile numbers.

| UHID | Patient Name | Login Email | Password | Mobile Number | Theme Preference | Current Seeded Workflow Stage (Nov 29, 2026 – Jan 1, 2027) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UHID-2026-0001` | Rohan Mehta | `patient@arogyacare.org` | `patient123` | `9876543213` | Clinical Blue | **Billed + Paid** (`BILL-2026-0001`, ₹777) & **Completed** (awaiting bill) on `29_11_2026`; 4 upcoming `Scheduled` visits |
| `UHID-2026-0002` | Sneha Kapoor | `sneha.kapoor@arogyacare.org` | `patient123` | `9876543214` | Emerald Care | **Checked-In** on `29_11_2026 @ 11:00 AM` occupying `CAB-102` (`Dr Meera Nair`); 4 upcoming `Scheduled` visits |
| `UHID-2026-0003` | Arjun Rawat | `arjun.rawat@arogyacare.org` | `patient123` | `9876543215` | High Contrast | **Billed + Admitted** inpatient on Ward Bed **`ICU-01`** (`Pending` `BILL-2026-0003`, ₹6,405); 4 upcoming `Scheduled` visits |
| `UHID-2026-0004` | Neha Deshmukh | `neha.deshmukh@arogyacare.org` | `patient123` | `9876543216` | Warm Neutral | **Billed + Admitted** inpatient on Ward Bed **`GEN-01`** (`Pending` `BILL-2026-0002`, ₹2,142); 4 upcoming `Scheduled` visits |
| `UHID-2026-0005` | Siddharth Bansal | `siddharth.bansal@arogyacare.org` | `patient123` | `9876543217` | Clinical Blue | **Scheduled** (`1_12_2026`, `10_12_2026`, `19_12_2026`, `28_12_2026`) |
| `UHID-2026-0006` | Pooja Iyer | `pooja.iyer@arogyacare.org` | `patient123` | `9876543218` | Emerald Care | **Scheduled** today (`29_11_2026 @ 04:30 PM`, `Dr Aarav Sharma`, `CAB-101` — ready for Check-In) + 4 future `Scheduled` visits |
| `UHID-2026-0007` | Aditya Menon | `aditya.menon@arogyacare.org` | `patient123` | `9876543219` | High Contrast | **Scheduled** (`3_12_2026`, `12_12_2026`, `21_12_2026`, `30_12_2026`) |
| `UHID-2026-0008` | Kavita Joshi | `kavita.joshi@arogyacare.org` | `patient123` | `9876543230` | Warm Neutral | **Scheduled** (`3_12_2026`, `12_12_2026`, `21_12_2026`, `30_12_2026`) |
| `UHID-2026-0009` | Manish Tiwari | `manish.tiwari@arogyacare.org` | `patient123` | `9876543231` | Clinical Blue | **Scheduled** (`4_12_2026`, `13_12_2026`, `22_12_2026`, `31_12_2026`) |
| `UHID-2026-0010` | Divya Saxena | `divya.saxena@arogyacare.org` | `patient123` | `9876543232` | Emerald Care | **Scheduled** (`4_12_2026`, `13_12_2026`, `22_12_2026`, `31_12_2026`) |
| `UHID-2026-0011` | Harshvardhan Negi | `harsh.negi@arogyacare.org` | `patient123` | `9876543233` | High Contrast | **Scheduled** (`4_12_2026`, `13_12_2026`, `22_12_2026`, `31_12_2026`) |
| `UHID-2026-0012` | Ishita Chatterjee | `ishita.chatterjee@arogyacare.org` | `patient123` | `9876543234` | Warm Neutral | **Scheduled** (`5_12_2026`, `14_12_2026`, `23_12_2026`, `1_1_2027`) |
| `UHID-2026-0013` | Karan Malhotra | `karan.malhotra@arogyacare.org` | `patient123` | `9876543235` | Clinical Blue | **Scheduled** (`6_12_2026`, `15_12_2026`, `24_12_2026`) |
| `UHID-2026-0014` | Nandini Pillai | `nandini.pillai@arogyacare.org` | `patient123` | `9876543236` | Emerald Care | **Scheduled** (`6_12_2026`, `15_12_2026`, `24_12_2026`) |
| `UHID-2026-0015` | Pranav Kulkarni | `pranav.kulkarni@arogyacare.org` | `patient123` | `9876543237` | High Contrast | **Scheduled** (`7_12_2026`, `16_12_2026`, `25_12_2026`) |
| `UHID-2026-0016` | Ritika Sengupta | `ritika.sengupta@arogyacare.org` | `patient123` | `9876543238` | Warm Neutral | **Scheduled** (`7_12_2026`, `16_12_2026`, `25_12_2026`) |
| `UHID-2026-0017` | Saurabh Bhatia | `saurabh.bhatia@arogyacare.org` | `patient123` | `9876543239` | Clinical Blue | **Scheduled** (`7_12_2026`, `16_12_2026`, `25_12_2026`) |
| `UHID-2026-0018` | Tara Bhandari | `tara.bhandari@arogyacare.org` | `patient123` | `9876543240` | Emerald Care | **Scheduled** (`8_12_2026`, `17_12_2026`, `26_12_2026`) |

---

## 4. Public Guest Auto-Registration Credentials

Visitors who book an appointment without logging in via `/doctors` → `/appointment/:docId` (`POST /api/appointments/public-book`) are automatically assigned the next sequential `UHID-2026-XXXX` ID and provisioned with temporary demo password **`Welcome@123`** (displayed in the on-screen confirmation modal).

---

## 5. Quick Live-Demo Verification Shortcuts

1. **Test 5-Step OPD Check-In -> Consultation (`Priya Verma` + `Dr Aarav Sharma`):**
   - Sign in as **Receptionist** (`reception@arogyacare.org` / `reception123`) and check in **Pooja Iyer** (`UHID-2026-0006`) for `29_11_2026 @ 04:30 PM` (`CAB-101` transitions `Available` -> `Occupied`).
   - Sign in as **Dr Aarav Sharma** (`doctor@arogyacare.org` / `doctor123`) to record symptoms, diagnosis, and medicines (`CAB-101` releases back to `Available`).
2. **Test Checked-In Consultation (`Dr Meera Nair`):**
   - Sign in as `meera.nair@arogyacare.org` / `doctor123` — **Sneha Kapoor** (`UHID-2026-0002`) is already `Checked-In` in `CAB-102`.
3. **Test Pending Billing & Automatic Bed Discharge (`Priya Verma`):**
   - Sign in as `reception@arogyacare.org` / `reception123` and generate the pending bill for **Rohan Mehta**'s (`UHID-2026-0001`) `Completed` visit (`10:00 AM`), or settle `BILL-2026-0002` (₹2,142) / `BILL-2026-0003` (₹6,405) to automatically release `GEN-01` / `ICU-01`.
4. **Test Live Process KPIs, SQC Charts & Audit Trail (`Hospital Admin`):**
   - Sign in as `admin@arogyacare.org` / `admin123` to view timestamp-driven KPIs, SQC Pareto/FMEA/PDCA views, and immutable `AuditLog` entries.
