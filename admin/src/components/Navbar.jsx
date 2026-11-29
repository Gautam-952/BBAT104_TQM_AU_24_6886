import React, { useContext, useState } from "react";
import { assets } from "../assets/assets";
import { useNavigate } from "react-router-dom";
import { AppContext, THEME_PRESETS } from "../context/AppContext";
import { Sun, Moon, Palette, LogOut } from "lucide-react";

const Navbar = () => {
  const {
    userData,
    logout,
    darkMode,
    toggleDarkMode,
    themeName,
    applyTheme,
  } = useContext(AppContext);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [hexInput, setHexInput] = useState("#5f6FFF");
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex justify-between items-center px-4 sm:px-8 py-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
      <div className="flex items-center gap-2.5 text-xs">
        <img
          src={assets.admin_logo}
          alt="HMS Portal"
          onClick={() => navigate("/")}
          className="w-36 sm:w-40 cursor-pointer dark:brightness-125"
        />
        {userData?.role && (
          <span className="border px-2.5 py-0.5 rounded-full border-primary/40 bg-primary/10 text-primary font-semibold">
            {userData.role}
          </span>
        )}
        {userData?.uhid && (
          <span className="font-mono px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {userData.uhid}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Q03.1 Dark Mode Toggle */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-amber-300 hover:border-primary"
          title="Toggle Dark Mode"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Q03.2 Custom Theme Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowThemeMenu((p) => !p)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium hover:border-primary"
          >
            <Palette className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">{themeName}</span>
          </button>

          {showThemeMenu && (
            <div className="absolute right-0 mt-2 w-56 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50">
              <p className="text-xs font-semibold uppercase text-slate-400 mb-2">
                Q03 Custom Themes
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
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm ${
                      themeName === name
                        ? "bg-primary/15 text-primary font-semibold"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>{name}</span>
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: hex }}
                    />
                  </button>
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 flex gap-1">
                <input
                  type="text"
                  value={hexInput}
                  onChange={(e) => setHexInput(e.target.value)}
                  className="flex-1 text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (applyTheme("Custom", hexInput)) setShowThemeMenu(false);
                  }}
                  className="px-2 py-1 text-xs rounded bg-primary text-white"
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>

        <span className="hidden md:inline text-xs font-medium text-slate-600 dark:text-slate-300">
          {userData?.name}
        </span>

        <button
          className="flex items-center gap-1.5 bg-primary text-white text-xs sm:text-sm px-4 py-2 rounded-full hover:opacity-90"
          onClick={handleLogout}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Navbar;
