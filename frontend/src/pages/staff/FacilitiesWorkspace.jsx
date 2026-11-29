import React, { useContext, useEffect, useState } from "react";
import {
  BedDouble,
  Building2,
  DoorOpen,
  PlusCircle,
  Wrench,
  UserPlus,
  LogOut as ReleaseIcon,
} from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const STATUS_STYLE = {
  Available:
    "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300",
  Occupied:
    "bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-300",
  Maintenance:
    "bg-slate-100 border-slate-300 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400",
};

const FacilitiesWorkspace = () => {
  const { userData, currencySymbol, refreshHospitalData, syncVersion } =
    useContext(AppContext);
  const role = userData?.role;
  const isAdmin = role === "Admin";
  const canAllocate = role === "Receptionist" || role === "Admin";

  const [units, setUnits] = useState([]);
  const [summary, setSummary] = useState({
    doctorCabins: { total: 0, occupied: 0, available: 0 },
    wardBeds: { total: 0, occupied: 0, available: 0 },
    adminCabins: { total: 0, occupied: 0, available: 0 },
  });
  const [pendingAdmissions, setPendingAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Bed Allocation Modal
  const [selectedBed, setSelectedBed] = useState(null);
  const [allocPatientId, setAllocPatientId] = useState("");
  const [allocAppointmentId, setAllocAppointmentId] = useState("");
  const [allocating, setAllocating] = useState(false);

  // Admin Create Unit Form
  const [unitCode, setUnitCode] = useState("");
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState("Ward Bed");
  const [wardType, setWardType] = useState("General Ward");
  const [dailyRate, setDailyRate] = useState("1200");

  const loadFacilities = async () => {
    try {
      const { data } = await api.get("/api/facilities", {
        params: {
          ...(categoryFilter !== "All" ? { category: categoryFilter } : {}),
          ...(statusFilter !== "All" ? { status: statusFilter } : {}),
        },
      });
      if (data.success) {
        setUnits(data.units);
        setSummary(data.summary);
      }

      if (canAllocate) {
        const [apptRes, patRes] = await Promise.all([
          api.get("/api/appointments"),
          api.get("/api/patients"),
        ]);
        if (apptRes.data.success) {
          setPendingAdmissions(
            apptRes.data.appointments.filter(
              (a) => a.admissionStatus === "Pending Bed Allocation"
            )
          );
        }
        if (patRes.data.success) setPatients(patRes.data.patients);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load facilities");
    }
  };

  useEffect(() => {
    if (userData) loadFacilities();
  }, [userData, categoryFilter, statusFilter, syncVersion]);

  const handleAllocateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBed) return;
    setAllocating(true);
    try {
      const { data } = await api.post(
        `/api/facilities/beds/${selectedBed._id}/allocate`,
        {
          patientId: allocPatientId || undefined,
          appointmentId: allocAppointmentId || undefined,
        }
      );
      if (data.success) {
        toast.success(data.message);
        setSelectedBed(null);
        setAllocPatientId("");
        setAllocAppointmentId("");
        loadFacilities();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Bed allocation failed");
    } finally {
      setAllocating(false);
    }
  };

  const handleReleaseBed = async (bedId) => {
    try {
      const { data } = await api.post(`/api/facilities/beds/${bedId}/release`);
      if (data.success) {
        toast.success(data.message);
        loadFacilities();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to release bed");
    }
  };

  const handleToggleMaintenance = async (unit) => {
    const next = unit.status === "Maintenance" ? "Available" : "Maintenance";
    try {
      const { data } = await api.patch(`/api/facilities/${unit._id}/status`, {
        status: next,
      });
      if (data.success) {
        toast.success(data.message);
        loadFacilities();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Status update failed");
    }
  };

  const handleCreateUnit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/api/facilities", {
        unitCode,
        label,
        category,
        wardType,
        dailyRate: Number(dailyRate || 0),
      });
      if (data.success) {
        toast.success(data.message);
        setUnitCode("");
        setLabel("");
        loadFacilities();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add facility unit");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Real-Time Facility & Occupancy Pipeline
          </span>
          <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5">
            <Building2 className="w-5 h-5 text-primary" />
            <span>Doctor Cabins, Inpatient Ward Beds & Admin Cabins</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Categories</option>
            <option value="Doctor Cabin">Doctor Cabins</option>
            <option value="Ward Bed">Ward Beds</option>
            <option value="Admin Cabin">Admin Cabins</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Occupied">Occupied</option>
            <option value="Maintenance">Maintenance</option>
          </select>
        </div>
      </div>

      {/* Live Occupancy Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500">Doctor Cabins</p>
            <p className="text-2xl font-bold mt-1">
              {summary.doctorCabins.occupied} / {summary.doctorCabins.total}{" "}
              <span className="text-xs font-normal text-slate-400">Full</span>
            </p>
          </div>
          <DoorOpen className="w-6 h-6 text-primary" />
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500">Inpatient Ward Beds</p>
            <p className="text-2xl font-bold mt-1">
              {summary.wardBeds.occupied} / {summary.wardBeds.total}{" "}
              <span className="text-xs font-normal text-slate-400">Full</span>
            </p>
          </div>
          <BedDouble className="w-6 h-6 text-primary" />
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500">Admin Cabins</p>
            <p className="text-2xl font-bold mt-1">
              {summary.adminCabins.occupied} / {summary.adminCabins.total}{" "}
              <span className="text-xs font-normal text-slate-400">Active</span>
            </p>
          </div>
          <Building2 className="w-6 h-6 text-primary" />
        </div>
      </div>

      {/* Doctor-Recommended Admissions Pending Bed Allocation */}
      {canAllocate && pendingAdmissions.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 p-5 rounded-2xl border border-amber-300 dark:border-amber-700 space-y-3">
          <h2 className="font-bold text-amber-900 dark:text-amber-200 text-sm uppercase tracking-wider">
            Pending Bed Allocations ({pendingAdmissions.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingAdmissions.map((appt) => (
              <div
                key={appt._id}
                className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-sm">
                    {appt.userData?.name}{" "}
                    <span className="font-mono text-xs text-slate-400">
                      {appt.patientUhid}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Ordered by {appt.docData?.name} · Select an Available Ward Bed below
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const firstFreeBed = units.find(
                      (u) => u.category === "Ward Bed" && u.status === "Available"
                    );
                    if (!firstFreeBed) {
                      toast.error("No Available Ward Beds currently");
                      return;
                    }
                    setSelectedBed(firstFreeBed);
                    setAllocAppointmentId(appt._id);
                    setAllocPatientId(appt.patientId || appt.userId);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90 shrink-0"
                >
                  Allocate Bed
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin Add Unit Form */}
      {isAdmin && (
        <form
          onSubmit={handleCreateUnit}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="text-xs font-medium">Unit Code *</label>
            <input
              type="text"
              placeholder="e.g. GEN-05"
              value={unitCode}
              onChange={(e) => setUnitCode(e.target.value)}
              required
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Label</label>
            <input
              type="text"
              placeholder="e.g. Wing B Bed 5"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="Ward Bed">Ward Bed</option>
              <option value="Doctor Cabin">Doctor Cabin</option>
              <option value="Admin Cabin">Admin Cabin</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">Ward Type</label>
            <select
              value={wardType}
              onChange={(e) => setWardType(e.target.value)}
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="General Ward">General Ward</option>
              <option value="Semi-Private">Semi-Private</option>
              <option value="ICU">ICU</option>
              <option value="OPD">OPD</option>
              <option value="Administration">Administration</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium">
              Daily Rate ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
          >
            <PlusCircle className="w-4 h-4" />
            Add Unit
          </button>
        </form>
      )}

      {/* Facility Units Visual Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {units.map((u) => (
          <div
            key={u._id}
            className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
              STATUS_STYLE[u.status] || STATUS_STYLE.Available
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-base">
                  {u.unitCode}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/70 dark:bg-slate-900/60">
                  {u.status}
                </span>
              </div>
              <p className="text-xs font-semibold mt-1">
                {u.category} · {u.wardType}
              </p>
              {u.label && <p className="text-xs opacity-80">{u.label}</p>}

              {u.assignedDoctorId && (
                <p className="text-xs mt-2 font-medium">
                  Doctor: {u.assignedDoctorId.name}
                </p>
              )}

              {u.occupantPatientId && (
                <div className="mt-2 p-2 rounded-lg bg-white/70 dark:bg-slate-900/60 text-xs">
                  <p className="font-semibold">
                    Patient: {u.occupantPatientId.name}
                  </p>
                  {u.occupantPatientId.uhid && (
                    <p className="font-mono text-[11px] opacity-80">
                      {u.occupantPatientId.uhid}
                    </p>
                  )}
                </div>
              )}

              {u.dailyRate > 0 && (
                <p className="text-xs font-bold mt-2">
                  Rate: {currencySymbol}
                  {u.dailyRate}/day
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-black/10 dark:border-white/10">
              {canAllocate &&
                u.category === "Ward Bed" &&
                u.status === "Available" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBed(u);
                      setAllocAppointmentId("");
                      setAllocPatientId("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white text-xs font-semibold hover:opacity-90"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Allocate Bed
                  </button>
                )}

              {canAllocate &&
                u.category === "Ward Bed" &&
                u.status === "Occupied" && (
                  <button
                    type="button"
                    onClick={() => handleReleaseBed(u._id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-current text-xs font-semibold hover:opacity-80"
                  >
                    <ReleaseIcon className="w-3.5 h-3.5" />
                    Release Bed
                  </button>
                )}

              {isAdmin && u.status !== "Occupied" && (
                <button
                  type="button"
                  onClick={() => handleToggleMaintenance(u)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/80 dark:bg-slate-900/80 text-xs font-medium border border-current"
                >
                  <Wrench className="w-3 h-3" />
                  {u.status === "Maintenance" ? "Set Available" : "Maintenance"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Bed Allocation Modal */}
      {selectedBed && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAllocateSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h2 className="text-lg font-bold">
                  Allocate Bed {selectedBed.unitCode}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedBed.wardType} · {currencySymbol}
                  {selectedBed.dailyRate}/day
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBed(null)}
                className="text-slate-400"
              >
                ✕
              </button>
            </div>

            {pendingAdmissions.length > 0 && (
              <div>
                <label className="text-xs font-medium">
                  Pending Admission Order (Optional)
                </label>
                <select
                  value={allocAppointmentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setAllocAppointmentId(id);
                    const found = pendingAdmissions.find((a) => a._id === id);
                    if (found)
                      setAllocPatientId(found.patientId || found.userId);
                  }}
                  className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">Manual Patient Selection...</option>
                  {pendingAdmissions.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.userData?.name} ({a.patientUhid}) — {a.docData?.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-medium">Patient *</label>
              <select
                value={allocPatientId}
                onChange={(e) => setAllocPatientId(e.target.value)}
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

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedBed(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={allocating}
                className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
              >
                {allocating ? "Allocating..." : "Confirm Bed Allocation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FacilitiesWorkspace;
