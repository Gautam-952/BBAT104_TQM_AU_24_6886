import React, { useContext, useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2, Search, UserCheck, XCircle } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const TIME_SLOTS = [
  "10:00 AM",
  "10:30 AM",
  "11:00 AM",
  "11:30 AM",
  "12:00 PM",
  "02:00 PM",
  "02:30 PM",
  "04:00 PM",
  "04:30 PM",
];

const AppointmentsWorkspace = () => {
  const { userData, doctors, currencySymbol } = useContext(AppContext);
  const role = userData?.role;
  const canBookForPatient = role === "Receptionist" || role === "Admin";

  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Booking form for Receptionist / Admin
  const [patientId, setPatientId] = useState("");
  const [docId, setDocId] = useState("");
  const [dateInput, setDateInput] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [slotTime, setSlotTime] = useState("10:00 AM");

  const loadData = async () => {
    try {
      const { data } = await api.get("/api/appointments", {
        params: {
          ...(statusFilter !== "All" ? { status: statusFilter } : {}),
          ...(search ? { search } : {}),
        },
      });
      if (data.success) setAppointments(data.appointments);

      if (canBookForPatient) {
        const patRes = await api.get("/api/patients");
        if (patRes.data.success) setPatients(patRes.data.patients);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load appointments");
    }
  };

  useEffect(() => {
    if (userData) loadData();
  }, [userData, search, statusFilter]);

  const toSlotDate = (isoDate) => {
    const [y, m, d] = isoDate.split("-");
    return `${parseInt(d, 10)}_${parseInt(m, 10)}_${y}`;
  };

  const handleStaffBook = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/api/appointments", {
        patientId,
        docId,
        slotDate: toSlotDate(dateInput),
        slotTime,
      });
      if (data.success) {
        toast.success(data.message);
        loadData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Booking failed");
    }
  };

  const handleAction = async (id, action) => {
    try {
      const { data } = await api.put(`/api/appointments/${id}/${action}`);
      if (data.success) {
        toast.success(data.message);
        loadData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Action failed");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {role} Appointments & Q03.4 Search Filters
          </span>
          <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5">
            <CalendarCheck className="w-5 h-5 text-primary" />
            <span>
              {role === "Doctor"
                ? "My Assigned Appointments"
                : "Master Appointments & Check-In"}
            </span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, UHID, doctor..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Checked-In">Checked-In</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Staff Booking Form with Poka-Yoke Double-Booking Guard */}
      {canBookForPatient && (
        <form
          onSubmit={handleStaffBook}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="text-xs font-medium">Patient</label>
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="">Select Patient...</option>
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.uhid})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">Doctor</label>
            <select
              value={docId}
              onChange={(e) => setDocId(e.target.value)}
              required
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="">Select Doctor...</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.speciality})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">Date</label>
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              required
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Time Slot</label>
            <select
              value={slotTime}
              onChange={(e) => setSlotTime(e.target.value)}
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {TIME_SLOTS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="py-2 px-4 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
          >
            Book Slot (Poka-Yoke)
          </button>
        </form>
      )}

      {/* Appointments Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Patient</th>
              <th className="py-3 px-4">Doctor</th>
              <th className="py-3 px-4">Date & Slot</th>
              <th className="py-3 px-4">Fee</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No appointments found.
                </td>
              </tr>
            ) : (
              appointments.map((a) => (
                <tr key={a._id}>
                  <td className="py-3 px-4">
                    <p className="font-medium">{a.userData?.name}</p>
                    {a.patientUhid && (
                      <p className="text-xs font-mono text-slate-400">
                        {a.patientUhid}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{a.docData?.name}</p>
                    <p className="text-xs text-slate-400">
                      {a.docData?.speciality}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    {a.slotDate?.replace(/_/g, "/")} · {a.slotTime}
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    {currencySymbol}
                    {a.amount}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        a.cancelled
                          ? "bg-rose-100 text-rose-700"
                          : a.isCompleted
                          ? "bg-emerald-100 text-emerald-700"
                          : a.checkedIn
                          ? "bg-amber-100 text-amber-700"
                          : "bg-sky-100 text-sky-700"
                      }`}
                    >
                      {a.cancelled
                        ? "Cancelled"
                        : a.isCompleted
                        ? "Completed"
                        : a.checkedIn
                        ? "Checked-In"
                        : "Scheduled"}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(role === "Receptionist" || role === "Admin") &&
                        !a.checkedIn &&
                        !a.cancelled &&
                        !a.isCompleted && (
                          <button
                            type="button"
                            onClick={() => handleAction(a._id, "check-in")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 text-white text-xs font-medium hover:opacity-90"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Check-In
                          </button>
                        )}
                      {role === "Doctor" && !a.cancelled && !a.isCompleted && (
                        <button
                          type="button"
                          onClick={() => handleAction(a._id, "complete")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:opacity-90"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                      )}
                      {!a.cancelled && !a.isCompleted && (
                        <button
                          type="button"
                          onClick={() => handleAction(a._id, "cancel")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-medium hover:opacity-90"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AppointmentsWorkspace;
