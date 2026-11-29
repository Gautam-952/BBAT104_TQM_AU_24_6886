import React from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

const PARETO_DATA = [
  {
    category: "RBAC & State Guards",
    shortLabel: "RBAC & State",
    count: 11,
    pct: 44.0,
    cumCount: 11,
    cumPct: 44.0,
    vital: true,
  },
  {
    category: "Input & Billing Validation",
    shortLabel: "Validation & Bill",
    count: 9,
    pct: 36.0,
    cumCount: 20,
    cumPct: 80.0,
    vital: true,
  },
  {
    category: "Cross-Role Data Sync",
    shortLabel: "Data Sync",
    count: 2,
    pct: 8.0,
    cumCount: 22,
    cumPct: 88.0,
    vital: false,
  },
  {
    category: "UI Ergonomics & Overflow",
    shortLabel: "UI & Overflow",
    count: 2,
    pct: 8.0,
    cumCount: 24,
    cumPct: 96.0,
    vital: false,
  },
  {
    category: "Legacy Repo Clutter",
    shortLabel: "Repo Clutter",
    count: 1,
    pct: 4.0,
    cumCount: 25,
    cumPct: 100.0,
    vital: false,
  },
];

const FMEA_SUMMARY = [
  {
    id: "FM-04",
    failure: "Manual consultation fee mismatch (₹500 vs ₹600)",
    control: "Auto-calculated invoice locked to Doctor.fees + 5% GST",
    initialRpn: 245,
    postRpn: 7,
  },
  {
    id: "FM-01",
    failure: "Duplicate patient UHID / phone registration",
    control: "PHONE_REGEX + duplicate 409 lock + Guest lookup",
    initialRpn: 240,
    postRpn: 8,
  },
  {
    id: "FM-02",
    failure: "Appointment slot double-booking",
    control: "Disabled booked/past slots + server 409 Conflict guard",
    initialRpn: 224,
    postRpn: 16,
  },
  {
    id: "FM-03",
    failure: "Double Doctor Cabin or Ward Bed assignment",
    control: "Facility.status === Available check + 1 bed/patient rule",
    initialRpn: 200,
    postRpn: 16,
  },
  {
    id: "FM-07",
    failure: "Numeric name / 9-digit dummy phone corruption",
    control: "Shared client & Mongoose regex validators (400)",
    initialRpn: 192,
    postRpn: 6,
  },
  {
    id: "FM-06",
    failure: "Unauthorized RBAC action (Patient paying / Staff Rx)",
    control: "Server-side authorizeRoles() 403 + UI separation",
    initialRpn: 180,
    postRpn: 9,
  },
  {
    id: "FM-09",
    failure: "Admin vs Patient doctor count desynchronization",
    control: "1:1 User-Doctor-Cabin reconciler + refreshHospitalData()",
    initialRpn: 180,
    postRpn: 12,
  },
  {
    id: "FM-05",
    failure: "Out-of-order OPD consultation or billing jump",
    control: "Strict state machine (Scheduled->Checked-In->Completed->Billed)",
    initialRpn: 175,
    postRpn: 14,
  },
];

