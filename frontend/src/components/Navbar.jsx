import React, { useContext, useState } from "react";
import { assets } from "../assets/assets.js";
import { NavLink, useNavigate } from "react-router-dom";
import { AppContext, THEME_PRESETS } from "../context/AppContext.jsx";
import { Sun, Moon, Palette, LogOut, Menu, X } from "lucide-react";

const ROLE_TABS = {
  Admin: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/workspace/appointments", label: "Appointments" },
    { to: "/users", label: "Users & Roles" },
    { to: "/doctors", label: "Doctors" },
    { to: "/billing", label: "Billing Overview" },
    { to: "/calendar", label: "Calendar" },
  ],
  Doctor: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/workspace/appointments", label: "My Appointments" },
    { to: "/consultations", label: "Consultations" },
    { to: "/patients", label: "My Patients" },
    { to: "/calendar", label: "Calendar" },
  ],
  Receptionist: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/patients", label: "Patients" },
    { to: "/workspace/appointments", label: "Appointments" },
    { to: "/billing", label: "Billing" },
    { to: "/doctors", label: "Doctors" },
    { to: "/calendar", label: "Calendar" },
  ],
  Patient: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/doctors", label: "Doctors" },
    { to: "/my-appointments", label: "My Appointments" },
    { to: "/consultations", label: "Prescriptions" },
    { to: "/billing", label: "My Bills" },
    { to: "/calendar", label: "Calendar" },
    { to: "/my-profile", label: "Profile" },
  ],
};

const PUBLIC_TABS = [
  { to: "/", label: "Home" },
  { to: "/doctors", label: "All Doctors" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

const Navbar = () => {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [hexInput, setHexInput] = useState("#5f6FFF");

  const {
    token,
    userData,
    logout,
    darkMode,
    toggleDarkMode,
    themeName,
    applyTheme,
  } = useContext(AppContext);

  const handleLogout = () => {
    logout();
    setShowMenu(false);
    navigate("/login");
  };

  const tabs =
    token && userData?.role ? ROLE_TABS[userData.role] || PUBLIC_TABS : PUBLIC_TABS;

  return (
    <header className="flex items-center justify-between gap-3 py-4 mb-5 border-b border-slate-200 dark:border-slate-700">
      <div className="flex items-center gap-3 shrink-0">
        <img
          onClick={() => navigate(token ? "/dashboard" : "/")}
          src={assets.logo}
          alt="HMS Logo"
          className="w-36 sm:w-40 cursor-pointer dark:brightness-125"
        />
        {userData?.role && (
          <div className="hidden xl:flex items-center gap-1.5">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30">
              {userData.role}
            </span>
            {userData.uhid && (
              <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {userData.uhid}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Dynamic Role-Based Desktop Navigation */}
      <ul className="hidden lg:flex items-center gap-4 text-sm font-medium text-slate-700 dark:text-slate-200">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `py-1 px-2 rounded-md transition whitespace-nowrap ${
                isActive
                  ? "text-primary bg-primary/10 font-semibold"
                  : "hover:text-primary"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </ul>

      {/* Q03 Usability Controls + Auth Actions */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Q03.1 Dark Mode Toggle */}
        <button
          type="button"
          onClick={toggleDarkMode}
          title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-amber-300 hover:border-primary transition"
          aria-label="Toggle Dark Mode"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Q03.2 Custom Themes Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowThemeMenu((p) => !p)}
            title="Select Custom Theme"
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-primary transition"
          >
            <Palette className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">{themeName}</span>
          </button>

          {showThemeMenu && (
            <div className="absolute right-0 mt-2 w-60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Q03 Custom Themes
              </p>
              <div className="flex flex-col gap-1.5">
                {Object.entries(THEME_PRESETS).map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      applyTheme(name);
                      setShowThemeMenu(false);
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm transition ${
                      themeName === name
                        ? "bg-primary/15 text-primary font-semibold"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>{name}</span>
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300"
                      style={{ backgroundColor: hex }}
                    />
                  </button>
                ))}
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                <p className="text-[11px] text-slate-500 mb-1">
                  Custom Hex (#RRGGBB)
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={hexInput}
                    onChange={(e) => setHexInput(e.target.value)}
                    placeholder="#5f6FFF"
                    className="flex-1 text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (applyTheme("Custom", hexInput)) {
                        setShowThemeMenu(false);
                      }
                    }}
                    className="px-2.5 py-1 text-xs rounded bg-primary text-white"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {token && userData ? (
          <div className="flex items-center gap-2">
            <div className="hidden md:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {userData.name}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {userData.role}
                {userData.uhid ? ` · ${userData.uhid}` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="bg-primary text-white px-5 py-2 rounded-full text-sm font-medium hover:opacity-90 transition"
            onClick={() => navigate("/login")}
          >
            Login / Sign Up
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowMenu(true)}
          className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Drawer */}
      {showMenu && (
        <div className="fixed inset-0 z-50 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4 lg:hidden">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
            <img className="w-36" src={assets.logo} alt="HMS Logo" />
            <button
              type="button"
              onClick={() => setShowMenu(false)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {userData && (
            <div className="p-3 rounded-lg bg-primary/10 text-sm">
              <p className="font-semibold text-primary">
                {userData.name} ({userData.role})
              </p>
              {userData.uhid && (
                <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  {userData.uhid}
                </p>
              )}
            </div>
          )}
          <ul className="flex flex-col gap-2">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                onClick={() => setShowMenu(false)}
                className={({ isActive }) =>
                  `px-4 py-2.5 rounded-lg border ${
                    isActive
                      ? "bg-primary text-white border-primary"
                      : "border-slate-200 dark:border-slate-700"
                  }`
                }
              >
                {tab.label}
              </NavLink>
            ))}
          </ul>
          {token && (
            <button
              type="button"
              onClick={handleLogout}
              className="mt-auto w-full py-2.5 rounded-lg bg-rose-600 text-white font-semibold"
            >
              Logout
            </button>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
