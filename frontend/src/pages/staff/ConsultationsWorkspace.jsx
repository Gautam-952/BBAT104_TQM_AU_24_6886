import React, { useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FilePlus2,
  Pill,
  Search,
  Plus,
  Trash2,
  Stethoscope,
} from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const DEFAULT_CATALOG = [
  {
    name: "Paracetamol 500mg",
    dosage: "1 Tablet BID",
    durationDays: 3,
    unitPrice: 50,
    quantity: 1,
  },
  {
    name: "Amoxicillin 500mg",
    dosage: "1 Capsule TID",
    durationDays: 5,
    unitPrice: 120,
    quantity: 1,
  },
  {
    name: "Cetirizine 10mg",
    dosage: "1 Tablet HS",
    durationDays: 5,
    unitPrice: 40,
    quantity: 1,
  },
  {
    name: "Pantoprazole 40mg",
    dosage: "1 Tablet OD",
    durationDays: 7,
    unitPrice: 90,
    quantity: 1,
  },
  {
    name: "Vitamin D3",
    dosage: "1 Capsule Weekly",
    durationDays: 30,
    unitPrice: 150,
    quantity: 1,
  },
];

const ConsultationsWorkspace = () => {
  const { userData, currencySymbol, refreshHospitalData, syncVersion } =
    useContext(AppContext);
  const isDoctor = userData?.role === "Doctor";
  const [searchParams] = useSearchParams();

  const [consultations, setConsultations] = useState([]);
  const [doctorQueue, setDoctorQueue] = useState([]);
  const [checkedInAppointments, setCheckedInAppointments] = useState([]);
  const [catalog, setCatalog] = useState(DEFAULT_CATALOG);
  const [search, setSearch] = useState("");

  // Doctor consultation form
  const [appointmentId, setAppointmentId] = useState(
    () => searchParams.get("appointmentId") || ""
  );
  const [symptoms, setSymptoms] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [medicines, setMedicines] = useState([]);
  const [admissionRecommended, setAdmissionRecommended] = useState(false);
  const [recommendedWard, setRecommendedWard] = useState("General Ward");

  // Custom medicine inputs
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("1 Tablet BID");
  const [medDuration, setMedDuration] = useState("5");
  const [medPrice, setMedPrice] = useState("50");
  const [medQty, setMedQty] = useState("1");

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
        const [apptRes, catRes] = await Promise.all([
          api.get("/api/appointments/doctor"),
          api.get("/api/consultations/catalog"),
        ]);
        if (apptRes.data.success) {
          setDoctorQueue(apptRes.data.appointments);
          setCheckedInAppointments(
            apptRes.data.appointments.filter((a) => a.status === "Checked-In")
          );
        }
        if (catRes.data.success && catRes.data.catalog?.length) {
          setCatalog(catRes.data.catalog);
        }
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Unable to load consultations"
      );
    }
  };

  useEffect(() => {
    if (userData) loadData();
  }, [userData, search, syncVersion]);

  const medicineSubtotal = useMemo(
    () =>
      medicines.reduce(
        (sum, m) => sum + Number(m.unitPrice || 0) * Number(m.quantity || 1),
        0
      ),
    [medicines]
  );

  const addPresetMedicine = (preset) => {
    setMedicines((prev) => {
      const idx = prev.findIndex((m) => m.name === preset.name);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { ...preset }];
    });
  };

  const addCustomMedicine = () => {
    if (!medName.trim()) {
      toast.error("Enter medicine name");
      return;
    }
    setMedicines((prev) => [
      ...prev,
      {
        name: medName.trim(),
        dosage: medDosage.trim() || "As directed",
        durationDays: Math.max(1, Number(medDuration || 1)),
        unitPrice: Math.max(0, Number(medPrice || 0)),
        quantity: Math.max(1, Number(medQty || 1)),
      },
    ]);
    setMedName("");
    setMedQty("1");
  };

  const removeMedicine = (index) => {
    setMedicines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!appointmentId) {
      toast.error("Select a Checked-In patient appointment first");
      return;
    }
    const selectedAppt = checkedInAppointments.find(
      (a) => a._id === appointmentId
    );
    try {
      const { data } = await api.post("/api/consultations", {
        appointmentId,
        patientId: selectedAppt?.patientId || selectedAppt?.userId,
        symptoms,
        diagnosis,
        clinicalNotes,
        medicines,
        admissionRecommended,
        recommendedWard: admissionRecommended ? recommendedWard : null,
      });
      if (data.success) {
        toast.success(data.message);
        setAppointmentId("");
        setSymptoms("");
        setDiagnosis("");
        setClinicalNotes("");
        setMedicines([]);
        setAdmissionRecommended(false);
        loadData();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to submit consultation"
      );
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
              ? "Checked-In Consultations & Prescriptions"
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
        <>
          {/* Live Doctor OPD Queue */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h2 className="font-semibold text-sm uppercase tracking-wider text-slate-500">
              My OPD Queue ({doctorQueue.length} Total · {checkedInAppointments.length} Ready for Consultation)
            </h2>
            {doctorQueue.length === 0 ? (
              <p className="text-xs text-slate-500">No appointments in your OPD queue.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {doctorQueue.slice(0, 6).map((a) => (
                  <div
                    key={a._id}
                    className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                      appointmentId === a._id
                        ? "border-primary bg-primary/5"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {a.userData?.name}{" "}
                        <span className="font-mono text-[11px] text-slate-400">
                          {a.patientUhid}
                        </span>
                      </p>
                      <p className="text-slate-500">
                        {a.slotDate?.replace(/_/g, "/")} · {a.slotTime} ·{" "}
                        <strong>{a.status}</strong>
                      </p>
                    </div>
                    {a.status === "Checked-In" && (
                      <button
                        type="button"
                        onClick={() => setAppointmentId(a._id)}
                        className="px-2.5 py-1 rounded bg-primary text-white font-semibold shrink-0"
                      >
                        Consult
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4"
          >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-semibold flex items-center gap-2">
              <FilePlus2 className="w-5 h-5 text-primary" />
              <span>Submit Consultation & Complete Visit</span>
            </h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-medium">
              {checkedInAppointments.length} Checked-In Patient(s) Waiting
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium">
                Checked-In Appointment *
              </label>
              <select
                value={appointmentId}
                onChange={(e) => setAppointmentId(e.target.value)}
                required
                className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="">Select Checked-In Patient...</option>
                {checkedInAppointments.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.userData?.name} ({a.patientUhid}) ·{" "}
                    {a.slotDate?.replace(/_/g, "/")} {a.slotTime}
                  </option>
                ))}
              </select>
            </div>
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
                placeholder="e.g. Fever, sore throat"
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
              placeholder="Observations, vitals, follow-up advice..."
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={admissionRecommended}
                onChange={(e) => setAdmissionRecommended(e.target.checked)}
                className="accent-primary"
              />
              <span>Recommend Inpatient Admission (Ward Bed Allocation)</span>
            </label>
            {admissionRecommended && (
              <select
                value={recommendedWard}
                onChange={(e) => setRecommendedWard(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="General Ward">General Ward (₹1,200/day)</option>
                <option value="Semi-Private">Semi-Private (₹2,500/day)</option>
                <option value="ICU">ICU (₹5,000/day)</option>
              </select>
            )}
          </div>

          {/* Preset Medicine Catalog */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Quick-Add Medicine Catalog (Auto-Priced for Billing)
            </p>
            <div className="flex flex-wrap gap-2">
              {catalog.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => addPresetMedicine(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/30 bg-primary/5 text-primary text-xs font-semibold hover:bg-primary/15 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {item.name} ({currencySymbol}
                    {item.unitPrice})
                  </span>
                </button>
              ))}
            </div>

            {/* Custom Medicine Row */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              <div className="col-span-2">
                <label className="text-[11px] text-slate-500">
                  Custom Medicine Name
                </label>
                <input
                  type="text"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="Medicine name"
                  className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Dosage</label>
                <input
                  type="text"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Days</label>
                <input
                  type="number"
                  min="1"
                  value={medDuration}
                  onChange={(e) => setMedDuration(e.target.value)}
                  className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">
                  Price ({currencySymbol}) × Qty
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min="0"
                    value={medPrice}
                    onChange={(e) => setMedPrice(e.target.value)}
                    className="w-1/2 p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <input
                    type="number"
                    min="1"
                    value={medQty}
                    onChange={(e) => setMedQty(e.target.value)}
                    className="w-1/2 p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={addCustomMedicine}
                className="py-2 px-3 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-primary/10"
              >
                + Add Custom
              </button>
            </div>

            {medicines.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 px-3">Medicine</th>
                      <th className="py-2 px-3">Dosage / Days</th>
                      <th className="py-2 px-3">Qty × Price</th>
                      <th className="py-2 px-3">Total</th>
                      <th className="py-2 px-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {medicines.map((m, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium">{m.name}</td>
                        <td className="py-2 px-3">
                          {m.dosage} · {m.durationDays}d
                        </td>
                        <td className="py-2 px-3">
                          {m.quantity} × {currencySymbol}
                          {m.unitPrice}
                        </td>
                        <td className="py-2 px-3 font-semibold">
                          {currencySymbol}
                          {m.unitPrice * m.quantity}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => removeMedicine(idx)}
                            className="text-rose-500 hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 text-right text-xs font-bold">
                  Medicine Subtotal: {currencySymbol}
                  {medicineSubtotal}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition"
          >
            <Stethoscope className="w-4 h-4" />
            <span>Complete Consultation & Send to Billing</span>
          </button>
        </form>
        </>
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
                {c.medicineSubtotal > 0 && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    Medicines: {currencySymbol}
                    {c.medicineSubtotal}
                  </span>
                )}
              </div>
              {c.symptoms && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Symptoms:</span> {c.symptoms}
                </p>
              )}
              {c.clinicalNotes && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Notes:</span>{" "}
                  {c.clinicalNotes}
                </p>
              )}
              {c.medicines?.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {c.medicines.map((rx, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-primary/10 text-primary font-medium"
                    >
                      <Pill className="w-3.5 h-3.5" />
                      {rx.name} — {rx.dosage} ({rx.durationDays}d) · Qty{" "}
                      {rx.quantity} × {currencySymbol}
                      {rx.unitPrice}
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
