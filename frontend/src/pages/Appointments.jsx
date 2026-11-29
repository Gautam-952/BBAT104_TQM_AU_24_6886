import React, { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppContext } from "../context/AppContext.jsx";
import { assets } from "../assets/assets.js";
import RelatedDoctors from "../components/RelatedDoctors.jsx";
import { toast } from "react-toastify";
import { CheckCircle2, Loader2, Mail, Phone, ShieldCheck, X } from "lucide-react";
import api from "../api/axiosClient.js";
import {
  validateName,
  validatePhone,
  normalizePhone,
} from "../utils/validators.js";

const Appointments = () => {
  const [docInfo, setDocInfo] = useState(null);
  const [isBooking, setIsBooking] = useState(false);
  const [liveBookedByDate, setLiveBookedByDate] = useState({});
  const { docId } = useParams();
  const navigate = useNavigate();
  const {
    doctors,
    currencySymbol,
    token,
    getDoctorsData,
    refreshHospitalData,
    setAuthSession,
  } = useContext(AppContext);
  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const [docSlots, setDocSlots] = useState([]);
  const [slotIndex, setSlotIndex] = useState(0);
  const [slotTime, setSlotTime] = useState("");

  // Guest Booking Form Fields (shown only when visitor is NOT logged in)
  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [guestConfirmation, setGuestConfirmation] = useState(null);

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

  const bookAppointment = async (e) => {
    if (e) e.preventDefault();
    try {
      if (!slotTime) {
        toast.warn("Please select an available time slot");
        return;
      }

      const date = docSlots[slotIndex][0].datetime;
      const slotDate = `${date.getDate()}_${date.getMonth() + 1}_${date.getFullYear()}`;

      if (!token) {
        const nErr = validateName(patientName);
        const pErr = validatePhone(phone, { required: true });
        setNameError(nErr);
        setPhoneError(pErr);
        if (nErr || pErr) {
          toast.error(nErr || pErr);
          return;
        }
        if (!email.trim()) {
          toast.error("Please enter your email address");
          return;
        }

        setIsBooking(true);
        const { data } = await api.post("/api/appointments/public-book", {
          doctorId: docId,
          slotDate,
          slotTime,
          patientName: patientName.trim(),
          phone: normalizePhone(phone),
          email: email.trim(),
        });

        if (data.success) {
          toast.success(data.message);
          setSlotTime("");
          setGuestConfirmation(data);
          await Promise.all([refreshHospitalData(), fetchLiveBookedSlots()]);
        } else {
          toast.error(data.message);
        }
        return;
      }

      setIsBooking(true);
      const { data } = await api.post("/api/appointments", {
        docId,
        slotDate,
        slotTime,
      });

      if (data.success) {
        toast.success(data.message);
        await Promise.all([refreshHospitalData(), fetchLiveBookedSlots()]);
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

  const handleOpenPatientPortal = () => {
    if (guestConfirmation?.token && guestConfirmation?.user) {
      setAuthSession(guestConfirmation.token, guestConfirmation.user);
      setGuestConfirmation(null);
      navigate("/my-appointments");
    } else {
      setGuestConfirmation(null);
      navigate("/login");
    }
  };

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
              Final itemized bill (Doctor Fee + Prescribed Medicines + 5% GST)
              is generated by Reception after consultation.
            </p>
          </div>
        </div>

        {/* Interactive Slot Calendar (Available vs Booked/Past) */}
        <div className="sm:ml-72 sm:pl-4 mt-6 font-medium text-slate-700 dark:text-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base font-semibold">
              Select Date &amp; Time Slot (Live Availability)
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
                    {item.isBooked
                      ? " (Booked)"
                      : item.isPast
                      ? " (Past)"
                      : ""}
                  </button>
                );
              })}
          </div>

          {/* Guest Quick Booking Form (when unauthenticated and slot selected) */}
          {!token ? (
            <form
              onSubmit={bookAppointment}
              className="mt-6 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-4 max-w-2xl shadow-sm"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Guest Patient Details (No Pre-Login Required)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {slotTime
                    ? `Selected Slot: ${slotTime} — enter your details below to receive your UHID & confirmation.`
                    : "Select an available time slot above, then enter your contact details."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={(e) => {
                      setPatientName(e.target.value);
                      setNameError(validateName(e.target.value));
                    }}
                    placeholder="e.g. Ananya Sharma"
                    required
                    className={`mt-1 w-full p-2 text-sm rounded-lg border bg-white dark:bg-slate-800 outline-primary ${
                      nameError
                        ? "border-rose-500"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  />
                  {nameError && (
                    <p className="text-[11px] text-rose-500 mt-1">
                      {nameError}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    10-Digit Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setPhoneError(
                        validatePhone(e.target.value, { required: true })
                      );
                    }}
                    placeholder="e.g. 9876543210"
                    required
                    className={`mt-1 w-full p-2 text-sm rounded-lg border bg-white dark:bg-slate-800 outline-primary ${
                      phoneError
                        ? "border-rose-500"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  />
                  {phoneError && (
                    <p className="text-[11px] text-rose-500 mt-1">
                      {phoneError}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. ananya@example.com"
                    required
                    className="mt-1 w-full p-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 outline-primary"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isBooking || !slotTime}
                className="bg-primary text-white text-sm font-medium px-8 py-2.5 rounded-full flex items-center gap-2 disabled:opacity-60 hover:opacity-90 transition"
              >
                {isBooking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Confirming...
                  </>
                ) : (
                  "Confirm Appointment"
                )}
              </button>
            </form>
          ) : (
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
          )}
        </div>

        <RelatedDoctors docId={docId} speciality={docInfo.speciality} />

        {/* On-Screen Simulated SMS / Email Confirmation Modal */}
        {guestConfirmation && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Appointment Confirmed
                    </h2>
                    <p className="text-xs text-slate-500">
                      ArogyaCare HMS · Instant OPD Booking
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuestConfirmation(null)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                  aria-label="Close confirmation"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs">
                <div>
                  <span className="text-slate-500">Appointment ID</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                    {guestConfirmation.appointment?._id}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Assigned UHID</span>
                  <p className="font-mono font-bold text-primary">
                    {guestConfirmation.uhid}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Doctor</span>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {guestConfirmation.appointment?.docData?.name}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Cabin No.</span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {guestConfirmation.appointment?.cabinCode || "OPD"}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Date &amp; Time</span>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {(guestConfirmation.appointment?.slotDate || "").replace(
                      /_/g,
                      "/"
                    )}{" "}
                    at {guestConfirmation.appointment?.slotTime}
                  </p>
                </div>
              </div>

              {guestConfirmation.isNewUser ? (
                <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <p>
                      Your account has been automatically created. Your
                      temporary login credentials have been sent via SMS &amp;
                      Email to{" "}
                      <strong>+91 {guestConfirmation.phone}</strong> /{" "}
                      <strong>{guestConfirmation.email}</strong>:
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                      <div>
                        <span className="text-slate-400 block">
                          Login Email
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {guestConfirmation.email}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                      <div>
                        <span className="text-slate-400 block">
                          Temporary Password
                        </span>
                        <span className="font-mono font-bold text-primary">
                          {guestConfirmation.tempPassword}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
                  This appointment has been linked to your existing patient
                  profile (<strong>{guestConfirmation.uhid}</strong>). Please
                  log in with your existing credentials to view your appointment
                  timeline.
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGuestConfirmation(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Close
                </button>
                {guestConfirmation.isNewUser ? (
                  <button
                    type="button"
                    onClick={handleOpenPatientPortal}
                    className="px-5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90"
                  >
                    Open My Patient Portal
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setGuestConfirmation(null);
                      navigate("/login");
                    }}
                    className="px-5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90"
                  >
                    Login to View Appointment
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  );
};

export default Appointments;