const PDCA_CYCLES = [
  {
    cycle: "PDCA-1",
    title: "Lock Frozen RBAC & Poka-Yoke Input Integrity",
    plan: "Prevent numeric names, invalid 10-digit phones, role escalation, and cross-role billing/clinical access.",
    doStep:
      "Added shared validators.js regex rules, Auto-UHID generation, and strict authorizeRoles() 403 guards across all routes.",
    check:
      "Verified 100% rejection of invalid inputs (400) and unauthorized payment/consultation attempts (403) in rbac_auth.test.js.",
    act: "Standardized server-first Poka-Yoke validation across Auth, Patients, Doctors, and Billing.",
  },
  {
    cycle: "PDCA-2",
    title: "Automate OPD State Machine, Facilities & Itemized Billing",
    plan: "Eliminate manual ₹500/₹600 fee errors and uncoordinated cabin/bed allocations.",
    doStep:
      "Built sequential Scheduled -> Checked-In -> Completed -> Billed workflow wired directly to Doctor Cabins, Ward Beds, and 5% GST invoicing.",
    check:
      "Verified automated cabin occupancy/release, bed discharge on Paid bill, and exact ₹600 + medicines + GST computation.",
    act: "Removed manual fee inputs permanently from UI and API.",
  },
  {
    cycle: "PDCA-3",
    title: "Establish Single Source of Truth & Public Guest Onboarding",
    plan: "Resolve doctor count mismatch across portals and allow unauthenticated guests to book without losing slots.",
    doStep:
      "Implemented 1:1 User-Doctor-Cabin startup reconciler, POST /api/appointments/public-book with auto-UHID modal, and AppContext refreshHospitalData().",
    check:
      "Confirmed equal doctor/user/cabin counts (6/6/6 + dynamic additions) and zero duplicate guest accounts.",
    act: "Standardized live focus/mutation sync across all 4 role workspaces.",
  },
  {
    cycle: "PDCA-4",
    title: "Q03 Ergonomics, Timestamp KPIs & Immutable Audit Trail",
    plan: "Eliminate horizontal navbar overflow, track process TATs from timestamps, and log every critical mutation.",
    doStep:
      "Locked 4 accessible theme presets, rebuilt 3-zone overflow-safe Navbar, added /api/dashboard/kpis and append-only AuditLog.",
    check:
      "12/12 automated tests passing (Avg OPD Wait <= 15m, Billing TAT <= 10m); Vite production bundle clean with 0 errors.",
    act: "Published Review 1-4 TQM artifact suite in docs/ and Admin SQC & TQM Audit hub.",
  },
];

