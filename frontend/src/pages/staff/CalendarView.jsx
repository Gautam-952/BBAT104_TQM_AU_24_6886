import React, { useContext, useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Search } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const toSlotKey = (dateObj) =>
  `${dateObj.getDate()}_${dateObj.getMonth() + 1}_${dateObj.getFullYear()}`;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const CalendarView = () => {
  const { userData, doctors } = useContext(AppContext);
  const [viewMode, setViewMode] = useState("Week"); // Day | Week | Month
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [appointments, setAppointments] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const { data } = await api.get("/api/appointments");
        if (data.success) setAppointments(data.appointments);
      } catch (err) {
        toast.error(err.response?.data?.message || "Failed to load calendar");
      }
    };
    if (userData) fetchAppointments();
  }, [userData]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (selectedDoctor !== "All" && a.docId !== selectedDoctor) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          (a.userData?.name || "").toLowerCase().includes(q) ||
          (a.docData?.name || "").toLowerCase().includes(q) ||
          (a.patientUhid || "").toLowerCase().includes(q) ||
          (a.slotTime || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [appointments, selectedDoctor, searchQuery]);

  const bySlotDate = useMemo(() => {
    const map = {};
    for (const appt of filteredAppointments) {
      if (!map[appt.slotDate]) map[appt.slotDate] = [];
      map[appt.slotDate].push(appt);
    }
    return map;
  }, [filteredAppointments]);

  const stepDate = (dir) => {
    const next = new Date(anchorDate);
    if (viewMode === "Day") next.setDate(next.getDate() + dir);
    else if (viewMode === "Week") next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setAnchorDate(next);
  };

  const weekDates = useMemo(() => {
    const start = new Date(anchorDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const monthDates = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [anchorDate]);

  const renderBadge = (appt) => {
    const statusStyle = appt.cancelled
      ? "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800"
      : appt.isCompleted
      ? "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
      : appt.checkedIn
      ? "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
      : "bg-primary/10 text-primary border-primary/30";

    return (
      <div
        key={appt._id}
        className={`p-2 rounded-lg border text-xs ${statusStyle}`}
      >
        <p className="font-semibold truncate">
          {appt.slotTime} · {appt.userData?.name}
        </p>
        <p className="opacity-80 truncate">{appt.docData?.name}</p>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Q03.5 Calendar & Slot Conflict View
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
            <CalendarIcon className="w-5 h-5 text-primary" />
            <span>Appointment Calendar ({userData?.role})</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search Filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter calendar..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>

          {userData?.role !== "Doctor" && (
            <select
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 outline-primary"
            >
              <option value="All">All Doctors</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          {/* View Switcher */}
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            {["Day", "Week", "Month"].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === mode
                    ? "bg-primary text-white"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Date Navigation */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepDate(-1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-primary"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:border-primary"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => stepDate(1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-primary"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Day View */}
      {viewMode === "Day" && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
          <h2 className="font-semibold text-lg mb-4">
            {anchorDate.toDateString()}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(bySlotDate[toSlotKey(anchorDate)] || []).length === 0 ? (
              <p className="text-sm text-slate-500 col-span-full py-6 text-center">
                No appointments scheduled for this day.
              </p>
            ) : (
              (bySlotDate[toSlotKey(anchorDate)] || []).map(renderBadge)
            )}
          </div>
        </div>
      )}

      {/* Week View */}
      {viewMode === "Week" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDates.map((d) => {
            const key = toSlotKey(d);
            const items = bySlotDate[key] || [];
            const isToday = toSlotKey(new Date()) === key;
            return (
              <div
                key={key}
                className={`p-3 rounded-xl border min-h-[180px] flex flex-col gap-2 bg-white dark:bg-slate-900 ${
                  isToday
                    ? "border-primary ring-1 ring-primary/40"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs font-semibold text-slate-500">
                    {DAYS[d.getDay()]}
                  </span>
                  <span
                    className={`text-sm font-bold ${
                      isToday ? "text-primary" : "text-slate-800 dark:text-white"
                    }`}
                  >
                    {d.getDate()}/{d.getMonth() + 1}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {items.length === 0 ? (
                    <span className="text-[11px] text-slate-400">Open</span>
                  ) : (
                    items.map(renderBadge)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Month View */}
      {viewMode === "Month" && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
          <h2 className="font-semibold text-base mb-3">
            {anchorDate.toLocaleString("default", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 mb-2">
            {DAYS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {monthDates.map((d, idx) => {
              if (!d) return <div key={`empty-${idx}`} className="min-h-[84px]" />;
              const key = toSlotKey(d);
              const items = bySlotDate[key] || [];
              const isToday = toSlotKey(new Date()) === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setAnchorDate(d);
                    setViewMode("Day");
                  }}
                  className={`min-h-[84px] p-2 rounded-lg border text-left flex flex-col justify-between transition hover:border-primary ${
                    isToday
                      ? "border-primary bg-primary/5"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span className="text-xs font-bold">{d.getDate()}</span>
                  {items.length > 0 && (
                    <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-primary/15 text-primary w-fit">
                      {items.length} appt{items.length > 1 ? "s" : ""}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarView;
