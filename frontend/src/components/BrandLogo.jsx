import React from "react";

const BrandLogo = ({ onClick, compact = false }) => {
  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 select-none ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shadow-sm shrink-0">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M10 4C10 3.44772 10.4477 3 11 3H13C13.5523 3 14 3.44772 14 4V10H20C20.5523 10 21 10.4477 21 11V13C21 13.5523 20.5523 14 20 14H14V20C14 20.5523 13.5523 21 13 21H11C10.4477 21 10 20.5523 10 20V14H4C3.44772 14 3 13.5523 3 13V11C3 10.4477 3.44772 10 4 10H10V4Z"
            fill="currentColor"
          />
        </svg>
      </div>
      <div className="leading-tight">
        <p className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          ArogyaCare <span className="text-primary">HMS</span>
        </p>
        {!compact && (
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Outpatient &amp; Inpatient Care
          </p>
        )}
      </div>
    </div>
  );
};

export default BrandLogo;
