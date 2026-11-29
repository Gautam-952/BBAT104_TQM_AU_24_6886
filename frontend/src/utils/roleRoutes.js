export const ROLE_HOME = {
  Admin: "/admin/dashboard",
  Doctor: "/doctor/dashboard",
  Receptionist: "/reception/dashboard",
  Patient: "/patient/dashboard",
};

export const ROLE_TABS = {
  Admin: [
    { to: "/admin/dashboard", label: "Dashboard Overview" },
    { to: "/admin/users", label: "Staff & Doctors" },
    { to: "/admin/facilities", label: "Cabins & Wards" },
    { to: "/admin/appointments", label: "Appointments" },
    { to: "/admin/billing", label: "Billing Audit" },
    { to: "/my-profile", label: "Theme & Settings" },
  ],
  Doctor: [
    { to: "/doctor/dashboard", label: "Dashboard Overview" },
    { to: "/doctor/consultations", label: "OPD Queue & Consult" },
    { to: "/doctor/patients", label: "Patient History" },
    { to: "/doctor/calendar", label: "My Schedule" },
    { to: "/my-profile", label: "Profile & Theme" },
  ],
  Receptionist: [
    { to: "/reception/dashboard", label: "Dashboard" },
    { to: "/reception/patients", label: "Patients" },
    { to: "/reception/appointments", label: "Appointments" },
    { to: "/reception/facilities", label: "Cabins & Beds" },
    { to: "/reception/billing", label: "Billing" },
    { to: "/reception/calendar", label: "Calendar" },
  ],
  Patient: [
    { to: "/patient/dashboard", label: "Dashboard Overview" },
    { to: "/doctors", label: "Book Appointment" },
    { to: "/my-appointments", label: "My Appointments" },
    { to: "/patient/consultations", label: "My Prescriptions" },
    { to: "/patient/billing", label: "My Bills" },
    { to: "/my-profile", label: "My Profile" },
  ],
};

export const PUBLIC_TABS = [
  { to: "/", label: "Home" },
  { to: "/doctors", label: "All Doctors" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export const getRoleRoute = (role, section) => {
  const prefixMap = {
    Admin: "/admin",
    Doctor: "/doctor",
    Receptionist: "/reception",
    Patient: "/patient",
  };
  const prefix = prefixMap[role] || "";
  if (role === "Patient" && section === "doctors") return "/doctors";
  if (role === "Patient" && section === "appointments") return "/my-appointments";
  return `${prefix}/${section}`;
};
