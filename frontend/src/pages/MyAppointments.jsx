import React, { useContext, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AppContext } from "../context/AppContext.jsx";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import api from "../api/axiosClient.js";

const MyAppointments = () => {
  const { token, userData, getDoctorsData, currencySymbol } =
    useContext(AppContext);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const navigate = useNavigate();

  const months = [
    "",
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const slotDateFormat = (slotDate) => {
    if (!slotDate) return "";
    const dateArray = slotDate.split("_");
    return `${dateArray[0]} ${months[Number(dateArray[1])] || ""} ${dateArray[2]}`;
  };

  const getUsersAppointments = async () => {
    try {
      const { data } = await api.get("/api/appointments/my", {
        params: {
          ...(statusFilter !== "All" ? { status: statusFilter } : {}),
          ...(search ? { search } : {}),
        },
      });
      if (data.success) {
        setAppointments(data.appointments);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const cancelAppointment = async (appointmentId) => {
    try {
      const { data } = await api.patch(
        `/api/appointments/${appointmentId}/cancel`
      );
      if (data.success) {
        toast.success(data.message);
        getUsersAppointments();
        getDoctorsData();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  useEffect(() => {
    if (token && userData) {
      getUsersAppointments();
      getDoctorsData();
    }
  }, [token, userData, search, statusFilter]);

  return (
    <div className="space-y-4 pb-10">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Patient Appointments {userData?.uhid ? `· ${userData.uhid}` : ""}
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            My Appointments
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, speciality..."
              className="pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="All">All Visits</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {appointments.length !== 0 ? (
          appointments.map((item) => (
            <div
              className="flex flex-col sm:flex-row gap-4 sm:gap-6 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              key={item._id}
            >
              <div>
                <img
                  className="w-28 h-28 object-cover rounded-lg bg-primary/10"
                  src={item.docData?.image}
                  alt={item.docData?.name}
                />
              </div>
              <div className="flex-1 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {item.docData?.name}
                </p>
                <p className="text-primary font-medium">
                  {item.docData?.speciality}
                </p>
                <p className="text-xs text-slate-500">
                  {item.docData?.address?.line1} · {item.docData?.address?.line2}
                </p>
                <p className="text-sm pt-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Date & Time:
                  </span>{" "}
                  {slotDateFormat(item.slotDate)} | {item.slotTime}
                </p>
                <p className="text-xs font-semibold">
                  Fee: {currencySymbol}
                  {item.amount}
                </p>
              </div>
              <div className="flex flex-col gap-2 justify-center sm:min-w-44">
                {!item.cancelled && !item.isCompleted && (
                  <span
                    className={`py-1.5 px-3 text-center border rounded-lg text-xs font-semibold ${
                      item.payment
                        ? "border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-amber-300 text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300"
                    }`}
                  >
                    {item.payment ? "Paid" : "Payment Pending"}
                  </span>
                )}
                {!item.cancelled && !item.isCompleted && (
                  <button
                    type="button"
                    onClick={() => cancelAppointment(item._id)}
                    className="text-sm text-rose-600 dark:text-rose-300 text-center py-2 px-4 border border-rose-300 dark:border-rose-700 rounded-lg hover:bg-rose-600 hover:text-white transition"
                  >
                    Cancel Appointment
                  </button>
                )}
                {item.cancelled && (
                  <span className="py-2 px-3 text-center border border-rose-300 rounded-lg text-rose-600 text-xs font-semibold">
                    Appointment Cancelled
                  </span>
                )}
                {item.isCompleted && (
                  <span className="py-2 px-3 text-center border border-emerald-300 rounded-lg text-emerald-600 text-xs font-semibold">
                    Appointment Completed
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <p className="text-lg text-slate-600 dark:text-slate-300">
              No appointments found.
            </p>
            <button
              type="button"
              className="mt-4 py-2.5 px-6 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90"
              onClick={() => navigate("/doctors")}
            >
              Book Appointment
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyAppointments;
