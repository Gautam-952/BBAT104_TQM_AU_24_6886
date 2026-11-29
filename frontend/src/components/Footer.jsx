import React from "react";
import { useNavigate } from "react-router-dom";
import BrandLogo from "./BrandLogo";

const Footer = () => {
  const navigate = useNavigate();

  return (
    <footer className="md:mx-10 border-t border-slate-200 dark:border-slate-800 mt-20">
      <div className="flex flex-col sm:grid grid-cols-[3fr_1fr_1fr] gap-12 my-10 text-sm">
        {/* Left Section */}
        <div>
          <div className="mb-4">
            <BrandLogo
              onClick={() => {
                navigate("/");
                scrollTo(0, 0);
              }}
            />
          </div>
          <p className="w-full md:w-4/5 text-slate-600 dark:text-slate-400 leading-6">
            ArogyaCare HMS streamlines outpatient consultations, real-time cabin
            and ward bed allocation, digital prescriptions, and automated
            GST-ready billing—built with clinical Poka-Yoke safeguards and
            accessible Q03 usability.
          </p>
        </div>

        {/* Center Section */}
        <div>
          <p className="text-base font-semibold tracking-wide text-slate-800 dark:text-slate-200 mb-4">
            HOSPITAL
          </p>
          <ul className="flex flex-col gap-2 text-slate-600 dark:text-slate-400">
            <li
              onClick={() => {
                navigate("/");
                scrollTo(0, 0);
              }}
              className="cursor-pointer hover:text-primary transition-colors"
            >
              Home
            </li>
            <li
              onClick={() => {
                navigate("/about");
                scrollTo(0, 0);
              }}
              className="cursor-pointer hover:text-primary transition-colors"
            >
              About us
            </li>
            <li
              onClick={() => {
                navigate("/contact");
                scrollTo(0, 0);
              }}
              className="cursor-pointer hover:text-primary transition-colors"
            >
              Contact us
            </li>
            <li
              onClick={() => {
                navigate("/doctors");
                scrollTo(0, 0);
              }}
              className="cursor-pointer hover:text-primary transition-colors"
            >
              Find a Doctor
            </li>
          </ul>
        </div>

        {/* Right Section */}
        <div>
          <p className="text-base font-semibold tracking-wide text-slate-800 dark:text-slate-200 mb-4">
            GET IN TOUCH
          </p>
          <ul className="flex flex-col gap-2 text-slate-600 dark:text-slate-400">
            <li>+91 5942-235100</li>
            <li>helpdesk@arogyacare-hms.org</li>
            <li className="text-xs text-slate-500 dark:text-slate-400">
              Mallital, Nainital, Uttarakhand - 263001
            </li>
          </ul>
        </div>
      </div>

      <div>
        <hr className="border-slate-200 dark:border-slate-800" />
        <p className="py-5 text-xs sm:text-sm text-center text-slate-500 dark:text-slate-400">
          © 2026 ArogyaCare HMS | BBAT104 Total Quality Management Project (Q03:
          Usability)
        </p>
      </div>
    </footer>
  );
};

export default Footer;
