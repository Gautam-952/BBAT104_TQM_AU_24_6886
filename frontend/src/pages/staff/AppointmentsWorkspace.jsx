import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  Receipt,
  Search,
  Stethoscope,
  UserCheck,
  XCircle,
} from "lucide-react";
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

const STATUS_BADGE = {
  Scheduled: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  "Checked-In":
    "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  Completed:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  Billed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  Cancelled: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
};

const AppointmentsWorkspace = () => {
  const {
    userData,
    doctors,
    getDoctorsData,
    refreshHospitalData,
    syncVersion,
    currencySymbol,
  } = useContext(AppContext);
  const navigate = useNavigate();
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

  // Auto-calculated Invoice Preview Modal
  const [previewData, setPreviewData] = useState(null);
  const [gstPercent, setGstPercent] = useState(5);
  const [generating, setGenerating] = useState(false);

  // Reschedule Modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [reschedDate, setReschedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [reschedTime, setReschedTime] = useState("10:00 AM");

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
        getDoctorsData();
        const patRes = await api.get("/api/patients");
        if (patRes.data.success) setPatients(patRes.data.patients);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load appointments");
    }
  };

  useEffect(() => {
    if (userData) loadData();
  }, [userData, search, statusFilter, syncVersion]);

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
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Booking failed");
    }
  };

  const handleCheckIn = async (id) => {
    try {
      const { data } = await api.patch(`/api/appointments/${id}/checkin`);
      if (data.success) {
        toast.success(data.message);
        loadData();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Check-In failed");
    }
  };

  const handleCancel = async (id) => {
    try {
      const { data } = await api.patch(`/api/appointments/${id}/cancel`);
      if (data.success) {
        toast.success(data.message);
        loadData();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Cancel failed");
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      const { data } = await api.patch(
        `/api/appointments/${rescheduleTarget._id}/reschedule`,
        {
          slotDate: toSlotDate(reschedDate),
          slotTime: reschedTime,
        }
      );
      if (data.success) {
        toast.success(data.message);
        setRescheduleTarget(null);
        loadData();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Reschedule failed");
    }
  };

  const openBillPreview = async (apptId, customGstPct = gstPercent) => {
    try {
      const { data } = await api.get(`/api/billing/preview/${apptId}`, {
        params: { gstRate: Number(customGstPct) / 100 },
      });
      if (data.success) {
        setPreviewData(data.preview);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Unable to preview itemized bill"
      );
    }
  };

  const confirmGenerateBill = async () => {
    if (!previewData) return;
    setGenerating(true);
    try {
      const { data } = await api.post(
        `/api/billing/generate/${previewData.appointmentId}`,
        { gstRate: Number(gstPercent) / 100 }
      );
      if (data.success) {
        toast.success(data.message);
        setPreviewData(null);
        loadData();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Bill generation failed");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {role} OPD Workflow · Scheduled → Checked-In → Completed → Billed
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
            <option value="Billed">Billed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Staff Booking Form */}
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
                  {d.name} ({currencySymbol}
                  {d.fees ?? d.fee})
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
              <th className="py-3 px-4">Amount</th>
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
              appointments.map((a) => {
                const st = a.status || "Scheduled";
                return (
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
                        {(a.cabinCode || a.docData?.cabinCode) && (
                          <span className="ml-1 font-mono text-primary">
                            · {a.cabinCode || a.docData?.cabinCode}
                          </span>
                        )}
                      </p>
                      {a.assignedBedCode && (
                        <p className="text-[11px] font-mono text-amber-600 dark:text-amber-300">
                          Bed: {a.assignedBedCode} ({a.admissionStatus})
                        </p>
                      )}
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
                          STATUS_BADGE[st] || STATUS_BADGE.Scheduled
                        }`}
                      >
                        {st}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {canBookForPatient && st === "Scheduled" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCheckIn(a._id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 text-white text-xs font-medium hover:opacity-90"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Check-In Patient
                            </button>
                            <button
                              type="button"
                              onClick={() => setRescheduleTarget(a)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-primary"
                            >
                              Reschedule
                            </button>
                          </>
                        )}
                        {canBookForPatient && st === "Completed" && (
                          <button
                            type="button"
                            onClick={() => openBillPreview(a._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white text-xs font-medium hover:opacity-90"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Generate Itemized Bill
                          </button>
                        )}
                        {role === "Doctor" && st === "Checked-In" && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/doctor/consultations?appointmentId=${a._id}`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white text-xs font-medium hover:opacity-90"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            Consult & Prescribe
                          </button>
                        )}
                        {["Scheduled", "Checked-In"].includes(st) && (
                          <button
                            type="button"
                            onClick={() => handleCancel(a._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-medium hover:opacity-90"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Auto-Calculated Itemized Invoice Preview Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h2 className="text-lg font-bold">
                  ArogyaCare HMS · Auto-Calculated Itemized Invoice
                </h2>
                <p className="text-xs text-slate-500">
                  {previewData.patientName} ({previewData.patientUhid}) ·{" "}
                  {previewData.doctorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="text-sm text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>Doctor Consultation Fee (Locked to Doctor Profile)</span>
                <span className="font-semibold">
                  {currencySymbol}
                  {previewData.consultationFee}
                </span>
              </div>

              <div>
                <p className="font-medium text-xs uppercase text-slate-500 mb-1">
                  Prescribed Medicines
                </p>
                {previewData.medicines?.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No medicines prescribed
                  </p>
                ) : (
                  previewData.medicines.map((m, i) => (
                    <div
                      key={i}
                      className="flex justify-between text-xs py-1 text-slate-600 dark:text-slate-300"
                    >
                      <span>
                        {m.name} ({m.quantity} × {currencySymbol}
                        {m.unitPrice})
                      </span>
                      <span>
                        {currencySymbol}
                        {m.lineTotal}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {previewData.bedCharges > 0 && (
                <div className="flex justify-between py-1 border-t border-slate-100 dark:border-slate-800">
                  <span>
                    Ward Bed ({previewData.bedCode} · {previewData.bedWardType} ·{" "}
                    {previewData.bedDays}d × {currencySymbol}
                    {previewData.bedDailyRate})
                  </span>
                  <span className="font-semibold">
                    {currencySymbol}
                    {previewData.bedCharges}
                  </span>
                </div>
              )}

              <div className="flex justify-between py-1 border-t border-slate-200 dark:border-slate-700">
                <span>Subtotal (Doctor Fee + Medicines + Bed)</span>
                <span className="font-semibold">
                  {currencySymbol}
                  {previewData.subtotal}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <label className="text-xs flex items-center gap-2">
                  <span>GST %</span>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={gstPercent}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGstPercent(val);
                      openBillPreview(previewData.appointmentId, val);
                    }}
                    className="w-16 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </label>
                <span className="font-semibold">
                  {currencySymbol}
                  {previewData.gstAmount}
                </span>
              </div>

              <div className="flex justify-between py-2 border-t border-slate-300 dark:border-slate-600 text-base font-bold text-primary">
                <span>Grand Total</span>
                <span>
                  {currencySymbol}
                  {previewData.grandTotal}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={confirmGenerateBill}
                className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
              >
                {generating ? "Generating..." : "Dispatch Bill to Patient"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl"
          >
            <h2 className="text-lg font-bold">
              Reschedule · {rescheduleTarget.userData?.name}
            </h2>
            <div>
              <label className="text-xs font-medium">New Date</label>
              <input
                type="date"
                value={reschedDate}
                onChange={(e) => setReschedDate(e.target.value)}
                required
                className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="text-xs font-medium">New Slot</label>
              <select
                value={reschedTime}
                onChange={(e) => setReschedTime(e.target.value)}
                className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium"
              >
                Save Slot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AppointmentsWorkspace;
