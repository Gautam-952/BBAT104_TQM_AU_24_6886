import React, { useContext, useEffect, useState } from "react";
import { IndianRupee, PlusCircle, Search, CheckCircle } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const BillingWorkspace = () => {
  const { userData, currencySymbol } = useContext(AppContext);
  const role = userData?.role;
  const canProcessBilling = role === "Receptionist" || role === "Admin";

  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    paidAmount: 0,
    pendingAmount: 0,
  });
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // New invoice state
  const [patientId, setPatientId] = useState("");
  const [description, setDescription] = useState("OPD Consultation & Diagnostics");
  const [totalAmount, setTotalAmount] = useState("500");

  const loadBills = async () => {
    try {
      const endpoint =
        role === "Patient" ? "/api/billing/my" : "/api/billing";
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
        const patRes = await api.get("/api/patients");
        if (patRes.data.success) setPatients(patRes.data.patients);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load billing");
    }
  };

  useEffect(() => {
    if (userData) loadBills();
  }, [userData, search, statusFilter]);

  const handleCreateBill = async (e) => {
    e.preventDefault();
    try {
      const amt = Number(totalAmount);
      const { data } = await api.post("/api/billing", {
        patientId,
        totalAmount: amt,
        items: [{ description, amount: amt }],
      });
      if (data.success) {
        toast.success(data.message);
        setPatientId("");
        loadBills();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create invoice");
    }
  };

  const handlePay = async (billId) => {
    try {
      const { data } = await api.put(`/api/billing/${billId}/pay`, {
        paymentMethod: "UPI",
      });
      if (data.success) {
        toast.success(data.message);
        loadBills();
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
            {role === "Admin"
              ? "Admin Billing Overview"
              : role === "Receptionist"
              ? "Receptionist Billing Desk"
              : "Patient Invoices"}
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-primary" />
            <span>{role === "Patient" ? "My Bills & Receipts" : "Billing & Invoices"}</span>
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

      {/* Generate Bill Form (Receptionist & Admin) */}
      {canProcessBilling && (
        <form
          onSubmit={handleCreateBill}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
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
            <label className="text-xs font-medium">Service Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Amount ({currencySymbol})</label>
            <input
              type="number"
              min="1"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              required
              className="w-full mt-1 p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
          >
            <PlusCircle className="w-4 h-4" />
            Generate Invoice
          </button>
        </form>
      )}

      {/* Bills Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-3 px-4">Invoice #</th>
              <th className="py-3 px-4">Patient</th>
              <th className="py-3 px-4">Items</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">
                {canProcessBilling ? "Action" : "Receipt Details"}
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
                <tr key={b._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono text-xs">{b.billNumber}</td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{b.patientName}</p>
                    {b.patientUhid && (
                      <p className="text-xs font-mono text-slate-400">
                        {b.patientUhid}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {b.items?.map((i) => i.description).join(", ") || "Consultation"}
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    {currencySymbol}
                    {b.totalAmount}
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
                        <button
                          type="button"
                          onClick={() => handlePay(b._id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary text-white text-xs font-medium hover:opacity-90"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Collect Payment
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Pay at Reception Desk
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {b.paymentMethod || "Settled"}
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
    </div>
  );
};

export default BillingWorkspace;
