import React, { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Building2, Search } from "lucide-react";
import { AppContext } from "../context/AppContext.jsx";

const CORE_SPECIALITIES = [
  "General Physician",
  "Gynecologist",
  "Dermatologist",
  "Pediatricians",
  "Neurologist",
  "Gastroenterologist",
];

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="16" fill="#dbeafe"/><text x="80" y="92" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="bold" fill="#1d4ed8">DR</text></svg>`
  );

const Doctors = () => {
  const { speciality } = useParams();
  const [filterDoc, setFilterDoc] = useState([]);
  const [showFilter, setShowFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const { doctors, getDoctorsData, currencySymbol } = useContext(AppContext);
  const navigate = useNavigate();

  // Always fetch live doctor roster when Patient visits /doctors or /doctors/:speciality
  useEffect(() => {
    getDoctorsData();
  }, [getDoctorsData]);

  // Build deduplicated specialty list combining core + any dynamic specialties added by Admin
  const specialityOptions = useMemo(() => {
    const map = new Map();
    CORE_SPECIALITIES.forEach((s) => map.set(s.toLowerCase(), s));
    (doctors || []).forEach((d) => {
      const s = (d.speciality || "").trim();
      if (s && !map.has(s.toLowerCase())) {
        map.set(s.toLowerCase(), s);
      }
    });
    return ["All Specialties", ...Array.from(map.values())];
  }, [doctors]);

  const activeSpec = speciality ? decodeURIComponent(speciality) : "All Specialties";

  useEffect(() => {
    let list = doctors || [];
    if (
      activeSpec &&
      activeSpec.toLowerCase() !== "all specialties" &&
      activeSpec.toLowerCase() !== "all"
    ) {
      const target = activeSpec.trim().toLowerCase();
      list = list.filter(
        (doc) => (doc.speciality || "").trim().toLowerCase() === target
      );
    }
    if (onlyAvailable) {
      list = list.filter((doc) => doc.available !== false);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (doc) =>
          (doc.name || "").toLowerCase().includes(q) ||
          (doc.speciality || "").toLowerCase().includes(q) ||
          (doc.degree || "").toLowerCase().includes(q) ||
          (doc.cabinCode || "").toLowerCase().includes(q)
      );
    }
    setFilterDoc(list);
  }, [activeSpec, doctors, searchQuery, onlyAvailable]);

  return (
    <div className="pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-slate-600 dark:text-slate-300">
          Browse doctors by specialty, cabin, or search by name &amp; qualification.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor, cabin, specialty..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 outline-primary"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-primary"
            />
            Available Only
          </label>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start gap-5 mt-5">
        <button
          type="button"
          className={`py-1.5 px-3 border border-slate-300 dark:border-slate-700 rounded-lg text-sm transition-all sm:hidden ${
            showFilter ? "bg-primary text-white border-primary" : ""
          }`}
          onClick={() => setShowFilter((prev) => !prev)}
        >
          Filters
        </button>

        <div
          className={`flex-col gap-2.5 text-sm text-slate-600 dark:text-slate-300 shrink-0 ${
            showFilter ? "flex" : "hidden sm:flex"
          }`}
        >
          {specialityOptions.map((spec) => {
            const isSelected =
              spec.toLowerCase() === activeSpec.trim().toLowerCase();
            return (
              <button
                type="button"
                key={spec}
                onClick={() => {
                  if (spec === "All Specialties" || isSelected) {
                    navigate("/doctors");
                  } else {
                    navigate(`/doctors/${encodeURIComponent(spec)}`);
                  }
                  setShowFilter(false);
                }}
                className={`w-[90vw] sm:w-48 text-left pl-3 py-2 pr-4 border rounded-lg transition-all cursor-pointer ${
                  isSelected
                    ? "bg-primary/15 text-primary border-primary font-semibold"
                    : "border-slate-300 dark:border-slate-700 hover:border-primary"
                }`}
              >
                {spec}
              </button>
            );
          })}
        </div>

        <div className="w-full">
          {filterDoc.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400">
              No doctors match the current filter. Try selecting &ldquo;All
              Specialties&rdquo; or clearing your search.
            </div>
          ) : (
            <div className="w-full grid grid-cols-auto gap-4 gap-y-6">
              {filterDoc.map((item) => (
                <div
                  key={item._id}
                  className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl overflow-hidden cursor-pointer hover:translate-y-[-6px] transition-all duration-300 shadow-sm"
                  onClick={() => navigate(`/appointment/${item._id}`)}
                >
                  <img
                    className="bg-primary/10 w-full h-48 object-cover"
                    src={item.image || DEFAULT_AVATAR}
                    alt={item.name}
                  />
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex items-center gap-1.5 text-xs font-medium ${
                          item.available !== false
                            ? "text-emerald-500"
                            : "text-slate-400"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 ${
                            item.available !== false
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          } rounded-full`}
                        />
                        <span>
                          {item.available !== false
                            ? "Available"
                            : "Not Available"}
                        </span>
                      </div>
                      {item.cabinCode && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          <Building2 className="w-3 h-3" />
                          {item.cabinCode}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-900 dark:text-white text-lg font-semibold mt-1.5">
                      {item.name}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">
                      {item.speciality}
                    </p>
                    <p className="text-xs font-semibold text-primary mt-1.5">
                      Consultation Fee: {currencySymbol}
                      {item.fees ?? item.fee ?? 600}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Doctors;
