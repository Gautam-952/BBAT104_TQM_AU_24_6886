import React, { useContext, useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Search } from "lucide-react";
import { AppContext } from "../context/AppContext.jsx";

const SPECIALITIES = [
  "General physician",
  "Gynecologist",
  "Dermatologist",
  "Pediatricians",
  "Neurologist",
  "Gastroenterologist",
];

const Doctors = () => {
  const { speciality } = useParams();
  const [filterDoc, setFilterDoc] = useState([]);
  const [showFilter, setShowFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const { doctors, currencySymbol } = useContext(AppContext);
  const navigate = useNavigate();

  useEffect(() => {
    let list = doctors || [];
    if (speciality) {
      list = list.filter((doc) => doc.speciality === speciality);
    }
    if (onlyAvailable) {
      list = list.filter((doc) => doc.available);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (doc) =>
          (doc.name || "").toLowerCase().includes(q) ||
          (doc.speciality || "").toLowerCase().includes(q) ||
          (doc.degree || "").toLowerCase().includes(q)
      );
    }
    setFilterDoc(list);
  }, [speciality, doctors, searchQuery, onlyAvailable]);

  return (
    <div className="pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-slate-600 dark:text-slate-300">
          Browse doctors by speciality or search by name & qualification.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor or speciality..."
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
          className={`py-1 px-3 border rounded text-sm transition-all sm:hidden ${
            showFilter ? "bg-primary text-white" : ""
          }`}
          onClick={() => setShowFilter((prev) => !prev)}
        >
          Filters
        </button>

        <div
          className={`flex-col gap-3 text-sm text-slate-600 dark:text-slate-300 ${
            showFilter ? "flex" : "hidden sm:flex"
          }`}
        >
          {SPECIALITIES.map((spec) => (
            <p
              key={spec}
              onClick={() =>
                speciality === spec
                  ? navigate("/doctors")
                  : navigate(`/doctors/${spec}`)
              }
              className={`w-[94vw] sm:w-48 pl-3 py-2 pr-4 border border-slate-300 dark:border-slate-700 rounded-lg transition-all cursor-pointer ${
                speciality === spec
                  ? "bg-primary/15 text-primary border-primary font-semibold"
                  : "hover:border-primary"
              }`}
            >
              {spec}
            </p>
          ))}
        </div>

        <div className="w-full grid grid-cols-auto gap-4 gap-y-6">
          {filterDoc.map((item) => (
            <div
              key={item._id}
              className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl overflow-hidden cursor-pointer hover:translate-y-[-6px] transition-all duration-300 shadow-sm"
              onClick={() => navigate(`/appointment/${item._id}`)}
            >
              <img
                className="bg-primary/10 w-full h-48 object-cover"
                src={item.image}
                alt={item.name}
              />
              <div className="p-4">
                <div
                  className={`flex items-center gap-2 text-xs font-medium ${
                    item.available ? "text-emerald-500" : "text-slate-400"
                  }`}
                >
                  <span
                    className={`w-2 h-2 ${
                      item.available ? "bg-emerald-500" : "bg-slate-400"
                    } rounded-full`}
                  />
                  <span>{item.available ? "Available" : "Not Available"}</span>
                </div>
                <p className="text-slate-900 dark:text-white text-lg font-semibold mt-1">
                  {item.name}
                </p>
                <p className="text-slate-500 dark:text-slate-400 text-sm">
                  {item.speciality}
                </p>
                <p className="text-xs font-medium text-primary mt-1">
                  Fee: {currencySymbol}
                  {item.fees ?? item.fee}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Doctors;
