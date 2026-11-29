import React, { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppContext } from "../context/AppContext.jsx";
import { assets } from "../assets/assets.js";
import RelatedDoctors from "../components/RelatedDoctors.jsx";
import { toast } from "react-toastify";
import { Loader2 } from "lucide-react";
import api from "../api/axiosClient.js";

const Appointments = () => {
  const [docInfo, setDocInfo] = useState(null);
  const [isBooking, setIsBooking] = useState(false);
  const [liveBookedByDate, setLiveBookedByDate] = useState({});
  const { docId } = useParams();
  const navigate = useNavigate();
  const { doctors, currencySymbol, token, getDoctorsData } =
    useContext(AppContext);
  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const [docSlots, setDocSlots] = useState([]);
  const [slotIndex, setSlotIndex] = useState(0);
  const [slotTime, setSlotTime] = useState("");

  const fetchDocInfo = async () => {
    const doctorInfo = doctors.find((doc) => doc._id === docId);
    if (doctorInfo) {
      setDocInfo(doctorInfo);
      return;
    }
    if (docId) {
      try {
        const { data } = await api.get(`/api/doctors/${docId}`);
        if (data.success && data.doctor) {
          setDocInfo(data.doctor);
          return;
        }
      } catch {
        // leave null
      }
    }
    setDocInfo(null);
  };

  const fetchLiveBookedSlots = async () => {
    if (!docId) return;
    try {
      const { data } = await api.get("/api/appointments/booked-slots", {
        params: { doctorId: docId },
      });
      if (data.success) {
        setLiveBookedByDate(data.bookedByDate || {});
      }
    } catch {
      // fallback to docInfo.slots_booked
    }
  };

  const getAvailableSlots = () => {
    if (!docInfo) return;
    const allDays = [];
    const now = new Date();
    const today = new Date();
    if (today.getHours() >= 20) {
      today.setDate(today.getDate() + 1);
      today.setHours(10, 0, 0, 0);
    }

    for (let i = 0; i < 14; i++) {
      const currentDate = new Date(today);
      currentDate.setDate(today.getDate() + i);
      currentDate.setHours(10, 0, 0, 0);

      const endTime = new Date(currentDate);
      endTime.setHours(20, 30, 0, 0);

      const day = currentDate.getDate();
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();
      const slotDate = `${day}_${month}_${year}`;

      const bookedSet = new Set([
        ...(docInfo.slots_booked?.[slotDate] || []),
        ...(liveBookedByDate?.[slotDate] || []),
      ]);

      const timeSlots = [];
      while (currentDate <= endTime) {
        const formattedTime = currentDate.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        });
        const isPast = currentDate <= now;
        const isBooked = bookedSet.has(formattedTime);

        timeSlots.push({
          datetime: new Date(currentDate),
          time: formattedTime,
          isBooked,
          isPast,
        });

        currentDate.setMinutes(currentDate.getMinutes() + 30);
      }
      allDays.push(timeSlots);
    }
    setDocSlots(allDays);
  };

  const bookAppointment = async () => {
    try {
      if (!token) {
        toast.warn("Login to book Appointment");
        return navigate("/login");
      }
      if (!slotTime) {
        toast.warn("Please select an available time slot");
        return;
      }

      setIsBooking(true);
      const date = docSlots[slotIndex][0].datetime;
      const slotDate = `${date.getDate()}_${date.getMonth() + 1}_${date.getFullYear()}`;

      const { data } = await api.post("/api/appointments", {
        docId,
        slotDate,
        slotTime,
      });

      if (data.success) {
        toast.success(data.message);
        await Promise.all([getDoctorsData(), fetchLiveBookedSlots()]);
        navigate("/my-appointments");
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setIsBooking(false);
    }
  };

  useEffect(() => {
    getDoctorsData();
  }, [getDoctorsData]);

  useEffect(() => {
    fetchDocInfo();
  }, [doctors, docId]);

  useEffect(() => {
    fetchLiveBookedSlots();
  }, [docId]);

  useEffect(() => {
    getAvailableSlots();
  }, [docInfo, liveBookedByDate]);

  return (
    docInfo && (
      <div className="pb-10">
        {/* Doctor Details */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div>
            <img
              className="bg-primary/15 w-full sm:max-w-72 rounded-lg"
              src={docInfo.image}
              alt={docInfo.name}
            />
          </div>

          <div className="flex-1 border border-slate-200 dark:border-slate-700 rounded-xl p-8 py-7 bg-white dark:bg-slate-900 mx-2 sm:mx-0 mt-[-80px] sm:mt-0">
            <p className="flex items-center gap-2 text-2xl font-semibold text-slate-900 dark:text-white">
              {docInfo.name}
              <img className="w-5" src={assets.verified_icon} alt="" />
            </p>
            <div className="flex items-center gap-2 text-base mt-1 text-slate-600 dark:text-slate-300">
              <p>
                {docInfo.degree} - {docInfo.speciality}
              </p>
              <span className="py-0.5 px-2.5 border border-slate-300 dark:border-slate-700 text-xs rounded-full">
                {docInfo.experience}
              </span>
            </div>

            <div>
              <p className="flex items-center gap-1 text-base font-medium text-slate-900 dark:text-white mt-3">
                About <img src={assets.info_icon} alt="" />
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-[700px] mt-1">
                {docInfo.about}
              </p>
            </div>

            <p className="text-slate-600 dark:text-slate-300 font-medium mt-4">
              Estimated Consultation Fee:{" "}
              <span className="text-primary font-bold">
                {currencySymbol}
                {docInfo.fees ?? docInfo.fee}
              </span>
              {docInfo.cabinCode && (
                <span className="ml-3 text-xs font-mono px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  Doctor Cabin: {docInfo.cabinCode}
                </span>
              )}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Final itemized bill (Doctor Fee + Prescribed Medicines + 5% GST) is generated by Reception after consultation.
            </p>
          </div>
        </div>

        {/* Interactive Slot Calendar (Available vs Booked/Past) */}
        <div className="sm:ml-72 sm:pl-4 mt-6 font-medium text-slate-700 dark:text-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base font-semibold">
              Select Date & Time Slot (Live Availability)
            </p>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1 text-rose-500">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block" />
                Booked
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />
                Past
              </span>
            </div>
          </div>

          <div className="flex gap-3 items-center w-full overflow-x-scroll mt-4">
            {docSlots.length > 0 &&
              docSlots.map((item, index) => (
                <div
                  className={`text-center py-5 min-w-16 rounded-2xl cursor-pointer transition ${
                    slotIndex === index
                      ? "bg-primary text-white shadow-sm"
                      : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-primary"
                  }`}
                  onClick={() => {
                    setSlotIndex(index);
                    setSlotTime("");
                  }}
                  key={index}
                >
                  {item.length > 0 && (
                    <>
                      <p className="text-xs">
                        {daysOfWeek[item[0].datetime.getDay()]}
                      </p>
                      <p className="text-base font-bold">
                        {item[0].datetime.getDate()}
                      </p>
                    </>
                  )}
                </div>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full mt-4">
            {docSlots.length > 0 &&
              docSlots[slotIndex]?.map((item, index) => {
                const disabled = item.isBooked || item.isPast;
                return (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => !disabled && setSlotTime(item.time)}
                    className={`text-xs font-medium px-4 py-2 rounded-full transition ${
                      item.isBooked
                        ? "bg-rose-50 dark:bg-rose-950/40 text-rose-400 border border-rose-200 dark:border-rose-800 cursor-not-allowed line-through"
                        : item.isPast
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700 cursor-not-allowed"
                        : item.time === slotTime
                        ? "bg-primary text-white cursor-pointer shadow-sm"
                        : "text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 cursor-pointer hover:border-primary"
                    }`}
                    key={index}
                  >
                    {item.time.toLowerCase()}
                    {item.isBooked ? " (Booked)" : item.isPast ? " (Past)" : ""}
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={bookAppointment}
            disabled={isBooking || !slotTime}
            className="bg-primary text-white text-sm font-medium px-10 py-3 rounded-full my-6 flex items-center gap-2 disabled:opacity-60 hover:opacity-90 transition"
          >
            {isBooking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Booking...
              </>
            ) : (
              "Book Appointment"
            )}
          </button>
        </div>

        <RelatedDoctors docId={docId} speciality={docInfo.speciality} />
      </div>
    )
  );
};

export default Appointments;
