import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CalendarDays,
  Stethoscope,
  IndianRupee,
  FileText,
  Activity,
  Clock,
  CheckCircle2,
  Building2,
  BedDouble,
} from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { getRoleRoute } from "../../utils/roleRoutes.js";
import SqcTqmHub from "../../components/SqcTqmHub.jsx";
import { toast } from "react-toastify";

const KpiCard = ({ title, value, icon: Icon, subtitle, onClick }) => (
  <div
    onClick={onClick}
    className={`p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between gap-4 transition ${
      onClick ? "cursor-pointer hover:border-primary hover:shadow-md" : ""
    }`}
  >
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {title}
      </p>
      <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
        {value}
      </p>
      {subtitle && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {subtitle}
        </p>
      )}
    </div>
    <div className="p-3 rounded-xl bg-primary/10 text-primary shrink-0">
      <Icon className="w-6 h-6" />
    </div>
  </div>
);

const DashboardWorkspace = () => {
  const { userData, currencySymbol, syncVersion } = useContext(AppContext);
  const [dash, setDash] = useState(null);
  const [processKpis, setProcessKpis] = useState(null);
  const [adminTab, setAdminTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [searchFilter, setSearchFilter] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      setLoading((prev) => (dash ? false : prev));
      try {
        const endpoint =
          userData?.role === "Admin"
            ? "/api/dashboard/admin"
            : userData?.role === "Doctor"
            ? "/api/dashboard/doctor"
            : "/api/dashboard";
        const calls = [api.get(endpoint)];
        if (userData?.role === "Admin") {
          calls.push(api.get("/api/dashboard/kpis"));
        }
        const [dashRes, kpiRes] = await Promise.all(calls);
        if (dashRes.data?.success) setDash(dashRes.data);
        if (kpiRes?.data?.success) setProcessKpis(kpiRes.data.kpis);
      } catch (err) {
        toast.error(err.response?.data?.message || "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };
    if (userData) load();
  }, [userData, syncVersion]);

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-500 dark:text-slate-400">
        Loading role workspace KPIs...
      </div>
    );
  }

  if (!dash) return null;

  const { role, kpis = {}, latestAppointments = [] } = dash;
  const filteredLatest = latestAppointments.filter((a) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      (a.userData?.name || "").toLowerCase().includes(q) ||
      (a.docData?.name || "").toLowerCase().includes(q) ||
      (a.patientUhid || "").toLowerCase().includes(q) ||
      (a.status || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {role} Workspace · Q03 Dashboard Overview
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Welcome, {userData?.name}
          </h1>
          {role === "Doctor" && kpis.assignedCabin && (
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border border-primary/30 bg-primary/10 text-primary">
              <span>
                Doctor Cabin {kpis.assignedCabin.unitCode}:{" "}
                {kpis.assignedCabin.status === "Occupied"
                  ? `Occupied by ${kpis.assignedCabin.occupantName || "Patient"} (${
                      kpis.assignedCabin.occupantUhid || "In Cabin"
                    })`
                  : kpis.assignedCabin.status}
              </span>
            </div>
          )}
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {role === "Admin" &&
              "Hospital-wide KPIs, user & role governance, master appointments, and billing overview."}
            {role === "Doctor" &&
              "Your assigned OPD schedule, checked-in patient queue, and clinical consultations."}
            {role === "Receptionist" &&
              "Front-desk patient registration (Auto-UHID), appointment check-in, and billing."}
            {role === "Patient" &&
              `Your personal health portal (${userData?.uhid || "UHID Pending"}) — appointments, prescriptions & bills.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate(getRoleRoute(role, "calendar"))}
            className="px-4 py-2 rounded-lg border border-primary text-primary text-sm font-medium hover:bg-primary/10 transition"
          >
            Open Calendar View
          </button>
          {role === "Patient" && (
            <button
              type="button"
              onClick={() => navigate("/doctors")}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition"
            >
              Book Appointment
            </button>
          )}
          {role === "Doctor" && (
            <button
              type="button"
              onClick={() => navigate("/doctor/consultations")}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition"
            >
              Write Consultation / Rx
            </button>
          )}
          {role === "Receptionist" && (
            <button
              type="button"
              onClick={() => navigate("/reception/patients")}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition"
            >
              Register Patient (UHID)
            </button>
          )}
          {role === "Admin" && (
            <button
              type="button"
              onClick={() => navigate("/admin/users")}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition"
            >
              Manage Users & Roles
            </button>
          )}
        </div>
      </div>

      {/* Admin Workspace View Tabs (Overview vs SQC & TQM Audit) */}
      {role === "Admin" && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
          <button
            type="button"
            onClick={() => setAdminTab("overview")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              adminTab === "overview"
                ? "bg-primary text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary"
            }`}
          >
            Overview &amp; Live KPIs
          </button>
          <button
            type="button"
            onClick={() => setAdminTab("sqc")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              adminTab === "sqc"
                ? "bg-primary text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary"
            }`}
          >
            SQC &amp; TQM Audit
          </button>
        </div>
      )}

      {role === "Admin" && adminTab === "sqc" && (
        <SqcTqmHub processKpis={processKpis} />
      )}

      {/* Role-Specific Q03.3 KPI Cards */}
      {role === "Admin" && adminTab === "overview" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Active Doctors"
              value={kpis.doctors ?? 0}
              icon={Stethoscope}
              onClick={() => navigate("/admin/doctors")}
            />
            <KpiCard
              title="Registered Patients"
              value={kpis.patients ?? 0}
              icon={Users}
              subtitle={`${kpis.users ?? 0} total HMS accounts`}
              onClick={() => navigate("/admin/users")}
            />
            <KpiCard
              title="Master Appointments"
              value={kpis.appointments ?? 0}
              icon={CalendarDays}
              subtitle={`${kpis.todayAppointments ?? 0} scheduled today`}
              onClick={() => navigate("/admin/appointments")}
            />
            <KpiCard
              title="Revenue Collected"
              value={`${currencySymbol}${kpis.paidRevenue ?? 0}`}
              icon={IndianRupee}
              subtitle={`${currencySymbol}${kpis.pendingRevenue ?? 0} pending`}
              onClick={() => navigate("/admin/billing")}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              onClick={() => navigate("/admin/facilities")}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm cursor-pointer hover:border-primary transition"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Doctor Cabins
                </p>
                {kpis.doctorCabins?.total > 0 &&
                  kpis.doctorCabins?.occupied >= kpis.doctorCabins?.total && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">
                      FULL
                    </span>
                  )}
              </div>
              <p className="text-2xl font-bold mt-1">
                {kpis.doctorCabins?.occupied ?? 0} /{" "}
                {kpis.doctorCabins?.total ?? 0} Occupied
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Live OPD Cabin Occupancy
              </p>
            </div>

            <div
              onClick={() => navigate("/admin/facilities")}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm cursor-pointer hover:border-primary transition"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Ward Beds
                </p>
                {kpis.wardBeds?.total > 0 &&
                  kpis.wardBeds?.occupied >= kpis.wardBeds?.total && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">
                      FULL
                    </span>
                  )}
              </div>
              <p className="text-2xl font-bold mt-1">
                {kpis.wardBeds?.occupied ?? 0} / {kpis.wardBeds?.total ?? 0}{" "}
                Occupied
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {(kpis.wardBreakdown || []).map((w) => (
                  <span
                    key={w.wardType}
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                      w.total > 0 && w.occupied >= w.total
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {w.wardType}: {w.occupied}/{w.total}
                    {w.total > 0 && w.occupied >= w.total ? " FULL" : ""}
                  </span>
                ))}
              </div>
            </div>

            <div
              onClick={() => navigate("/admin/facilities")}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm cursor-pointer hover:border-primary transition"
            >
              <p className="text-xs font-medium uppercase text-slate-500">
                Admin Cabins
              </p>
              <p className="text-2xl font-bold mt-1">
                {kpis.adminCabins?.occupied ?? 0} /{" "}
                {kpis.adminCabins?.total ?? 0} Active
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Administration Units
              </p>
            </div>
          </div>

          {/* Live Timestamp-Driven Operational Process KPIs */}
          {processKpis && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                    TQM Process Control · Timestamp Metrics
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-primary" />
                    <span>Live Operational Process KPIs</span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/admin/audit-logs")}
                  className="px-3 py-1.5 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-primary/10 transition w-fit"
                >
                  Inspect Audit Trail →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      Avg OPD Waiting Time
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        processKpis.opdWaitingStatus === "On Target"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {processKpis.opdWaitingStatus}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                    {processKpis.avgOpdWaitingTimeMinutes} mins
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Target: ≤ {processKpis.opdWaitingTargetMinutes} mins ·{" "}
                    {processKpis.opdWaitingSamples} completed visits
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      Billing Turnaround (TAT)
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        processKpis.billingTatStatus === "On Target"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {processKpis.billingTatStatus}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                    {processKpis.avgBillingTatMinutes} mins
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Target: ≤ {processKpis.billingTatTargetMinutes} mins ·{" "}
                    {processKpis.billingTatSamples} paid bills
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      Cabin &amp; Bed Utilization
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      {processKpis.overallFacilityUtilizationPct}% Overall
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                    Cabins {processKpis.doctorCabinUtilizationPct}% · Beds{" "}
                    {processKpis.wardBedUtilizationPct}%
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Cabins: {processKpis.doctorCabinsOccupied}/
                    {processKpis.doctorCabinsTotal} · Ward Beds:{" "}
                    {processKpis.wardBedsOccupied}/{processKpis.wardBedsTotal}
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {role === "Doctor" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="My Appointments"
            value={kpis.appointments ?? 0}
            icon={CalendarDays}
            subtitle={`${kpis.todayAppointments ?? 0} today`}
            onClick={() => navigate("/doctor/appointments")}
          />
          <KpiCard
            title="Checked-In Queue"
            value={kpis.checkedInQueue ?? 0}
            icon={Clock}
            subtitle="Waiting for consultation"
            onClick={() => navigate("/doctor/appointments")}
          />
          <KpiCard
            title="Unique Patients"
            value={kpis.patients ?? 0}
            icon={Users}
            onClick={() => navigate("/doctor/patients")}
          />
          <KpiCard
            title="Consultations Logged"
            value={kpis.consultations ?? 0}
            icon={FileText}
            onClick={() => navigate("/doctor/consultations")}
          />
        </div>
      )}

      {role === "Receptionist" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Registered Patients"
            value={kpis.patients ?? 0}
            icon={Users}
            onClick={() => navigate("/reception/patients")}
          />
          <KpiCard
            title="Today's Appointments"
            value={kpis.todayAppointments ?? 0}
            icon={CalendarDays}
            subtitle={`${kpis.checkedInCount ?? 0} checked in`}
            onClick={() => navigate("/reception/appointments")}
          />
          <KpiCard
            title="Cabins & Ward Beds"
            value={`${kpis.wardBedsOccupied ?? 0}/${kpis.wardBedsTotal ?? 0} Beds`}
            icon={BedDouble}
            subtitle={`${kpis.cabinsOccupied ?? 0}/${kpis.cabinsTotal ?? 0} cabins · ${kpis.pendingBedAllocations ?? 0} pending bed`}
            onClick={() => navigate("/reception/facilities")}
          />
          <KpiCard
            title="Pending Bills"
            value={kpis.pendingBillsCount ?? 0}
            icon={IndianRupee}
            subtitle={`${currencySymbol}${kpis.pendingBillsTotal ?? 0} outstanding`}
            onClick={() => navigate("/reception/billing")}
          />
        </div>
      )}

      {role === "Patient" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Total Visits"
              value={kpis.totalAppointments ?? 0}
              icon={Activity}
              onClick={() => navigate("/my-appointments")}
            />
            <KpiCard
              title="Upcoming Visits"
              value={kpis.upcomingAppointments ?? 0}
              icon={CalendarDays}
              onClick={() => navigate("/my-appointments")}
            />
            <KpiCard
              title="My Prescriptions"
              value={kpis.prescriptions ?? 0}
              icon={FileText}
              onClick={() => navigate("/patient/consultations")}
            />
            <KpiCard
              title="Pending Bills"
              value={kpis.pendingBillsCount ?? 0}
              icon={IndianRupee}
              subtitle={`${currencySymbol}${kpis.pendingBillsTotal ?? 0} total due`}
              onClick={() => navigate("/patient/billing")}
            />
          </div>

          {/* Next Upcoming Appointment Card + UHID Badge */}
          {(() => {
            const nextAppt = latestAppointments.find(
              (a) => !a.cancelled && !a.isCompleted
            );
            return (
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      Upcoming Appointment
                    </span>
                    {userData?.uhid && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {userData.uhid}
                      </span>
                    )}
                  </div>
                  {nextAppt ? (
                    <div className="mt-1.5">
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {nextAppt.docData?.name} · {nextAppt.docData?.speciality}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {nextAppt.slotDate?.replace(/_/g, "/")} at{" "}
                        {nextAppt.slotTime} ({nextAppt.status || "Scheduled"})
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      No upcoming appointments scheduled. Book a consultation slot below.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigate(nextAppt ? "/my-appointments" : "/doctors")
                  }
                  className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 shrink-0"
                >
                  {nextAppt ? "View My Appointments" : "Book Appointment"}
                </button>
              </div>
            );
          })()}
        </>
      )}

      {/* Recent Appointments Feed with Quick Search Filter */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-slate-900 dark:text-white">
              Recent Activity & Appointments
            </h2>
          </div>
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter by patient, UHID, doctor, status..."
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary w-full sm:w-72"
          />
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredLatest.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching appointments found.
            </p>
          ) : (
            filteredLatest.map((item) => (
              <div
                key={item._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
              >
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {item.userData?.name || "Patient"}{" "}
                    {item.patientUhid && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 ml-1">
                        {item.patientUhid}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Doctor: {item.docData?.name} ({item.docData?.speciality}) ·{" "}
                    {item.slotDate?.replace(/_/g, "/")} at {item.slotTime}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                      item.cancelled
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                        : item.isCompleted
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : item.checkedIn
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                        : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                    }`}
                  >
                    {item.cancelled
                      ? "Cancelled"
                      : item.isCompleted
                      ? "Completed"
                      : item.checkedIn
                      ? "Checked-In"
                      : "Scheduled"}
                  </span>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {currencySymbol}
                    {item.amount}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardWorkspace;
