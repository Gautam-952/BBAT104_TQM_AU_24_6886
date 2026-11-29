import React, { useContext, useEffect, useState } from "react";
import { FileText, Pill, Search, UserPlus, Users } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";
import {
  validateName,
  validatePhone,
  normalizePhone,
} from "../../utils/validators.js";

const PatientsWorkspace = () => {
  const { userData, refreshHospitalData, syncVersion } = useContext(AppContext);
  const canRegister =
    userData?.role === "Receptionist" || userData?.role === "Admin";
  const isDoctor = userData?.role === "Doctor";

  const [patients, setPatients] = useState([]);
  const [historyModal, setHistoryModal] = useState(null);
  const [search, setSearch] = useState("");
  const [bloodGroup, setBloodGroup] = useState("All");

  // Front-desk patient registration form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("Male");
  const [dob, setDob] = useState("");
  const [bg, setBg] = useState("O+");
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const loadPatients = async () => {
    try {
      const { data } = await api.get("/api/patients", {
        params: {
          ...(search ? { search } : {}),
          ...(bloodGroup !== "All" ? { bloodGroup } : {}),
        },
      });
      if (data.success) setPatients(data.patients);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load patients");
    }
  };

  useEffect(() => {
    if (userData) loadPatients();
  }, [userData, search, bloodGroup, syncVersion]);

  const handleRegisterPatient = async (e) => {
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
      const { data } = await api.post("/api/patients", {
        name: name.trim(),
        email,
        phone: normalizePhone(phone),
        gender,
        dob: dob || "Not Selected",
        bloodGroup: bg,
      });
      if (data.success) {
        toast.success(data.message);
        setName("");
        setEmail("");
        setPhone("");
        setDob("");
        setNameError("");
        setPhoneError("");
        loadPatients();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Patient registration failed"
      );
    }
  };

  const openHistory = async (patientId) => {
    try {
      const { data } = await api.get(`/api/patients/${patientId}/history`);
      if (data.success) setHistoryModal(data);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to fetch patient history"
      );
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {canRegister
              ? "Front-Desk Patient Registration & Auto-UHID"
              : "Assigned Patient Directory"}
          </span>
          <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5">
            <Users className="w-5 h-5 text-primary" />
            <span>Patients Directory</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, UHID, phone..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Blood Groups</option>
            {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {canRegister && (
        <form
          onSubmit={handleRegisterPatient}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
        >
          <h2 className="font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" />
            <span>Register Walk-In Patient (Poka-Yoke Duplicate Phone Check)</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-start">
            <div>
              <input
                type="text"
                placeholder="Patient Name *"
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
                onChange={(e) => {
                  setPhone(e.target.value);
                  setPhoneError(validatePhone(e.target.value, { required: true }));
                }}
                required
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
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <select
              value={bg}
              onChange={(e) => setBg(e.target.value)}
              className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
          >
            Register Patient & Generate UHID
          </button>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">UHID</th>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Blood Group</th>
              <th className="py-3 px-4">Gender</th>
              {isDoctor && <th className="py-3 px-4">Clinical History</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {patients.length === 0 ? (
              <tr>
                <td
                  colSpan={isDoctor ? 7 : 6}
                  className="py-8 text-center text-slate-500"
                >
                  No patients found.
                </td>
              </tr>
            ) : (
              patients.map((p) => (
                <tr key={p._id}>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-primary">
                    {p.uhid}
                  </td>
                  <td className="py-3 px-4 font-medium">{p.name}</td>
                  <td className="py-3 px-4">{p.phone || "—"}</td>
                  <td className="py-3 px-4 text-slate-500">{p.email}</td>
                  <td className="py-3 px-4">{p.bloodGroup || "—"}</td>
                  <td className="py-3 px-4">{p.gender}</td>
                  {isDoctor && (
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => openHistory(p._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-primary/10"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        View History
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Longitudinal Clinical History Modal (Doctor) */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h2 className="text-lg font-bold">
                  Clinical History · {historyModal.patient?.name}
                </h2>
                <p className="text-xs font-mono text-slate-500">
                  {historyModal.patient?.uhid} · {historyModal.patient?.gender}{" "}
                  · Blood Group: {historyModal.patient?.bloodGroup || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {(historyModal.consultations || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                No past clinical consultations recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {historyModal.consultations.map((c) => (
                  <div
                    key={c._id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5"
                  >
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>{c.doctorName}</span>
                      <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="font-bold text-sm">{c.diagnosis}</p>
                    {c.clinicalNotes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {c.clinicalNotes}
                      </p>
                    )}
                    {c.medicines?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {c.medicines.map((m, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary"
                          >
                            <Pill className="w-3 h-3" />
                            {m.name} ({m.dosage})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientsWorkspace;
