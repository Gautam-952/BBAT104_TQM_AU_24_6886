export const ROLE_HOME = {
  Admin: "/admin/dashboard",
  Doctor: "/doctor/dashboard",
  Receptionist: "/reception/dashboard",
  Patient: "/patient/dashboard",
};

export const ROLE_TABS = {
  Admin: [
    { to: "/admin/dashboard", label: "Overview" },
    { to: "/admin/users", label: "Staff" },
    { to: "/admin/facilities", label: "Cabins" },
    { to: "/admin/appointments", label: "Appointments" },
    { to: "/admin/billing", label: "Billing" },
    { to: "/admin/audit-logs", label: "Audit Trail" },
    { to: "/my-profile", label: "Settings" },
  ],
  Doctor: [
    { to: "/doctor/dashboard", label: "Overview" },
    { to: "/doctor/consultations", label: "OPD Queue" },
    { to: "/doctor/patients", label: "Patients" },
    { to: "/doctor/calendar", label: "Schedule" },
    { to: "/my-profile", label: "Profile" },
  ],
  Receptionist: [
    { to: "/reception/dashboard", label: "Overview" },
    { to: "/reception/patients", label: "Patients" },
    { to: "/reception/appointments", label: "Appointments" },
    { to: "/reception/facilities", label: "Cabins" },
    { to: "/reception/billing", label: "Billing" },
    { to: "/reception/calendar", label: "Calendar" },
  ],
  Patient: [
    { to: "/patient/dashboard", label: "Overview" },
    { to: "/doctors", label: "Book Slot" },
    { to: "/my-appointments", label: "Appointments" },
    { to: "/patient/consultations", label: "Prescriptions" },
    { to: "/patient/billing", label: "Bills" },
    { to: "/my-profile", label: "Profile" },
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
