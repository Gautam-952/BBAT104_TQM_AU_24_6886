import React, { useContext, useEffect, useState } from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { ShieldCheck, Stethoscope, ClipboardList, UserCheck } from "lucide-react";
import { AppContext } from "../context/AppContext.jsx";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { ROLE_HOME } from "../utils/roleRoutes.js";
import { validateName, validatePhone, normalizePhone } from "../utils/validators.js";
import BrandLogo from "../components/BrandLogo.jsx";

const DEMO_ACCOUNTS = [
  {
    label: "Demo: Admin",
    role: "Admin",
    email: "admin@arogyacare.org",
    password: "admin123",
    icon: ShieldCheck,
    badge: "Full Ops & Users",
    colorClass:
      "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-300",
  },
  {
    label: "Demo: Doctor",
    role: "Doctor",
    email: "doctor@arogyacare.org",
    password: "doctor123",
    icon: Stethoscope,
    badge: "Clinical & Rx",
    colorClass:
      "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-300",
  },
  {
    label: "Demo: Receptionist",
    role: "Receptionist",
    email: "reception@arogyacare.org",
    password: "reception123",
    icon: ClipboardList,
    badge: "Check-In & Billing",
    colorClass:
      "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-300",
  },
  {
    label: "Demo: Patient",
    role: "Patient",
    email: "patient@arogyacare.org",
    password: "patient123",
    icon: UserCheck,
    badge: "UHID Portal",
    colorClass:
      "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-300",
  },
];

const Login = () => {
  const navigate = useNavigate();
  const [state, setState] = useState("Login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const { token, userData, loginWithCredentials, registerPatient } =
    useContext(AppContext);

  const handleNameChange = (val) => {
    setName(val);
    setNameError(validateName(val));
  };

  const handlePhoneChange = (val) => {
    setPhone(val);
    setPhoneError(validatePhone(val, { required: true }));
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (state === "Sign Up") {
      const nErr = validateName(name);
      const pErr = validatePhone(phone, { required: true });
      setNameError(nErr);
      setPhoneError(pErr);
      if (nErr || pErr) {
        toast.error(nErr || pErr);
        return;
      }
    }
    setSubmitting(true);
    try {
      let loggedUser;
      if (state === "Sign Up") {
        loggedUser = await registerPatient({
          name: name.trim(),
          email,
          password,
          phone: normalizePhone(phone),
        });
      } else {
        loggedUser = await loginWithCredentials(email, password);
      }
      navigate(ROLE_HOME[loggedUser?.role] || "/patient/dashboard", {
        replace: true,
      });
    } catch (error) {
      const msg =
        error.response?.data?.message || error.message || "Authentication failed";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (account) => {
    setSubmitting(true);
    setEmail(account.email);
    setPassword(account.password);
    try {
      const loggedUser = await loginWithCredentials(
        account.email,
        account.password
      );
      navigate(ROLE_HOME[loggedUser?.role] || "/patient/dashboard", {
        replace: true,
      });
    } catch (error) {
      const msg =
        error.response?.data?.message || error.message || "Demo login failed";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (token && userData?.role) {
      navigate(ROLE_HOME[userData.role] || "/patient/dashboard", {
        replace: true,
      });
    }
  }, [token, userData, navigate]);

  return (
    <div className="min-h-[82vh] flex items-center justify-center py-8 px-2">
      <div className="w-full max-w-md flex flex-col gap-5 p-8 border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 shadow-xl">
        <div>
          <div className="mb-3">
            <BrandLogo />
          </div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary mb-2">
            ArogyaCare HMS · Q03 Usability
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {state === "Sign Up" ? "Patient Registration" : "ArogyaCare HMS Login"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {state === "Sign Up"
              ? "Public registration creates a Patient account with auto-generated UHID-2026-XXXX."
              : "Sign in with your role credentials or use one-click demo access below."}
          </p>
        </div>

        <form onSubmit={onSubmitHandler} className="flex flex-col gap-3">
          {state === "Sign Up" && (
            <>
              <div>
                <label className="text-sm font-medium">Full Name</label>
                <input
                  type="text"
                  onChange={(e) => handleNameChange(e.target.value)}
                  value={name}
                  placeholder="e.g. Rohan Mehta"
                  className={`border rounded-lg w-full p-2.5 mt-1 outline-primary bg-white dark:bg-slate-800 ${
                    nameError
                      ? "border-rose-500"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                  required
                />
                {nameError && (
                  <p className="text-xs text-rose-500 mt-1">{nameError}</p>
                )}
              </div>
              <div>
                <label className="text-sm font-medium">
                  Phone Number{" "}
                  <span className="text-xs text-slate-400">
                    (10-digit Indian mobile · Poka-Yoke check)
                  </span>
                </label>
                <input
                  type="tel"
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  value={phone}
                  placeholder="e.g. 9876543210"
                  className={`border rounded-lg w-full p-2.5 mt-1 outline-primary bg-white dark:bg-slate-800 ${
                    phoneError
                      ? "border-rose-500"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                  required
                />
                {phoneError && (
                  <p className="text-xs text-rose-500 mt-1">{phoneError}</p>
                )}
              </div>
            </>
          )}

          <div>
            <label className="text-sm font-medium">Email</label>
            <input
              type="email"
              onChange={(e) => setEmail(e.target.value)}
              value={email}
              placeholder="name@arogyacare.org"
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg w-full p-2.5 mt-1 outline-primary"
              required
            />
          </div>

          <div className="relative">
            <label className="text-sm font-medium">Password</label>
            <input
              type={showPassword ? "text" : "password"}
              onChange={(e) => setPassword(e.target.value)}
              value={password}
              placeholder="••••••••"
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg w-full p-2.5 mt-1 pr-10 outline-primary"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-[38px] text-slate-400 hover:text-slate-600"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-primary text-white py-2.5 rounded-lg text-base font-medium hover:opacity-90 transition disabled:opacity-60 mt-1"
          >
            {submitting
              ? "Please wait..."
              : state === "Sign Up"
              ? "Register Patient (Auto-UHID)"
              : "Login"}
          </button>
        </form>

        {/* One-Click Demo Login Panel */}
        <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
            One-Click Demo Login (4 Frozen RBAC Roles)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acct) => {
              const Icon = acct.icon;
              return (
                <button
                  key={acct.role}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(acct)}
                  className={`flex flex-col items-start p-2.5 rounded-lg border text-left transition ${acct.colorClass}`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-sm">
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
            <p>
              Already have an account?{" "}
              <button
                type="button"
                className="text-primary underline font-medium"
                onClick={() => setState("Login")}
              >
                Login here
              </button>
            </p>
          ) : (
            <p>
              New patient?{" "}
              <button
                type="button"
                className="text-primary underline font-medium"
                onClick={() => setState("Sign Up")}
              >
                Create Patient Account
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
