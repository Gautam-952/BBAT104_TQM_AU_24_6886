import { createContext, useEffect, useState, useCallback } from "react";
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
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return "95 111 255";
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r} ${g} ${b}`;
}

const AppContextProvider = (props) => {
  const [doctors, setDoctors] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [bills, setBills] = useState([]);
  const [dashboardKPIs, setDashboardKPIs] = useState(null);
  const [syncVersion, setSyncVersion] = useState(0);

  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [userData, setUserData] = useState(() => {
    try {
      const raw = localStorage.getItem("hms_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(false);

  // Q03.1 Dark Mode & Q03.2 Curated Theme Presets
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("hms_dark_mode") === "true"
  );
  const [themeName, setThemeName] = useState(() => {
    const saved = localStorage.getItem("hms_theme_name");
    return saved && THEME_PRESETS[saved] ? saved : "Clinical Blue";
  });

  const currencySymbol = "₹";
  const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:4000";

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem("hms_dark_mode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const safeName = THEME_PRESETS[themeName] ? themeName : "Clinical Blue";
    const activeHex = THEME_PRESETS[safeName];
    const root = document.documentElement;
    root.style.setProperty("--color-primary", activeHex);
    root.style.setProperty("--color-primary-rgb", hexToRgbString(activeHex));
    localStorage.setItem("hms_theme_name", safeName);
    localStorage.removeItem("hms_custom_color");
  }, [themeName]);

  const persistPreferences = async (nextPrefs) => {
    if (!localStorage.getItem("token")) return;
    try {
      await api.put("/api/auth/preferences", nextPrefs);
    } catch {
      // Non-blocking preference sync
    }
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    persistPreferences({ darkMode: next });
  };

  const applyTheme = (name) => {
    if (!THEME_PRESETS[name]) {
      toast.error("Please select one of the 4 curated themes.");
      return false;
    }
    setThemeName(name);
    persistPreferences({ theme: name });
    return true;
  };

  const getDoctorsData = useCallback(async () => {
    try {
      const { data } = await api.get("/api/doctors");
      if (data.success) {
        setDoctors(data.doctors || []);
        return data.doctors || [];
      }
    } catch (error) {
      console.error(error);
    }
    return [];
  }, []);

  /**
   * Central Live Auto-Sync across all 4 roles.
   * Fetches doctors always, and role-scoped facilities, appointments, bills, and dashboard KPIs when authenticated.
   */
  const refreshHospitalData = useCallback(async () => {
    const activeToken = localStorage.getItem("token");
    const role = userData?.role;

    const tasks = [api.get("/api/doctors")];

    if (activeToken && role) {
      tasks.push(api.get("/api/dashboard"));

      if (role === "Patient") {
        tasks.push(api.get("/api/appointments/my"));
        tasks.push(api.get("/api/billing/my"));
      } else if (role === "Doctor") {
        tasks.push(api.get("/api/appointments/doctor"));
        tasks.push(api.get("/api/facilities"));
      } else if (role === "Receptionist" || role === "Admin") {
        tasks.push(api.get("/api/appointments"));
        tasks.push(api.get("/api/facilities"));
        tasks.push(api.get("/api/billing"));
      }
    }

    const results = await Promise.allSettled(tasks);

    if (results[0]?.status === "fulfilled" && results[0].value.data?.success) {
      setDoctors(results[0].value.data.doctors || []);
    }

    if (activeToken && role) {
      if (results[1]?.status === "fulfilled" && results[1].value.data?.success) {
        setDashboardKPIs(results[1].value.data);
      }
      if (role === "Patient") {
        if (results[2]?.status === "fulfilled" && results[2].value.data?.success) {
          setAppointments(results[2].value.data.appointments || []);
        }
        if (results[3]?.status === "fulfilled" && results[3].value.data?.success) {
          setBills(results[3].value.data.bills || []);
        }
        setFacilities([]);
      } else if (role === "Doctor") {
        if (results[2]?.status === "fulfilled" && results[2].value.data?.success) {
          setAppointments(results[2].value.data.appointments || []);
        }
        if (results[3]?.status === "fulfilled" && results[3].value.data?.success) {
          setFacilities(results[3].value.data.units || []);
        }
        setBills([]);
      } else {
        if (results[2]?.status === "fulfilled" && results[2].value.data?.success) {
          setAppointments(results[2].value.data.appointments || []);
        }
        if (results[3]?.status === "fulfilled" && results[3].value.data?.success) {
          setFacilities(results[3].value.data.units || []);
        }
        if (results[4]?.status === "fulfilled" && results[4].value.data?.success) {
          setBills(results[4].value.data.bills || []);
        }
      }
    } else {
      setDashboardKPIs(null);
      setAppointments([]);
      setFacilities([]);
      setBills([]);
    }

    setSyncVersion((v) => v + 1);
  }, [userData?.role]);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("hms_user");
    setToken("");
    setUserData(null);
    setDashboardKPIs(null);
    setAppointments([]);
    setFacilities([]);
    setBills([]);
    setSyncVersion((v) => v + 1);
  }, []);

  const loadUserProfileData = useCallback(async () => {
    const activeToken = localStorage.getItem("token");
    if (!activeToken) {
      setUserData(null);
      return;
    }
    setAuthLoading(true);
    try {
      const { data } = await api.get("/api/auth/me");
      if (data.success && data.user) {
        setUserData(data.user);
        localStorage.setItem("hms_user", JSON.stringify(data.user));
        if (data.user.preferences) {
          if (typeof data.user.preferences.darkMode === "boolean") {
            setDarkMode(data.user.preferences.darkMode);
          }
          if (
            data.user.preferences.theme &&
            THEME_PRESETS[data.user.preferences.theme]
          ) {
            setThemeName(data.user.preferences.theme);
          }
        }
      }
    } catch (error) {
      console.error(error);
      logout();
    } finally {
      setAuthLoading(false);
    }
  }, [logout]);

  const setAuthSession = useCallback((newToken, newUser) => {
    if (!newToken || !newUser) return;
    localStorage.setItem("token", newToken);
    localStorage.setItem("hms_user", JSON.stringify(newUser));
    setToken(newToken);
    setUserData(newUser);
  }, []);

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

  // Auto-sync on mount and after login/logout
  useEffect(() => {
    refreshHospitalData();
  }, [refreshHospitalData, token]);

  // Auto-sync when window/tab regains focus
  useEffect(() => {
    const handleFocus = () => {
      refreshHospitalData();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshHospitalData();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshHospitalData]);

  useEffect(() => {
    if (token) {
      loadUserProfileData();
    } else {
      setUserData(null);
    }
  }, [token, loadUserProfileData]);

  useEffect(() => {
    const onUnauth = () => logout();
    window.addEventListener("hms:unauthorized", onUnauth);
    return () => window.removeEventListener("hms:unauthorized", onUnauth);
  }, [logout]);

  const value = {
    doctors,
    facilities,
    appointments,
    bills,
    dashboardKPIs,
    syncVersion,
    refreshHospitalData,
    getDoctorsData,
    currencySymbol,
    token,
    setToken,
    backendUrl,
    userData,
    user: userData,
    setUserData,
    authLoading,
    loadUserProfileData,
    loginWithCredentials,
    registerPatient,
    setAuthSession,
    logout,
    darkMode,
    toggleDarkMode,
    themeName,
    applyTheme,
    THEME_PRESETS,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

export default AppContextProvider;
