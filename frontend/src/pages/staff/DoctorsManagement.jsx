import React, { useContext, useEffect, useState } from "react";
import { Stethoscope, UserPlus, Search, CheckCircle2, XCircle } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";
import { validateName } from "../../utils/validators.js";

const SPECIALITIES = [
  "General Physician",
  "Gynecologist",
  "Dermatologist",
  "Pediatricians",
  "Neurologist",
  "Gastroenterologist",
  "Cardiologist",
  "Orthopedist",
];

const DoctorsManagement = () => {
  const { currencySymbol, refreshHospitalData, syncVersion } =
    useContext(AppContext);
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState("");
  const [specialityFilter, setSpecialityFilter] = useState("All");

  // Add Doctor Form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [speciality, setSpeciality] = useState("General Physician");
  const [degree, setDegree] = useState("MBBS, MD");
  const [experience, setExperience] = useState("5 Years");
  const [fee, setFee] = useState("600");
  const [about, setAbout] = useState("");
  const [address1, setAddress1] = useState("OPD Wing");
  const address2 = "ArogyaCare Medical Center";
  const [submitting, setSubmitting] = useState(false);
  const [nameError, setNameError] = useState("");

  const loadDoctors = async () => {
    try {
      const { data } = await api.post("/api/admin/all-doctors", {});
      if (data.success) setDoctors(data.doctors);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to fetch doctors");
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [syncVersion]);

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    const nErr = validateName(name);
    setNameError(nErr);
    if (nErr) {
      toast.error(nErr);
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("email", email);
      formData.append("password", password);
      formData.append("speciality", speciality);
      formData.append("degree", degree);
      formData.append("experience", experience);
      formData.append("fee", Number(fee));
      formData.append("about", about);
      formData.append(
        "address",
        JSON.stringify({ line1: address1, line2: address2 })
      );

      const { data } = await api.post("/api/admin/add-doctor", formData);
      if (data.success) {
        toast.success(data.message);
        setName("");
        setEmail("");
        setPassword("");
        setAbout("");
        loadDoctors();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add doctor");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAvailability = async (docId) => {
    try {
      const { data } = await api.post("/api/admin/change-availability", {
        docId,
      });
      if (data.success) {
        toast.success(data.message);
        loadDoctors();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update availability");
    }
  };

  const filtered = doctors.filter((d) => {
    if (
      specialityFilter !== "All" &&
      (d.speciality || "").trim().toLowerCase() !==
        specialityFilter.trim().toLowerCase()
    )
      return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (d.name || "").toLowerCase().includes(q) ||
        (d.speciality || "").toLowerCase().includes(q) ||
        (d.degree || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Admin Doctor Roster & Availability
          </span>
          <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5">
            <Stethoscope className="w-5 h-5 text-primary" />
            <span>Doctors Directory Management</span>
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, degree..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={specialityFilter}
            onChange={(e) => setSpecialityFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Specialities</option>
            {SPECIALITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Add Doctor Form */}
      <form
        onSubmit={handleAddDoctor}
        className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
      >
        <h2 className="font-semibold flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-primary" />
          <span>Add New Doctor (Creates Profile + Doctor Login)</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-start">
          <div>
            <input
              type="text"
              placeholder="Doctor Name *"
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
          <input
            type="password"
            placeholder="Password (min 6) *"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <select
            value={speciality}
            onChange={(e) => setSpeciality(e.target.value)}
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            {SPECIALITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Degree (e.g. MBBS, MD) *"
            value={degree}
            onChange={(e) => setDegree(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="text"
            placeholder="Experience *"
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="number"
            placeholder="Fee *"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <input
            type="text"
            placeholder="OPD Room / Wing *"
            value={address1}
            onChange={(e) => setAddress1(e.target.value)}
            required
            className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
        <textarea
          rows={2}
          placeholder="About doctor & clinical focus *"
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          required
          className="w-full p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Adding..." : "Add Doctor"}
        </button>
      </form>

      {/* Doctors Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((doc) => (
          <div
            key={doc._id}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
          >
            <img
              src={doc.image}
              alt={doc.name}
              className="w-full h-40 object-cover bg-primary/10"
            />
            <div className="p-4 space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-white">
                {doc.name}
              </p>
              <p className="text-xs text-slate-500">
                {doc.speciality} · {doc.degree}
              </p>
              <p className="text-xs font-medium text-primary">
                Fee: {currencySymbol}
                {doc.fees ?? doc.fee} · {doc.cabinCode || "Auto Cabin"} ·{" "}
                {doc.experience}
              </p>
              <button
                type="button"
                onClick={() => toggleAvailability(doc._id)}
                className={`mt-2 w-full py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition ${
                  doc.available
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                    : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                }`}
              >
                {doc.available ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Available (Click to Pause)
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    Unavailable (Click to Enable)
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DoctorsManagement;
