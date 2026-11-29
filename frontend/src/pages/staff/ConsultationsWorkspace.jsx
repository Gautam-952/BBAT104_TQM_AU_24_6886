import React, { useContext, useEffect, useState } from "react";
import { FilePlus2, Pill, Search, Edit3 } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const ConsultationsWorkspace = () => {
  const { userData } = useContext(AppContext);
  const isDoctor = userData?.role === "Doctor";

  const [consultations, setConsultations] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState("");

  // Doctor clinical note form
  const [editingId, setEditingId] = useState(null);
  const [patientId, setPatientId] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [medicine, setMedicine] = useState("");
  const [dosage, setDosage] = useState("1 Tablet");
  const [frequency, setFrequency] = useState("Twice daily");
  const [duration, setDuration] = useState("5 days");

  const loadData = async () => {
    try {
      const endpoint = isDoctor
        ? "/api/consultations"
        : "/api/consultations/my";
      const { data } = await api.get(endpoint, {
        params: search ? { search } : {},
      });
      if (data.success) setConsultations(data.consultations);

      if (isDoctor) {
        const [patRes, apptRes] = await Promise.all([
          api.get("/api/patients"),
          api.get("/api/appointments"),
        ]);
        if (patRes.data.success) setPatients(patRes.data.patients);
        if (apptRes.data.success) setAppointments(apptRes.data.appointments);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Unable to load consultations"
      );
    }
  };

  useEffect(() => {
    if (userData) loadData();
  }, [userData, search]);

  const resetForm = () => {
    setEditingId(null);
    setPatientId("");
    setAppointmentId("");
    setSymptoms("");
    setDiagnosis("");
    setClinicalNotes("");
    setMedicine("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const prescriptions = medicine.trim()
        ? [{ medicine: medicine.trim(), dosage, frequency, duration }]
        : [];

      if (editingId) {
        const { data } = await api.put(`/api/consultations/${editingId}`, {
          symptoms,
          diagnosis,
          clinicalNotes,
          ...(prescriptions.length ? { prescriptions } : {}),
        });
        if (data.success) {
          toast.success(data.message);
          resetForm();
          loadData();
        }
      } else {
        const { data } = await api.post("/api/consultations", {
          patientId,
          appointmentId: appointmentId || undefined,
          symptoms,
          diagnosis,
          clinicalNotes,
          prescriptions,
        });
        if (data.success) {
          toast.success(data.message);
          resetForm();
          loadData();
        }
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to save consultation"
      );
    }
  };

  const startEdit = (item) => {
    setEditingId(item._id);
    setPatientId(item.patientId);
    setSymptoms(item.symptoms || "");
    setDiagnosis(item.diagnosis || "");
    setClinicalNotes(item.clinicalNotes || "");
    if (item.prescriptions?.[0]) {
      setMedicine(item.prescriptions[0].medicine || "");
      setDosage(item.prescriptions[0].dosage || "1 Tablet");
      setFrequency(item.prescriptions[0].frequency || "Twice daily");
      setDuration(item.prescriptions[0].duration || "5 days");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {isDoctor ? "Doctor Clinical Workspace" : "Patient Medical Records"}
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {isDoctor
              ? "Clinical Notes & Prescriptions"
              : "My Prescriptions & Consultations"}
          </h1>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search diagnosis, patient, UHID..."
            className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary w-64"
          />
        </div>
      </div>

      {isDoctor && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2">
              <FilePlus2 className="w-5 h-5 text-primary" />
              <span>
                {editingId
                  ? "Update Clinical Note & Prescription"
                  : "New Consultation / Prescription"}
              </span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {!editingId && (
              <>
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
                  <label className="text-xs font-medium">
                    Link Appointment (Optional)
                  </label>
                  <select
                    value={appointmentId}
                    onChange={(e) => {
                      setAppointmentId(e.target.value);
                      const found = appointments.find(
                        (a) => a._id === e.target.value
                      );
                      if (found) setPatientId(found.patientId || found.userId);
                    }}
                    className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">None / Walk-in</option>
                    {appointments
                      .filter((a) => !a.cancelled)
                      .map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.userData?.name} · {a.slotDate?.replace(/_/g, "/")} (
                          {a.slotTime})
                        </option>
                      ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-medium">Diagnosis *</label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                required
                placeholder="e.g. Seasonal Viral Fever"
                className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="text-xs font-medium">Symptoms</label>
              <input
                type="text"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="e.g. Fever, body ache"
                className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium">Clinical Notes</label>
            <textarea
              rows={2}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Observations, vitals, follow-up instructions..."
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={medicine}
              onChange={(e) => setMedicine(e.target.value)}
              placeholder="Medicine name (e.g. Paracetamol 500mg)"
              className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 sm:col-span-2"
            />
            <input
              type="text"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="Dosage"
              className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              type="text"
              value={`${frequency} · ${duration}`}
              onChange={(e) => {
                const parts = e.target.value.split("·");
                setFrequency(parts[0]?.trim() || "");
                setDuration(parts[1]?.trim() || "5 days");
              }}
              placeholder="Frequency · Duration"
              className="p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition"
          >
            {editingId ? "Update Consultation" : "Save Consultation & Rx"}
          </button>
        </form>
      )}

      {/* Consultations List */}
      <div className="grid grid-cols-1 gap-4">
        {consultations.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500">
            No consultation records found.
          </div>
        ) : (
          consultations.map((c) => (
            <div
              key={c._id}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    {c.diagnosis}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Patient: {c.patientName}{" "}
                    {c.patientUhid ? `(${c.patientUhid})` : ""} · Doctor:{" "}
                    {c.doctorName} ·{" "}
                    {new Date(c.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {isDoctor && (
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    className="flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-primary"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                )}
              </div>
              {c.symptoms && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Symptoms:</span> {c.symptoms}
                </p>
              )}
              {c.clinicalNotes && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Notes:</span> {c.clinicalNotes}
                </p>
              )}
              {c.prescriptions?.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {c.prescriptions.map((rx, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-primary/10 text-primary font-medium"
                    >
                      <Pill className="w-3.5 h-3.5" />
                      {rx.medicine} — {rx.dosage} ({rx.frequency}, {rx.duration})
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ConsultationsWorkspace;