const SqcTqmHub = ({ processKpis }) => {
  const totalInitialRpn = 1906;
  const totalPostRpn = 104;
  const rpnReductionPct = (((totalInitialRpn - totalPostRpn) / totalInitialRpn) * 100).toFixed(1);

  // SVG Pareto geometry
  const width = 640;
  const height = 260;
  const padL = 46;
  const padR = 46;
  const padT = 24;
  const padB = 56;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const maxCount = 25;
  const slotW = chartW / PARETO_DATA.length;
  const barW = Math.min(54, slotW * 0.56);

  const linePoints = PARETO_DATA.map((d, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    const cy = padT + chartH - (d.cumPct / 100) * chartH;
    return `${cx},${cy}`;
  }).join(" ");

  return (
    <div className="space-y-6">
      {/* Live Operational Process KPIs */}
      {processKpis && (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <span>Live Timestamp Process KPIs</span>
            </h2>
            <span className="text-xs text-slate-500">
              Source: GET /api/dashboard/kpis
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Avg OPD Waiting Time</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {processKpis.avgOpdWaitingTimeMinutes} mins
                </p>
                <p className="text-[11px] text-slate-400">
                  Target ≤ {processKpis.opdWaitingTargetMinutes} mins
                </p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  processKpis.opdWaitingStatus === "On Target"
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                }`}
              >
                {processKpis.opdWaitingStatus}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Billing Turnaround (TAT)</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {processKpis.avgBillingTatMinutes} mins
                </p>
                <p className="text-[11px] text-slate-400">
                  Target ≤ {processKpis.billingTatTargetMinutes} mins
                </p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  processKpis.billingTatStatus === "On Target"
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                }`}
              >
                {processKpis.billingTatStatus}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Cabin &amp; Bed Utilization</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  Cabins {processKpis.doctorCabinUtilizationPct}% · Beds{" "}
                  {processKpis.wardBedUtilizationPct}%
                </p>
                <p className="text-[11px] text-slate-400">
                  Overall: {processKpis.overallFacilityUtilizationPct}% occupied
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                Live
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 1. Visual Pareto Chart (80/20 Rule) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Review 4 SQC · 80/20 Principle
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" />
                <span>Pareto Analysis of Defect Categories (n = 25)</span>
              </h2>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              Top 2 Causes = 80.0%
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto min-w-[440px]"
              role="img"
              aria-label="Pareto chart showing defect frequencies and cumulative percentage"
            >
              {/* Horizontal 80% threshold guide */}
              <line
                x1={padL}
                y1={padT + chartH * 0.2}
                x2={width - padR}
                y2={padT + chartH * 0.2}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              <text
                x={width - padR + 4}
                y={padT + chartH * 0.2 + 4}
                fontSize="10"
                fill="#d97706"
                fontWeight="bold"
              >
                80%
              </text>

              {/* Axes */}
              <line
                x1={padL}
                y1={padT}
                x2={padL}
                y2={padT + chartH}
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <line
                x1={padL}
                y1={padT + chartH}
                x2={width - padR}
                y2={padT + chartH}
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <line
                x1={width - padR}
                y1={padT}
                x2={width - padR}
                y2={padT + chartH}
                stroke="#94a3b8"
                strokeWidth="1"
              />

              {/* Bars */}
              {PARETO_DATA.map((d, idx) => {
                const barH = (d.count / maxCount) * chartH;
                const x = padL + idx * slotW + (slotW - barW) / 2;
                const y = padT + chartH - barH;
                const cx = padL + idx * slotW + slotW / 2;
                return (
                  <g key={d.category}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="6"
                      fill={d.vital ? "var(--color-primary, #5f6FFF)" : "#94a3b8"}
                      opacity={d.vital ? "0.9" : "0.65"}
                    />
                    <text
                      x={cx}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="bold"
                      fill="currentColor"
                    >
                      {d.count}
                    </text>
                    <text
                      x={cx}
                      y={padT + chartH + 16}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {d.shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Cumulative % Polyline */}
              <polyline
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.5"
                points={linePoints}
              />
              {PARETO_DATA.map((d, idx) => {
                const cx = padL + idx * slotW + slotW / 2;
                const cy = padT + chartH - (d.cumPct / 100) * chartH;
                return (
                  <g key={`${d.category}-pt`}>
                    <circle cx={cx} cy={cy} r="4" fill="#ef4444" stroke="#fff" strokeWidth="1.5" />
                    <text
                      x={cx}
                      y={cy - 9}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="#ef4444"
                    >
                      {d.cumPct}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Pareto Data Checksheet Summary */}
        <div className="lg:col-span-2 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Defect Checksheet Summary
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 px-2.5">Category</th>
                  <th className="py-2 px-2">Freq</th>
                  <th className="py-2 px-2">Cum %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {PARETO_DATA.map((row) => (
                  <tr key={row.category}>
                    <td className="py-2 px-2.5 font-medium">
                      {row.category}
                      {row.vital && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                          Vital
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 font-mono">{row.count}</td>
                    <td className="py-2 px-2 font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {row.cumPct.toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Focusing Poka-Yoke fixes on <strong>RBAC/State Guards</strong> and{" "}
            <strong>Input/Billing Validation</strong> resolved{" "}
            <strong>20 of 25 (80%)</strong> logged system defects.
          </p>
        </div>
      </div>

      {/* 2. FMEA Risk Reduction Summary */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Review 3 · FMEA (RPN = Severity × Occurrence × Detection)
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <span>FMEA Risk Reduction Summary</span>
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-semibold">
              Initial Total RPN: {totalInitialRpn}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-semibold">
              Post-Mitigation: {totalPostRpn} (-{rpnReductionPct}%)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {FMEA_SUMMARY.map((item) => {
            const pct = Math.round(
              ((item.initialRpn - item.postRpn) / item.initialRpn) * 100
            );
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    <span className="font-mono text-primary mr-1.5">
                      {item.id}
                    </span>
                    {item.failure}
                  </p>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    -{pct}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Control: {item.control}
                </p>
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="text-rose-600 dark:text-rose-400 w-16">
                    Pre: {item.initialRpn}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{
                        width: `${Math.max(4, Math.round((item.postRpn / 250) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold w-16 text-right">
                    Post: {item.postRpn}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. PDCA Cycle Tracker */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Kaizen Continuous Improvement
          </span>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary" />
            <span>Executed PDCA Cycle Tracker</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PDCA_CYCLES.map((c) => (
            <div
              key={c.cycle}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">
                  <span className="font-mono text-primary mr-1.5">
                    {c.cycle}
                  </span>
                  {c.title}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-semibold text-[11px]">
                  <CheckCircle2 className="w-3 h-3" />
                  Standardized
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>Plan:</strong> {c.plan}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>Do:</strong> {c.doStep}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>Check:</strong> {c.check}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>Act:</strong> {c.act}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SqcTqmHub;
