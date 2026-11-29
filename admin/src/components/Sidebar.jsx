import React, { useContext } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  Users,
  UserPlus,
  Stethoscope,
  IndianRupee,
  FileText,
  UserCircle,
} from "lucide-react";
import { AppContext } from "../context/AppContext.jsx";

const SIDEBAR_BY_ROLE = {
  Admin: [
    { to: "/", label: "Dashboard KPIs", icon: LayoutDashboard, end: true },
    { to: "/all-appointments", label: "Master Appointments", icon: CalendarCheck },
    { to: "/users", label: "Users & Roles", icon: Users },
    { to: "/add-doctor", label: "Add Doctor", icon: UserPlus },
    { to: "/doctors-list", label: "Doctors List", icon: Stethoscope },
    { to: "/billing", label: "Billing Overview", icon: IndianRupee },
    { to: "/calendar", label: "Calendar View", icon: CalendarDays },
  ],
  Doctor: [
    { to: "/", label: "Dashboard KPIs", icon: LayoutDashboard, end: true },
    { to: "/doctor/appointments", label: "My Appointments", icon: CalendarCheck },
    { to: "/consultations", label: "Consultations & Rx", icon: FileText },
    { to: "/patients", label: "Patient History", icon: Users },
    { to: "/calendar", label: "Calendar View", icon: CalendarDays },
    { to: "/doctor/profile", label: "Profile", icon: UserCircle },
  ],
  Receptionist: [
    { to: "/", label: "Dashboard KPIs", icon: LayoutDashboard, end: true },
    { to: "/patients", label: "Patient Registration", icon: UserPlus },
    { to: "/workspace/appointments", label: "Booking & Check-In", icon: CalendarCheck },
    { to: "/billing", label: "Billing & Payments", icon: IndianRupee },
    { to: "/calendar", label: "Calendar View", icon: CalendarDays },
  ],
  Patient: [
    { to: "/", label: "Dashboard KPIs", icon: LayoutDashboard, end: true },
    { to: "/workspace/appointments", label: "My Appointments", icon: CalendarCheck },
    { to: "/consultations", label: "My Prescriptions", icon: FileText },
    { to: "/billing", label: "My Bills", icon: IndianRupee },
    { to: "/calendar", label: "Calendar View", icon: CalendarDays },
  ],
};

const Sidebar = () => {
  const { userData } = useContext(AppContext);
  const items = SIDEBAR_BY_ROLE[userData?.role] || [];

  return (
    <aside className="min-h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 shrink-0">
      <ul className="text-slate-600 dark:text-slate-300 mt-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              end={item.end}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 py-3.5 px-4 md:px-7 md:min-w-60 cursor-pointer transition ${
                  isActive
                    ? "bg-primary/10 text-primary border-r-4 border-primary font-semibold"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800"
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" />
              <p className="hidden md:block text-sm">{item.label}</p>
            </NavLink>
          );
        })}
      </ul>
    </aside>
  );
};

export default Sidebar;
