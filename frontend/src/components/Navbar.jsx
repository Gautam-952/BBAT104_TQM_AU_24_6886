import React, { useContext, useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { AppContext, THEME_PRESETS } from "../context/AppContext.jsx";
import { PUBLIC_TABS, ROLE_HOME, ROLE_TABS } from "../utils/roleRoutes.js";
import {
  Sun,
  Moon,
  Palette,
  ChevronDown,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import BrandLogo from "./BrandLogo.jsx";

const Navbar = () => {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const themeMenuRef = useRef(null);

  const {
    token,
    userData,
    logout,
    darkMode,
    toggleDarkMode,
    themeName,
    applyTheme,
  } = useContext(AppContext);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(event.target)
      ) {
        setShowThemeMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleLogout = () => {
    logout();
    setShowMenu(false);
    navigate("/login");
  };

  const homePath =
    token && userData?.role ? ROLE_HOME[userData.role] || "/" : "/";
  const tabs =
    token && userData?.role
      ? ROLE_TABS[userData.role] || PUBLIC_TABS
      : PUBLIC_TABS;

  return (
    <header className="relative flex items-center justify-between gap-2 sm:gap-3 py-3.5 mb-5 border-b border-slate-200 dark:border-slate-700 w-full max-w-full">
      {/* Left Zone: Brand + Compact Role Pill */}
      <div className="flex items-center gap-2 shrink-0">
        <BrandLogo compact onClick={() => navigate(homePath)} />
        {userData?.role && (
          <span className="hidden sm:inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/30 whitespace-nowrap">
            {userData.role}
          </span>
        )}
      </div>

      {/* Center Zone: Compact Scroll-Safe Navigation Strip */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex items-center min-w-0 flex-1 overflow-x-auto no-scrollbar px-1"
      >
        <ul className="flex items-center gap-0.5 xl:gap-1 mx-auto text-[13px] xl:text-sm font-medium text-slate-700 dark:text-slate-200">
          {tabs.map((tab) => (
            <li key={tab.to} className="shrink-0">
              <NavLink
                to={tab.to}
                className={({ isActive }) =>
                  `block py-1.5 px-2 xl:px-2.5 rounded-lg transition whitespace-nowrap ${
                    isActive
                      ? "text-primary bg-primary/10 font-semibold"
                      : "hover:text-primary hover:bg-slate-100/80 dark:hover:bg-slate-800/70"
                  }`
                }
              >
                {tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Right Zone: Combined Theme Control + Compact User Chip + Logout */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setShowThemeMenu((p) => !p)}
            title="Theme & Display Settings"
            aria-expanded={showThemeMenu}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-primary transition whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="hidden sm:inline">Theme</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {showThemeMenu && (
            <div className="absolute right-0 mt-2 w-60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50 space-y-3">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary transition"
              >
                <span className="flex items-center gap-2">
                  {darkMode ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-600" />
                  )}
                  <span>{darkMode ? "Light Mode" : "Dark Mode"}</span>
                </span>
                <span className="text-[11px] text-primary">
                  {darkMode ? "On" : "Off"}
                </span>
              </button>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Clinical Themes
                </p>
                <div className="flex flex-col gap-1">
                  {Object.entries(THEME_PRESETS).map(([name, hex]) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        applyTheme(name);
                        setShowThemeMenu(false);
                      }}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition ${
                        themeName === name
                          ? "bg-primary/15 text-primary font-semibold"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      <span>{name}</span>
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {token && userData ? (
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex flex-col items-end leading-tight max-w-[130px]">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate max-w-full">
                {userData.name}
              </span>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-full">
                {userData.uhid || userData.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100 transition whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="bg-primary text-white px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium hover:opacity-90 transition whitespace-nowrap shrink-0"
            onClick={() => navigate("/login")}
          >
            Staff / Patient Login
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowMenu((prev) => !prev)}
          className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
          aria-label="Open menu"
        >
          {showMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Narrow Screen Slide-Down Menu (< 1024px) */}
      {showMenu && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-2xl flex flex-col gap-3 lg:hidden">
          {userData && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-primary/10 text-sm">
              <div>
                <p className="font-semibold text-primary">
                  {userData.name} ({userData.role})
                </p>
                {userData.uhid && (
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    {userData.uhid}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={toggleDarkMode}
                className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                aria-label="Toggle Dark Mode"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          )}

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {tabs.map((tab) => (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  onClick={() => setShowMenu(false)}
                  className={({ isActive }) =>
                    `block px-3.5 py-2 rounded-lg border text-sm font-medium transition ${
                      isActive
                        ? "bg-primary text-white border-primary"
                        : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary"
                    }`
                  }
                >
                  {tab.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {token && (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold"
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
