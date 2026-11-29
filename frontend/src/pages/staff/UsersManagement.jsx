import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserPlus, Users, Search, Trash2, Stethoscope } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";
import {
  validateName,
  validatePhone,
  normalizePhone,
} from "../../utils/validators.js";

const UsersManagement = () => {
  const navigate = useNavigate();
  const { refreshHospitalData, syncVersion } = useContext(AppContext);
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("Doctor");
  const [speciality, setSpeciality] = useState("General Physician");
  const [fee, setFee] = useState("600");
  const [cabinCode, setCabinCode] = useState("");
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const loadUsers = async () => {
    try {
      const { data } = await api.get("/api/users", {
        params: {
          ...(roleFilter !== "All" ? { role: roleFilter } : {}),
          ...(search ? { search } : {}),
        },
      });
      if (data.success) setUsers(data.users);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to fetch users");
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter, search, syncVersion]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const nErr = validateName(name);
    const pErr = validatePhone(phone, { required: true });
    setNameError(nErr);
    setPhoneError(pErr);
    if (nErr || pErr) {
      toast.error(nErr || pErr);
      return;
    }

    try {
      const { data } = await api.post("/api/users", {
        name: name.trim(),
        email,
        phone: normalizePhone(phone),
        password,
        role,
        ...(role === "Doctor"
          ? {
              speciality,
              fee: Number(fee) || 600,
              ...(cabinCode.trim() ? { cabinCode: cabinCode.trim() } : {}),
            }
          : {}),
      });
      if (data.success) {
        toast.success(data.message);
        setName("");
        setEmail("");
        setPhone("");
        setPassword("");
        setCabinCode("");
        setNameError("");
        setPhoneError("");
        loadUsers();
        await refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create user");
    }
  };

  const handleDelete = async (id) => {
    try {
      const { data } = await api.delete(`/api/users/${id}`);
      if (data.success) {
        toast.success(data.message);
        loadUsers();
        await refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete user");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Admin User & RBAC Governance
          </span>
          <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5">
            <Users className="w-5 h-5 text-primary" />
            <span>Users & Role Accounts</span>
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, UHID..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Doctor">Doctor</option>
            <option value="Receptionist">Receptionist</option>
            <option value="Patient">Patient</option>
          </select>
          <button
            type="button"
            onClick={() => navigate("/admin/doctors")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-primary text-primary font-medium hover:bg-primary/10"
          >
            <Stethoscope className="w-4 h-4" />
            Doctor Availability
          </button>
        </div>
      </div>

      {/* Create Staff / User Account */}
      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
      >
        <h2 className="font-semibold flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-primary" />
          <span>Provision Privileged / Staff / Patient Account</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-start">
          <div>
            <input
              type="text"
              placeholder="Full Name *"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(validateName(e.target.value));
              }}
              required
              className={`w-full p-2 text-sm rounded-lg border bg-white dark:bg-slate-800 ${
                nameError
                  ? "border-rose-500"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            />
            {nameError && (
              <p className="text-[11px] text-rose-500 mt-1">{nameError}</p>
            )}
          </div>
          <input
            type="email"
            placeholder="Email *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <div>
            <input
              type="tel"
              placeholder="10-Digit Mobile *"
              value={phone}
              required
              onChange={(e) => {
                setPhone(e.target.value);
                setPhoneError(validatePhone(e.target.value, { required: true }));
              }}
              className={`w-full p-2 text-sm rounded-lg border bg-white dark:bg-slate-800 ${
                phoneError
                  ? "border-rose-500"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            />
            {phoneError && (
              <p className="text-[11px] text-rose-500 mt-1">{phoneError}</p>
            )}
          </div>
          <input
            type="password"
            placeholder="Password (min 6)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="Doctor">Doctor</option>
            <option value="Receptionist">Receptionist</option>
            <option value="Admin">Admin</option>
            <option value="Patient">Patient (Auto-UHID)</option>
          </select>
        </div>

        {role === "Doctor" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
            <select
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              className="w-full p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="General Physician">General Physician</option>
              <option value="Gynecologist">Gynecologist</option>
              <option value="Dermatologist">Dermatologist</option>
              <option value="Pediatricians">Pediatricians</option>
              <option value="Neurologist">Neurologist</option>
              <option value="Gastroenterologist">Gastroenterologist</option>
              <option value="Cardiologist">Cardiologist</option>
              <option value="Orthopedist">Orthopedist</option>
            </select>
            <input
              type="number"
              min="0"
              placeholder="Consultation Fee (₹)"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="w-full p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              type="text"
              placeholder="Cabin Code (optional, e.g. CAB-106)"
              value={cabinCode}
              onChange={(e) => setCabinCode(e.target.value)}
              className="w-full p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        )}

        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
        >
          Create {role} Account
        </button>
      </form>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">UHID / Cabin</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="py-3 px-4 font-medium">
                  <p>{u.name}</p>
                  {u.role === "Doctor" && u.speciality && (
                    <p className="text-xs text-slate-400">
                      {u.speciality} · ₹{u.fees ?? u.fee ?? 600}
                    </p>
                  )}
                </td>
                <td className="py-3 px-4 text-slate-500">{u.email}</td>
                <td className="py-3 px-4">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                    {u.role}
                  </span>
                </td>
                <td className="py-3 px-4 font-mono text-xs">
                  {u.uhid || u.cabinCode || "—"}
                </td>
                <td className="py-3 px-4">{u.phone || "—"}</td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleDelete(u._id)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 rounded"
                    title="Delete User"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default UsersManagement;
