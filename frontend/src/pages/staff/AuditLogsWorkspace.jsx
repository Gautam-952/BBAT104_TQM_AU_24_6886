import React, { useContext, useEffect, useState } from "react";
import { ShieldAlert, Search, History, Filter } from "lucide-react";
import api from "../../api/axiosClient.js";
import { AppContext } from "../../context/AppContext.jsx";
import { toast } from "react-toastify";

const ACTION_OPTIONS = [
  "All",
  "GUEST_BOOKED",
  "PATIENT_REGISTERED",
  "APPOINTMENT_BOOKED",
  "APPOINTMENT_CHECKED_IN",
  "CONSULTATION_COMPLETED",
  "BED_ALLOCATED",
  "BED_DISCHARGED",
  "BILL_GENERATED",
  "BILL_MARKED_PAID",
  "DOCTOR_PROVISIONED",
  "APPOINTMENT_CANCELLED",
];

const AuditLogsWorkspace = () => {
  const { userData, syncVersion } = useContext(AppContext);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const loadLogs = async () => {
      try {
        const { data } = await api.get("/api/audit-logs", {
          params: {
            ...(actionFilter !== "All" ? { action: actionFilter } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
            limit: 150,
          },
        });
        if (data.success) {
          setLogs(data.logs || []);
        }
      } catch (err) {
        toast.error(
          err.response?.data?.message || "Failed to fetch immutable audit trail"
        );
      } finally {
        setLoading(false);
      }
    };
    if (userData?.role === "Admin") {
      loadLogs();
    }
  }, [userData, actionFilter, search, syncVersion]);

  return (
    <div className="space-y-6 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            Admin Governance · Immutable Append-Only Log
          </span>
          <h1 className="text-xl font-bold flex items-center gap-2 mt-0.5 text-slate-900 dark:text-white">
            <History className="w-5 h-5 text-primary" />
            <span>Audit Trail ({logs.length})</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Read-only clinical, billing, facility, and identity transition log
            with actor role and server timestamp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, UHID, entity..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {ACTION_OPTIONS.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading immutable audit trail...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No audit events match the current filter.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor Role / Name</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Event Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log) => (
                <tr
                  key={log._id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary whitespace-nowrap">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {log.actorRole}
                    </span>
                    {log.actorName && (
                      <p className="text-xs text-slate-500">{log.actorName}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span className="font-semibold">{log.entityType}</span>
                    {log.entityId && (
                      <p className="font-mono text-[11px] text-slate-400 truncate max-w-[140px]">
                        {log.entityId}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {Object.entries(log.details || {}).length === 0 ? (
                      "—"
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(log.details || {}).map(([k, v]) => (
                          <span
                            key={k}
                            className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]"
                          >
                            {k}: {String(v)}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AuditLogsWorkspace;
