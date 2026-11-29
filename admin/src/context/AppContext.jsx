import { createContext, useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../api/axiosClient.js";

export const AppContext = createContext();

export const THEME_PRESETS = {
  "Clinical Blue": "#5f6FFF",
  "Emerald Care": "#10b981",
  "High Contrast": "#ca8a04",
  "Warm Neutral": "#f97316",
};

function hexToRgbString(hex) {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return "95 111 255";
  return `${(num >> 16) & 255} ${(num >> 8) & 255} ${num & 255}`;
}

export function isValidHexColor(hex) {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test((hex || "").trim());
}

const AppContextProvider = (props) => {
  const currency = "₹";
  const currencySymbol = "₹";
  const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:4000";

  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [userData, setUserData] = useState(() => {
    try {
      const raw = localStorage.getItem("hms_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [doctors, setDoctors] = useState([]);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("hms_dark_mode") === "true"
  );
  const [themeName, setThemeName] = useState(
    () => localStorage.getItem("hms_theme_name") || "Clinical Blue"
  );
  const [customColor, setCustomColor] = useState(
    () => localStorage.getItem("hms_custom_color") || "#5f6FFF"
  );

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem("hms_dark_mode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const activeHex = THEME_PRESETS[themeName] || customColor || "#5f6FFF";
    const root = document.documentElement;
    root.style.setProperty("--color-primary", activeHex);
    root.style.setProperty("--color-primary-rgb", hexToRgbString(activeHex));
    localStorage.setItem("hms_theme_name", themeName);
    localStorage.setItem("hms_custom_color", activeHex);
  }, [themeName, customColor]);

  const persistPreferences = async (nextPrefs) => {
    if (!localStorage.getItem("token")) return;
    try {
      await api.put("/api/auth/preferences", nextPrefs);
    } catch {
      // Non-blocking
    }
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    persistPreferences({ darkMode: next });
  };

  const applyTheme = (name, hexOverride = null) => {
    if (name === "Custom" && hexOverride) {
      if (!isValidHexColor(hexOverride)) {
        toast.error("Invalid hex color. Use #RGB or #RRGGBB format.");
        return false;
      }
      setThemeName("Custom");
      setCustomColor(hexOverride);
      persistPreferences({ theme: "Custom", customColor: hexOverride });
      return true;
    }
    if (THEME_PRESETS[name]) {
      setThemeName(name);
      setCustomColor(THEME_PRESETS[name]);
      persistPreferences({ theme: name, customColor: THEME_PRESETS[name] });
      return true;
    }
    return false;
  };

  const getDoctorsData = useCallback(async () => {
    try {
      const { data } = await api.get("/api/doctor/list");
      if (data.success) setDoctors(data.doctors);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("hms_user");
    localStorage.removeItem("aToken");
    localStorage.removeItem("dToken");
    setToken("");
    setUserData(null);
  }, []);

  const loadMe = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      setUserData(null);
      return;
    }
    try {
      const { data } = await api.get("/api/auth/me");
      if (data.success && data.user) {
        setUserData(data.user);
        localStorage.setItem("hms_user", JSON.stringify(data.user));
      }
    } catch {
      logout();
    }
  }, [logout]);

  const loginWithCredentials = async (email, password) => {
    const { data } = await api.post("/api/auth/login", { email, password });
    if (data.success) {
      localStorage.setItem("token", data.token);
      localStorage.setItem("hms_user", JSON.stringify(data.user));
      setToken(data.token);
      setUserData(data.user);
      toast.success(data.message || `Logged in as ${data.user.role}`);
      return data.user;
    }
    throw new Error(data.message || "Login failed");
  };

  const registerPatient = async ({ name, email, password, phone }) => {
    const { data } = await api.post("/api/auth/register", {
      name,
      email,
      password,
      phone,
    });
    if (data.success) {
      localStorage.setItem("token", data.token);
      localStorage.setItem("hms_user", JSON.stringify(data.user));
      setToken(data.token);
      setUserData(data.user);
      toast.success(data.message || "Registered successfully");
      return data.user;
    }
    throw new Error(data.message || "Registration failed");
  };

  useEffect(() => {
    getDoctorsData();
  }, [getDoctorsData]);

  useEffect(() => {
    if (token) loadMe();
  }, [token, loadMe]);

  useEffect(() => {
    const onUnauth = () => logout();
    window.addEventListener("hms:unauthorized", onUnauth);
    return () => window.removeEventListener("hms:unauthorized", onUnauth);
  }, [logout]);

  const months = [
    "",
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const slotDateFormat = (slotDate) => {
    if (!slotDate) return "";
    const dateArray = slotDate.split("_");
    return `${dateArray[0]} ${months[Number(dateArray[1])] || ""} ${dateArray[2]}`;
  };

  const calculateAge = (dob) => {
    if (!dob || dob === "Not Selected") return "—";
    const today = new Date();
    const birthDate = new Date(dob);
    if (Number.isNaN(birthDate.getTime())) return "—";
    let age = today.getFullYear() - birthDate.getFullYear();
    const month = today.getMonth() - birthDate.getMonth();
    if (month < 0 || (month === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const value = {
    calculateAge,
    slotDateFormat,
    currency,
    currencySymbol,
    backendUrl,
    token,
    setToken,
    userData,
    user: userData,
    setUserData,
    doctors,
    getDoctorsData,
    loginWithCredentials,
    registerPatient,
    logout,
    darkMode,
    toggleDarkMode,
    themeName,
    customColor,
    applyTheme,
    THEME_PRESETS,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

export default AppContextProvider;
