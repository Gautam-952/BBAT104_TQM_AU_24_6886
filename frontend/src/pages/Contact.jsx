import React, { useState } from "react";
import { assets } from "../assets/assets";
import { Stethoscope, HeartPulse, ClipboardList } from "lucide-react";

const CLINICAL_OPENINGS = [
  {
    title: "Resident Medical Officer",
    department: "OPD & Emergency Triage",
    type: "Full-Time · On-Site",
    icon: Stethoscope,
  },
  {
    title: "OPD Staff Nurse",
    department: "Outpatient & Ward Nursing",
    type: "Full-Time · Rotational Shifts",
    icon: HeartPulse,
  },
  {
    title: "Front-Desk Coordinator",
    department: "Patient Check-In & Automated Billing",
    type: "Full-Time · Day Shift",
    icon: ClipboardList,
  },
];

const Contact = () => {
  const [showOpenings, setShowOpenings] = useState(false);

  return (
    <div className="pb-12">
      <div className="text-center text-2xl pt-10 text-slate-500 dark:text-slate-400">
        <p>
          CONTACT{" "}
          <span className="text-slate-800 dark:text-white font-semibold">
            US
          </span>
        </p>
      </div>

      <div className="my-10 flex flex-col justify-center md:flex-row gap-10 mb-14 text-md">
        <img
          className="w-full md:max-w-[360px] rounded-2xl object-cover shadow-sm"
          src={assets.contact_image}
          alt="ArogyaCare Multi-Specialty Hospital Reception"
        />

        <div className="flex flex-col justify-center items-start gap-5 max-w-md">
          <p className="font-semibold text-xl text-slate-700 dark:text-slate-200">
            OUR OFFICE
          </p>
          <div className="text-slate-600 dark:text-slate-300 space-y-1 text-sm sm:text-base">
            <p className="font-semibold text-slate-800 dark:text-white">
              ArogyaCare Multi-Specialty Hospital
            </p>
            <p>Mallital, Nainital, Uttarakhand - 263001, India</p>
          </div>
          <div className="text-slate-600 dark:text-slate-300 text-sm sm:text-base space-y-1">
            <p>Tel: +91 5942-235100</p>
            <p>Email: helpdesk@arogyacare-hms.org</p>
            <p>OPD Hours: Mon – Sat, 09:00 AM – 06:00 PM</p>
          </div>

          <p className="font-semibold text-lg text-slate-700 dark:text-slate-200 pt-2">
            CAREERS AT AROGYACARE HMS
          </p>
          <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base">
            Join our clinical, nursing, and hospital operations teams dedicated
            to error-free patient care.
          </p>
          <button
            type="button"
            onClick={() => setShowOpenings((prev) => !prev)}
            className="border border-slate-800 dark:border-slate-300 text-slate-800 dark:text-white px-7 py-3 rounded-lg text-sm font-medium hover:bg-primary hover:border-primary hover:text-white transition-all duration-300"
          >
            {showOpenings ? "Hide Openings" : "Explore Openings"}
          </button>
        </div>
      </div>

      {showOpenings && (
        <div className="max-w-4xl mx-auto p-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Open Clinical &amp; Operations Roles
            </h2>
            <span className="text-xs font-medium text-primary">
              Send CV to helpdesk@arogyacare-hms.org
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {CLINICAL_OPENINGS.map((role) => {
              const Icon = role.icon;
              return (
                <div
                  key={role.title}
                  className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col gap-2"
                >
                  <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
                    {role.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {role.department}
                  </p>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 w-fit mt-auto">
                    {role.type}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default Contact;
