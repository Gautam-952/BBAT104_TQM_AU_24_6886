import React, { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../context/AppContext";

const TopDoctors = () => {
  const { doctors, currencySymbol } = useContext(AppContext);
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center gap-4 my-16 text-slate-900 dark:text-white md:mx-10">
      <h1 className="text-3xl font-medium">Top Doctors to Book</h1>
      <p className="sm:w-1/2 text-center text-sm text-slate-600 dark:text-slate-400">
        Browse live available specialists across ArogyaCare HMS OPD cabins.
      </p>
      <div className="w-full grid grid-cols-auto gap-4 pt-5 gap-y-6 px-3 sm:px-0">
        {doctors.slice(0, 12).map((item) => (
          <div
            key={item._id}
            className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl overflow-hidden cursor-pointer hover:translate-y-[-6px] transition-all duration-300 shadow-sm"
            onClick={() => {
              navigate(`/appointment/${item._id}`);
              scrollTo(0, 0);
            }}
          >
            <img
              className="bg-primary/10 w-full h-48 object-cover"
              src={item.image}
              alt={item.name}
            />
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex items-center gap-2 text-xs font-medium ${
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
                    {item.available !== false ? "Available" : "Not Available"}
                  </span>
                </div>
                {item.cabinCode && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    {item.cabinCode}
                  </span>
                )}
              </div>
              <p className="text-slate-900 dark:text-white text-lg font-semibold mt-1">
                {item.name}
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-sm">
                {item.speciality}
              </p>
              <p className="text-xs font-semibold text-primary mt-1">
                Fee: {currencySymbol}
                {item.fees ?? item.fee ?? 600}
              </p>
            </div>
          </div>
        ))}
      </div>
      <button
        onClick={() => {
          navigate("/doctors");
          scrollTo(0, 0);
        }}
        className="bg-primary/10 text-primary font-medium px-10 py-2.5 rounded-full mt-8 hover:bg-primary hover:text-white transition-colors"
      >
        View All Doctors
      </button>
    </div>
  );
};

export default TopDoctors;
