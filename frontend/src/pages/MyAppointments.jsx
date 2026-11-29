import React, { useContext, useEffect, useState } from "react";
import { FileText, Pill, Receipt, Search } from "lucide-react";
import { AppContext } from "../context/AppContext.jsx";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import api from "../api/axiosClient.js";

const TIMELINE_STEPS = ["Scheduled", "Checked-In", "Completed", "Billed"];

const VisitTimeline = ({ status, isPaid }) => {
  if (status === "Cancelled") {
    return (
      <div className="mt-2 inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
        Cancelled
      </div>
    );
  }
  const activeIdx = Math.max(0, TIMELINE_STEPS.indexOf(status || "Scheduled"));
  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-2">
      {TIMELINE_STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        const label = step === "Billed" && isPaid ? "Billed · Paid" : step;
        return (
          <React.Fragment key={step}>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                done
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-400"
              }`}
            >
              {label}
            </span>
            {idx < TIMELINE_STEPS.length - 1 && (
              <span className="text-slate-300 dark:text-slate-600 text-xs">
                →
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const MyAppointments = () => {
  const {
    token,
    userData,
    getDoctorsData,
    refreshHospitalData,
    syncVersion,
    currencySymbol,
  } = useContext(AppContext);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [activeRx, setActiveRx] = useState(null);
  const [activeBill, setActiveBill] = useState(null);
  const navigate = useNavigate();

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

  const getUsersAppointments = async () => {
    try {
      const { data } = await api.get("/api/appointments/my", {
        params: {
          ...(statusFilter !== "All" ? { status: statusFilter } : {}),
          ...(search ? { search } : {}),
        },
      });
      if (data.success) {
        setAppointments(data.appointments);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const cancelAppointment = async (appointmentId) => {
    try {
      const { data } = await api.patch(
        `/api/appointments/${appointmentId}/cancel`
      );
      if (data.success) {
        toast.success(data.message);
        getUsersAppointments();
        refreshHospitalData();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  useEffect(() => {
    if (token && userData) {
      getUsersAppointments();
      getDoctorsData();
    }
  }, [token, userData, search, statusFilter, syncVersion]);

  return (
    <div className="space-y-4 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Patient Visit Timeline {userData?.uhid ? `· ${userData.uhid}` : ""}
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            My Appointments
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, speciality..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Visits</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Completed">Completed & Billed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {appointments.length !== 0 ? (
          appointments.map((item) => {
            const st = item.status || "Scheduled";
            const canCancel = st === "Scheduled";
            const showRecords = st === "Completed" || st === "Billed";

            return (
              <div
                className="flex flex-col sm:flex-row gap-4 sm:gap-6 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                key={item._id}
              >
                <div>
                  <img
                    className="w-28 h-28 object-cover rounded-lg bg-primary/10"
                    src={item.docData?.image}
                    alt={item.docData?.name}
                  />
                </div>
                <div className="flex-1 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {item.docData?.name}
                  </p>
                  <p className="text-primary font-medium">
                    {item.docData?.speciality}
                    {(item.cabinCode || item.docData?.cabinCode) && (
                      <span className="ml-2 font-mono text-xs px-2 py-0.5 rounded bg-primary/10">
                        Doctor Cabin: {item.cabinCode || item.docData?.cabinCode}
                      </span>
                    )}
                  </p>
                  {item.assignedBedCode && (
                    <p className="text-xs font-mono text-amber-600 dark:text-amber-300">
                      Ward Bed: {item.assignedBedCode} ({item.admissionStatus})
                    </p>
                  )}
                  <p className="text-xs text-slate-500">
                    {item.docData?.address?.line1} ·{" "}
                    {item.docData?.address?.line2}
                  </p>
                  <p className="text-sm pt-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Date & Time:
                    </span>{" "}
                    {slotDateFormat(item.slotDate)} | {item.slotTime}
                  </p>
                  <p className="text-xs font-semibold">
                    {st === "Billed" ? "Billed Amount:" : "Estimated Fee:"}{" "}
                    {currencySymbol}
                    {item.bill?.grandTotal ?? item.amount}
                  </p>

                  {/* 4-Step Connected Visit Timeline */}
                  <VisitTimeline status={st} isPaid={item.payment} />
                </div>

                <div className="flex flex-col gap-2 justify-center sm:min-w-48">
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => cancelAppointment(item._id)}
                      className="text-sm text-rose-600 dark:text-rose-300 text-center py-2 px-4 border border-rose-300 dark:border-rose-700 rounded-lg hover:bg-rose-600 hover:text-white transition"
                    >
                      Cancel Appointment
                    </button>
                  )}

                  {st === "Checked-In" && (
                    <span className="py-2 px-3 text-center border border-amber-300 rounded-lg text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300 text-xs font-semibold">
                      Checked-In · Awaiting Doctor
                    </span>
                  )}

                  {showRecords && item.consultation && (
                    <button
                      type="button"
                      onClick={() => setActiveRx(item.consultation)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-primary/10 transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View Prescription
                    </button>
                  )}

                  {showRecords && item.bill && (
                    <button
                      type="button"
                      onClick={() => setActiveBill(item.bill)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90 transition"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      View Itemized Bill ({item.bill.status})
                    </button>
                  )}

                  {st === "Completed" && !item.bill && (
                    <span className="py-1.5 px-3 text-center border border-indigo-200 rounded-lg text-indigo-600 text-xs font-medium">
                      Awaiting Billing Desk
                    </span>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <p className="text-lg text-slate-600 dark:text-slate-300">
              No appointments found.
            </p>
            <button
              type="button"
              className="mt-4 py-2.5 px-6 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
              onClick={() => navigate("/doctors")}
            >
              Book Appointment
            </button>
          </div>
        )}
      </div>

      {/* Inline Read-Only Prescription Modal */}
      {activeRx && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h2 className="text-lg font-bold">Prescription & Clinical Notes</h2>
                <p className="text-xs text-slate-500">
                  {activeRx.doctorName} ·{" "}
                  {new Date(activeRx.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRx(null)}
                className="text-sm text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-semibold">Diagnosis:</span>{" "}
                {activeRx.diagnosis}
              </p>
              {activeRx.symptoms && (
                <p>
                  <span className="font-semibold">Symptoms:</span>{" "}
                  {activeRx.symptoms}
                </p>
              )}
              {activeRx.clinicalNotes && (
                <p>
                  <span className="font-semibold">Clinical Notes:</span>{" "}
                  {activeRx.clinicalNotes}
                </p>
              )}
              <div className="pt-2 space-y-1.5">
                <p className="text-xs font-semibold uppercase text-slate-400">
                  Prescribed Medicines
                </p>
                {(activeRx.medicines || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No medicines added.</p>
                ) : (
                  activeRx.medicines.map((m, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2 rounded-lg bg-primary/5 text-xs"
                    >
                      <span className="flex items-center gap-1.5 font-medium text-primary">
                        <Pill className="w-3.5 h-3.5" />
                        {m.name} ({m.dosage}, {m.durationDays}d)
                      </span>
                      <span>
                        Qty {m.quantity} × {currencySymbol}
                        {m.unitPrice}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inline Read-Only Itemized Bill Modal */}
      {activeBill && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h2 className="text-lg font-bold">
                  ArogyaCare HMS · Itemized Receipt · {activeBill.billNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeBill.doctorName} · Status:{" "}
                  <strong>{activeBill.status}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBill(null)}
                className="text-sm text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1">
                <span>Doctor Consultation Fee</span>
                <span className="font-semibold">
                  {currencySymbol}
                  {activeBill.consultationFee}
                </span>
              </div>
              {(activeBill.medicines || []).map((m, i) => (
                <div
                  key={i}
                  className="flex justify-between text-xs text-slate-600 dark:text-slate-300"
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
              ))}
              {activeBill.bedCharges > 0 && (
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Ward Bed ({activeBill.bedCode} · {activeBill.bedDays}d ×{" "}
                    {currencySymbol}
                    {activeBill.bedDailyRate})
                  </span>
                  <span>
                    {currencySymbol}
                    {activeBill.bedCharges}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 border-t border-slate-200 dark:border-slate-700">
                <span>Subtotal</span>
                <span>
                  {currencySymbol}
                  {activeBill.subtotal}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span>
                  GST ({Math.round((activeBill.gstRate ?? 0.05) * 100)}%)
                </span>
                <span>
                  {currencySymbol}
                  {activeBill.gstAmount}
                </span>
              </div>
              <div className="flex justify-between py-2 border-t border-slate-300 dark:border-slate-600 text-base font-bold text-primary">
                <span>Grand Total</span>
                <span>
                  {currencySymbol}
                  {activeBill.grandTotal ?? activeBill.totalAmount}
                </span>
              </div>
              <p className="text-xs text-slate-500 pt-1">
                {activeBill.status === "Paid"
                  ? `Paid via ${activeBill.paymentMode || "Desk"} on ${new Date(
                      activeBill.paidAt
                    ).toLocaleDateString()}`
                  : "Payment Pending — Please settle at Reception Desk."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyAppointments;
