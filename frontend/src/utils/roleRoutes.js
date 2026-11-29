export const ROLE_HOME = {
  Admin: "/admin/dashboard",
  Doctor: "/doctor/dashboard",
  Receptionist: "/reception/dashboard",
  Patient: "/patient/dashboard",
};

export const ROLE_TABS = {
  Admin: [
    { to: "/admin/dashboard", label: "Dashboard" },
    { to: "/admin/appointments", label: "Appointments" },
    { to: "/admin/users", label: "Users & Roles" },
    { to: "/admin/doctors", label: "Doctors" },
    { to: "/admin/billing", label: "Billing Overview" },
    { to: "/admin/calendar", label: "Calendar" },
  ],
  Doctor: [
    { to: "/doctor/dashboard", label: "Dashboard" },
    { to: "/doctor/appointments", label: "My Appointments" },
    { to: "/doctor/consultations", label: "Consultations" },
    { to: "/doctor/patients", label: "My Patients" },
    { to: "/doctor/calendar", label: "Calendar" },
  ],
  Receptionist: [
    { to: "/reception/dashboard", label: "Dashboard" },
    { to: "/reception/patients", label: "Patients" },
    { to: "/reception/appointments", label: "Appointments" },
    { to: "/reception/billing", label: "Billing" },
    { to: "/reception/doctors", label: "Doctors" },
    { to: "/reception/calendar", label: "Calendar" },
  ],
  Patient: [
    { to: "/patient/dashboard", label: "Dashboard" },
    { to: "/doctors", label: "Doctors" },
    { to: "/my-appointments", label: "My Appointments" },
    { to: "/patient/consultations", label: "Prescriptions" },
    { to: "/patient/billing", label: "My Bills" },
    { to: "/patient/calendar", label: "Calendar" },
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
