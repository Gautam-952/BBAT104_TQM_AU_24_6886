import React from "react";
import { assets } from "../assets/assets";

const About = () => {
  return (
    <div>
      <div className="text-center text-2xl pt-10 text-slate-500 dark:text-slate-400">
        <p>
          ABOUT{" "}
          <span className="text-slate-800 dark:text-white font-semibold">
            US
          </span>
        </p>
      </div>

      <div className="my-10 flex flex-col md:flex-row gap-12 items-center">
        <img
          src={assets.about_image}
          alt="ArogyaCare HMS Clinical Care Team"
          className="w-full md:max-w-[360px] rounded-2xl object-cover shadow-sm"
        />
        <div className="flex flex-col justify-center gap-5 md:w-2/3 text-base text-slate-600 dark:text-slate-300 leading-7">
          <p>
            Welcome to{" "}
            <strong className="text-slate-900 dark:text-white">
              ArogyaCare HMS
            </strong>
            , an integrated outpatient and inpatient hospital management portal
            engineered around clinical Poka-Yoke safeguards and Quality Goal
            Q03 (Usability). From instant UHID-2026 patient registration to
            zero-wait OPD check-ins, every step is connected in real time.
          </p>
          <p>
            Each specialist consults out of an auto-assigned Doctor Cabin
            (CAB-101+), while reception and clinical teams share live visibility
            into inpatient Ward/Bed capacity across General Ward, Semi-Private,
            and ICU units. Live slot validation blocks past or occupied slots
            before submission to eliminate double-booking errors.
          </p>
          <strong className="text-slate-900 dark:text-white text-lg">
            Our Clinical Vision
          </strong>
          <p>
            ArogyaCare HMS unites Patients, Receptionists, Doctors, and Hospital
            Administrators inside one accessible portal featuring high-contrast
            Dark Mode and four curated clinical color themes, ensuring fast,
            mistake-proof care from booking to itemized GST-ready billing.
          </p>
        </div>
      </div>

      <div className="text-xl my-4 text-slate-500 dark:text-slate-400">
        <p>
          WHY{" "}
          <span className="text-slate-800 dark:text-white font-semibold">
            CHOOSE US
          </span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 mb-20 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
        <div className="hover:text-white hover:bg-primary border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-700 px-8 py-10 flex flex-col gap-3 text-sm transition-all duration-300 text-slate-600 dark:text-slate-300">
          <strong className="text-base uppercase tracking-wide">
            Zero-Conflict Scheduling
          </strong>
          <p>
            Live occupied-slot blocking and Poka-Yoke appointment guards prevent
            double-bookings and out-of-order status changes across OPD queues.
          </p>
        </div>
        <div className="hover:text-white hover:bg-primary border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-700 px-8 py-10 flex flex-col gap-3 text-sm transition-all duration-300 text-slate-600 dark:text-slate-300">
          <strong className="text-base uppercase tracking-wide">
            Connected Care Pipeline
          </strong>
          <p>
            Auto-assigned Doctor Cabins, digital prescriptions, live Ward/Bed
            occupancy (General, Semi-Private, ICU), and auto-calculated itemized
            billing stay synchronized end-to-end.
          </p>
        </div>
        <div className="hover:text-white hover:bg-primary px-8 py-10 flex flex-col gap-3 text-sm transition-all duration-300 text-slate-600 dark:text-slate-300">
          <strong className="text-base uppercase tracking-wide">
            Accessible Clinical UX
          </strong>
          <p>
            Designed for demanding hospital desks with Dark Mode, 4 curated
            high-readability clinical themes, multi-criteria search filters, and
            interactive calendars.
          </p>
        </div>
      </div>
    </div>
  );
};

export default About;
