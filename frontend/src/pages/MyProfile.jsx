import React, { useContext, useState } from "react";
import { AppContext, THEME_PRESETS } from "../context/AppContext";
import api from "../api/axiosClient.js";
import { toast } from "react-toastify";
import { AiOutlineLoading3Quarters } from "react-icons/ai";
import { Sun, Moon, Palette } from "lucide-react";
import {
  validateName,
  validatePhone,
  normalizePhone,
} from "../utils/validators.js";

const MyProfile = () => {
  const {
    userData,
    setUserData,
    loadUserProfileData,
    darkMode,
    toggleDarkMode,
    themeName,
    applyTheme,
  } = useContext(AppContext);
  const [isEdit, setIsEdit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [hexInput, setHexInput] = useState("#5f6FFF");

  const updateUserProfileData = async () => {
    const nErr = validateName(userData?.name);
    const pErr = validatePhone(userData?.phone, { required: false });
    setNameError(nErr);
    setPhoneError(pErr);
    if (nErr || pErr) {
      toast.error(nErr || pErr);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.put("/api/users/profile", {
        name: userData.name.trim(),
        phone: userData.phone ? normalizePhone(userData.phone) : "",
        address: userData.address || { line1: "", line2: "" },
        age: userData.age ?? "",
        dob: userData.dob,
        gender: userData.gender,
      });

      if (data.success) {
        toast.success(data.message);
        await loadUserProfileData();
        setIsEdit(false);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    userData && (
      <div className="max-w-2xl space-y-6 pb-10">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <img
              className="w-24 h-24 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              src={userData.image}
              alt={userData.name}
            />
            <div className="flex-1">
              {isEdit ? (
                <div>
                  <input
                    type="text"
                    className="bg-slate-50 dark:bg-slate-800 text-2xl font-bold w-full max-w-xs outline-primary border rounded-lg px-3 py-1"
                    value={userData.name}
                    spellCheck={false}
                    onChange={(e) => {
                      setNameError(validateName(e.target.value));
                      setUserData((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }));
                    }}
                  />
                  {nameError && (
                    <p className="text-xs text-rose-500 mt-1">{nameError}</p>
                  )}
                </div>
              ) : (
                <p className="font-bold text-2xl text-slate-900 dark:text-white">
                  {userData.name}
                </p>
              )}

              {/* Read-Only Role & UHID Badges */}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  Role: {userData.role} (Read-only)
                </span>
                {userData.uhid && (
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {userData.uhid} (Read-only)
                  </span>
                )}
              </div>
            </div>
          </div>

          <hr className="border-slate-200 dark:border-slate-700" />

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Contact Information
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-y-3 text-sm">
              <p className="font-medium text-slate-600 dark:text-slate-400">
                Email:
              </p>
              <p className="text-primary font-medium">{userData.email}</p>

              <p className="font-medium text-slate-600 dark:text-slate-400">
                Phone:
              </p>
              {isEdit ? (
                <div>
                  <input
                    type="tel"
                    className="bg-slate-50 dark:bg-slate-800 max-w-xs outline-primary border rounded-lg px-3 py-1.5"
                    value={userData.phone || ""}
                    onChange={(e) => {
                      setPhoneError(
                        validatePhone(e.target.value, { required: false })
                      );
                      setUserData((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }));
                    }}
                  />
                  {phoneError && (
                    <p className="text-xs text-rose-500 mt-1">{phoneError}</p>
                  )}
                </div>
              ) : (
                <p>{userData.phone || "Not Provided"}</p>
              )}

              <p className="font-medium text-slate-600 dark:text-slate-400">
                Address:
              </p>
              {isEdit ? (
                <div className="space-y-1.5 max-w-sm">
                  <input
                    type="text"
                    placeholder="Address Line 1"
                    className="w-full bg-slate-50 dark:bg-slate-800 outline-primary border rounded-lg px-3 py-1.5"
                    value={userData.address?.line1 || ""}
                    onChange={(e) =>
                      setUserData((prev) => ({
                        ...prev,
                        address: { ...prev.address, line1: e.target.value },
                      }))
                    }
                  />
                  <input
                    type="text"
                    placeholder="City / State"
                    value={userData.address?.line2 || ""}
                    className="w-full bg-slate-50 dark:bg-slate-800 outline-primary border rounded-lg px-3 py-1.5"
                    onChange={(e) =>
                      setUserData((prev) => ({
                        ...prev,
                        address: { ...prev.address, line2: e.target.value },
                      }))
                    }
                  />
                </div>
              ) : (
                <p className="text-slate-600 dark:text-slate-300">
                  {userData.address?.line1 || "—"}
                  {userData.address?.line2 ? `, ${userData.address.line2}` : ""}
                </p>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Basic Details
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-y-3 text-sm">
              <p className="font-medium text-slate-600 dark:text-slate-400">
                Age:
              </p>
              {isEdit ? (
                <input
                  type="number"
                  min="0"
                  max="130"
                  className="max-w-[120px] bg-slate-50 dark:bg-slate-800 outline-primary border rounded-lg px-3 py-1.5"
                  value={userData.age ?? ""}
                  onChange={(e) =>
                    setUserData((prev) => ({ ...prev, age: e.target.value }))
                  }
                />
              ) : (
                <p>{userData.age ?? "Not Set"}</p>
              )}

              <p className="font-medium text-slate-600 dark:text-slate-400">
                Gender:
              </p>
              {isEdit ? (
                <select
                  onChange={(e) =>
                    setUserData((prev) => ({ ...prev, gender: e.target.value }))
                  }
                  value={userData.gender}
                  className="max-w-[160px] bg-slate-50 dark:bg-slate-800 outline-primary border rounded-lg px-3 py-1.5"
                >
                  <option value="Not Selected">Not Selected</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              ) : (
                <p>{userData.gender}</p>
              )}

              <p className="font-medium text-slate-600 dark:text-slate-400">
                Date of Birth:
              </p>
              {isEdit ? (
                <input
                  type="date"
                  value={
                    userData.dob && userData.dob !== "Not Selected"
                      ? userData.dob
                      : ""
                  }
                  className="max-w-[180px] bg-slate-50 dark:bg-slate-800 outline-primary border rounded-lg px-3 py-1.5"
                  onChange={(e) =>
                    setUserData((prev) => ({ ...prev, dob: e.target.value }))
                  }
                />
              ) : (
                <p>{userData.dob}</p>
              )}
            </div>
          </div>

          <div className="pt-2">
            {isEdit ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="px-6 py-2 rounded-full bg-primary text-white text-sm font-medium hover:opacity-90 flex items-center gap-2"
                  onClick={updateUserProfileData}
                  disabled={loading}
                >
                  {loading ? (
                    <AiOutlineLoading3Quarters className="animate-spin text-base" />
                  ) : (
                    "Save Profile"
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEdit(false)}
                  className="px-5 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="border border-primary text-primary px-6 py-2 rounded-full text-sm font-medium hover:bg-primary hover:text-white transition"
                onClick={() => setIsEdit(true)}
              >
                Edit Profile
              </button>
            )}
          </div>
        </div>

        {/* Embedded Q03 Usability Preferences (Dark Mode & Custom Themes) */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
          <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="w-5 h-5 text-primary" />
            <span>Q03 Display & Theme Preferences</span>
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Dark Mode</p>
              <p className="text-xs text-slate-500">
                Reduces eye strain during extended viewing.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:border-primary"
            >
              {darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-primary" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>

          <div>
            <p className="text-sm font-medium mb-2">Custom Medical Theme</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(THEME_PRESETS).map(([name, hex]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => applyTheme(name)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                    themeName === name
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: hex }}
                  />
                  <span>{name}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 mt-3 max-w-xs">
              <input
                type="text"
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                placeholder="#5f6FFF"
                className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => applyTheme("Custom", hexInput)}
                className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium"
              >
                Apply Hex
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  );
};

export default MyProfile;
