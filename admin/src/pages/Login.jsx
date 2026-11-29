import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { ShieldCheck, Stethoscope, ClipboardList, UserCheck } from "lucide-react";
import { toast } from "react-toastify";
import { AppContext } from "../context/AppContext.jsx";

const DEMO_ACCOUNTS = [
  {
    label: "Demo: Admin",
    role: "Admin",
    email: "admin@hms.com",
    password: "admin123",
    icon: ShieldCheck,
    badge: "Full Ops & Users",
    colorClass:
      "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-300",
  },
  {
    label: "Demo: Doctor",
    role: "Doctor",
    email: "doctor@hms.com",
    password: "doctor123",
    icon: Stethoscope,
    badge: "Clinical & Rx",
    colorClass:
      "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-300",
  },
  {
    label: "Demo: Receptionist",
    role: "Receptionist",
    email: "reception@hms.com",
    password: "reception123",
    icon: ClipboardList,
    badge: "Check-In & Billing",
    colorClass:
      "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-300",
  },
  {
    label: "Demo: Patient",
    role: "Patient",
    email: "patient@hms.com",
    password: "patient123",
    icon: UserCheck,
    badge: "UHID Portal",
    colorClass:
      "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-300",
  },
];

const Login = () => {
  const [state, setState] = useState("Login");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { token, userData, loginWithCredentials, registerPatient } =
    useContext(AppContext);
  const navigate = useNavigate();

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (state === "Sign Up") {
        await registerPatient({ name, email, password, phone });
      } else {
        await loginWithCredentials(email, password);
      }
      navigate("/");
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (acct) => {
    setLoading(true);
    setEmail(acct.email);
    setPassword(acct.password);
    try {
      await loginWithCredentials(acct.email, acct.password);
      navigate("/");
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Demo login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && userData) {
      navigate("/");
    }
  }, [token, userData, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md flex flex-col gap-4 p-8 border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 shadow-xl">
        <div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary mb-2">
            BBAT104 HMS Portal · Q03
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {state === "Sign Up" ? "Patient Registration" : "Unified HMS Login"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {state === "Sign Up"
              ? "Creates a Patient account with auto-generated UHID-2026-XXXX."
              : "Sign in or use one-click demo buttons below."}
          </p>
        </div>

        <form onSubmit={onSubmitHandler} className="flex flex-col gap-3">
          {state === "Sign Up" && (
            <>
              <div>
                <label className="text-sm font-medium">Full Name</label>
                <input
                  type="text"
                  className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg w-full p-2.5 mt-1 outline-primary"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium">Phone Number</label>
                <input
                  type="tel"
                  className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg w-full p-2.5 mt-1 outline-primary"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <div>
            <label className="text-sm font-medium">Email</label>
            <input
              type="email"
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg w-full p-2.5 mt-1 outline-primary"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="relative">
            <label className="text-sm font-medium">Password</label>
            <input
              type={showPassword ? "text" : "password"}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg w-full p-2.5 mt-1 pr-10 outline-primary"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <span
              className="absolute right-3 top-[38px] cursor-pointer text-slate-400"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </span>
          </div>

          <button
            className="bg-primary text-white w-full py-2.5 rounded-lg text-base font-medium hover:opacity-90 disabled:opacity-60 mt-1"
            disabled={loading}
          >
            {loading
              ? "Signing in..."
              : state === "Sign Up"
              ? "Register Patient"
              : "Login"}
          </button>
        </form>

        <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            One-Click Demo Login
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acct) => {
              const Icon = acct.icon;
              return (
                <button
                  key={acct.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acct)}
                  className={`flex flex-col items-start p-2.5 rounded-lg border text-left transition ${acct.colorClass}`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-xs sm:text-sm">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>[{acct.label}]</span>
                  </div>
                  <span className="text-[11px] opacity-80 mt-0.5">
                    {acct.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-sm text-center">
          {state === "Sign Up" ? (
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setState("Login")}
            >
              Back to Login
            </button>
          ) : (
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setState("Sign Up")}
            >
              Register New Patient Account
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
