import React, { useContext, useEffect, useState } from "react";
import { IndianRupee, Receipt, Search, CheckCircle } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const BillingWorkspace = () => {
  const { userData, currencySymbol, refreshHospitalData, syncVersion } =
    useContext(AppContext);
  const role = userData?.role;
  const canProcessBilling = role === "Receptionist";
  const isAdminAudit = role === "Admin";

  const [bills, setBills] = useState([]);
  const [completedVisits, setCompletedVisits] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    paidAmount: 0,
    pendingAmount: 0,
  });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [paymentModes, setPaymentModes] = useState({});

  // Invoice preview modal
  const [previewData, setPreviewData] = useState(null);
  const [gstPercent, setGstPercent] = useState(5);
  const [generating, setGenerating] = useState(false);

  const loadBills = async () => {
    try {
      const endpoint = role === "Patient" ? "/api/billing/my" : "/api/billing";
      const { data } = await api.get(endpoint, {
        params: {
          ...(statusFilter !== "All" ? { status: statusFilter } : {}),
          ...(search ? { search } : {}),
        },
      });
      if (data.success) {
        setBills(data.bills);
        setSummary(data.summary);
      }

      if (canProcessBilling) {
        const apptRes = await api.get("/api/appointments", {
          params: { status: "Completed" },
        });
        if (apptRes.data.success) {
          setCompletedVisits(apptRes.data.appointments);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load billing");
    }
  };

  useEffect(() => {
    if (userData) loadBills();
  }, [userData, search, statusFilter, syncVersion]);

  const openBillPreview = async (appointmentId, customGstPct = gstPercent) => {
    try {
      const { data } = await api.get(`/api/billing/preview/${appointmentId}`, {
        params: { gstRate: Number(customGstPct) / 100 },
      });
      if (data.success) {
        setPreviewData(data.preview);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to preview itemized bill"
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
        loadBills();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to generate bill");
    } finally {
      setGenerating(false);
    }
  };

  const handlePay = async (billId) => {
    try {
      const mode = paymentModes[billId] || "UPI";
      const { data } = await api.patch(`/api/billing/${billId}/pay`, {
        paymentMode: mode,
      });
      if (data.success) {
        toast.success(data.message);
        loadBills();
        refreshHospitalData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Payment failed");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            ArogyaCare HMS ·{" "}
            {isAdminAudit
              ? "Admin Read-Only Financial Audit"
              : role === "Receptionist"
              ? "Receptionist Automated Billing Desk"
              : "Patient Itemized Receipts"}
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-primary" />
            <span>
              {role === "Patient"
                ? "My Bills & Receipts"
                : isAdminAudit
                ? "Billing & Revenue Audit (Read-Only)"
                : "Auto-Calculated Itemized Billing"}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill #, patient, UHID..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Paid">Paid</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 uppercase">Total Invoices</p>
          <p className="text-2xl font-bold mt-1">{summary.totalCount}</p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 uppercase">Paid Amount</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {currencySymbol}
            {summary.paidAmount}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500 uppercase">Pending Amount</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {currencySymbol}
            {summary.pendingAmount}
          </p>
        </div>
      </div>

      {/* Completed Consultations Ready for Auto-Calculated Billing */}
      {canProcessBilling && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
          <h2 className="font-semibold flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary" />
            <span>
              Completed Visits Ready for Billing ({completedVisits.length})
            </span>
          </h2>
          {completedVisits.length === 0 ? (
            <p className="text-xs text-slate-500">
              No pending Completed consultations awaiting billing.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {completedVisits.map((appt) => (
                <div
                  key={appt._id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm">
                      {appt.userData?.name}{" "}
                      <span className="font-mono text-xs text-slate-400">
                        {appt.patientUhid}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {appt.docData?.name} · Doctor Fee: {currencySymbol}
                      {appt.docData?.fees ?? appt.docData?.fee} ·{" "}
                      {appt.slotDate?.replace(/_/g, "/")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBillPreview(appt._id)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90 shrink-0"
                  >
                    Generate Itemized Bill
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Itemized Bills Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Invoice #</th>
              <th className="py-3 px-4">Patient / Doctor</th>
              <th className="py-3 px-4">Itemized Breakdown</th>
              <th className="py-3 px-4">Grand Total</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">
                {canProcessBilling ? "Collect Payment" : "Receipt Details"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {bills.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No invoices match the current filter.
                </td>
              </tr>
            ) : (
              bills.map((b) => (
                <tr
                  key={b._id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="py-3 px-4 font-mono text-xs">
                    {b.billNumber}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{b.patientName}</p>
                    <p className="text-xs text-slate-400">
                      {b.patientUhid ? `${b.patientUhid} · ` : ""}
                      {b.doctorName}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                    <p>
                      Doctor Fee: {currencySymbol}
                      {b.consultationFee ?? 0}
                    </p>
                    {b.bedCharges > 0 && (
                      <p>
                        Bed ({b.bedCode} · {b.bedDays}d × {currencySymbol}
                        {b.bedDailyRate}): {currencySymbol}
                        {b.bedCharges}
                      </p>
                    )}
                    {b.medicines?.length > 0 && (
                      <p>
                        Medicines ({b.medicines.length}): {currencySymbol}
                        {b.medicineTotal ?? 0} (
                        {b.medicines
                          .map((m) => `${m.name} ×${m.quantity}`)
                          .join(", ")}
                        )
                      </p>
                    )}
                    <p className="text-slate-400">
                      GST ({Math.round((b.gstRate ?? 0.05) * 100)}%):{" "}
                      {currencySymbol}
                      {b.gstAmount ?? 0}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-bold text-primary">
                    {currencySymbol}
                    {b.grandTotal ?? b.totalAmount}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        b.status === "Paid"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : b.status === "Cancelled"
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {b.status === "Pending" ? (
                      canProcessBilling ? (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={paymentModes[b._id] || "UPI"}
                            onChange={(e) =>
                              setPaymentModes((prev) => ({
                                ...prev,
                                [b._id]: e.target.value,
                              }))
                            }
                            className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                          >
                            <option value="UPI">UPI</option>
                            <option value="Cash">Cash</option>
                            <option value="Card">Card</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handlePay(b._id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary text-white text-xs font-medium hover:opacity-90"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Mark Paid
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {isAdminAudit
                            ? "Awaiting Reception Settlement"
                            : "Pay at Reception Desk"}
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {b.paymentMode || "Settled"}
                        {b.paidAt
                          ? ` · ${new Date(b.paidAt).toLocaleDateString()}`
                          : ""}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Auto-Calculated Invoice Preview Modal */}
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
                <span>Doctor Consultation Fee (Auto from Doctor Profile)</span>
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
                <span>Subtotal</span>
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
    </div>
  );
};

export default BillingWorkspace;
