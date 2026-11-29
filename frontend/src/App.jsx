import React, { useContext } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Doctors from "./pages/Doctors.jsx";
import MyAppointments from "./pages/MyAppointments.jsx";
import MyProfile from "./pages/MyProfile.jsx";
import Login from "./pages/Login.jsx";
import Contact from "./pages/Contact.jsx";
import Appointments from "./pages/Appointments.jsx";
import DashboardWorkspace from "./pages/staff/DashboardWorkspace.jsx";
import CalendarView from "./pages/staff/CalendarView.jsx";
import ConsultationsWorkspace from "./pages/staff/ConsultationsWorkspace.jsx";
import BillingWorkspace from "./pages/staff/BillingWorkspace.jsx";
import UsersManagement from "./pages/staff/UsersManagement.jsx";
import PatientsWorkspace from "./pages/staff/PatientsWorkspace.jsx";
import AppointmentsWorkspace from "./pages/staff/AppointmentsWorkspace.jsx";
import DoctorsManagement from "./pages/staff/DoctorsManagement.jsx";
import FacilitiesWorkspace from "./pages/staff/FacilitiesWorkspace.jsx";
import AuditLogsWorkspace from "./pages/staff/AuditLogsWorkspace.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AppContext } from "./context/AppContext.jsx";
import { ROLE_HOME } from "./utils/roleRoutes.js";

const ProtectedRoute = ({ allowedRoles, children }) => {
  const { token, userData } = useContext(AppContext);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  if (!userData) {
    return (
      <div className="py-16 text-center text-slate-500">
        Verifying session...
      </div>
    );
  }
  if (allowedRoles && !allowedRoles.includes(userData.role)) {
    return (
      <div className="my-12 p-8 max-w-lg mx-auto rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-center">
        <h2 className="text-xl font-bold text-rose-700 dark:text-rose-300">
          403 Forbidden — Role Access Restricted
        </h2>
        <p className="text-sm text-rose-600 dark:text-rose-400 mt-2">
          Your role (<strong>{userData.role}</strong>) is not permitted to access
          this route under Frozen RBAC policy.
        </p>
      </div>
    );
  }
  return children;
};

const RoleRedirect = () => {
  const { token, userData } = useContext(AppContext);
  if (!token || !userData?.role) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[userData.role] || "/patient/dashboard"} replace />;
};

const App = () => {
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden px-4 sm:px-6 lg:px-[3%] xl:px-[6%] transition-colors">
      <ToastContainer position="top-right" autoClose={3000} />
      <Navbar />
      <Routes>
        {/* Public & Unified Entry Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="/doctors/:speciality" element={<Doctors />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />

        {/* Admin Role Routes */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <DashboardWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/appointments"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <AppointmentsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <UsersManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/doctors"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <DoctorsManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/billing"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <BillingWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/calendar"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <CalendarView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/facilities"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <FacilitiesWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <AuditLogsWorkspace />
            </ProtectedRoute>
          }
        />

        {/* Doctor Role Routes */}
        <Route
          path="/doctor/dashboard"
          element={
            <ProtectedRoute allowedRoles={["Doctor"]}>
              <DashboardWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/appointments"
          element={
            <ProtectedRoute allowedRoles={["Doctor"]}>
              <AppointmentsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/consultations"
          element={
            <ProtectedRoute allowedRoles={["Doctor"]}>
              <ConsultationsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/patients"
          element={
            <ProtectedRoute allowedRoles={["Doctor"]}>
              <PatientsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/calendar"
          element={
            <ProtectedRoute allowedRoles={["Doctor"]}>
              <CalendarView />
            </ProtectedRoute>
          }
        />

        {/* Receptionist Role Routes */}
        <Route
          path="/reception/dashboard"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <DashboardWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reception/patients"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <PatientsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reception/appointments"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <AppointmentsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reception/billing"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <BillingWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reception/doctors"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <Doctors />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reception/calendar"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <CalendarView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reception/facilities"
          element={
            <ProtectedRoute allowedRoles={["Receptionist"]}>
              <FacilitiesWorkspace />
            </ProtectedRoute>
          }
        />

        {/* Patient Role Routes */}
        <Route
          path="/patient/dashboard"
          element={
            <ProtectedRoute allowedRoles={["Patient"]}>
              <DashboardWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute allowedRoles={["Patient"]}>
              <MyAppointments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/consultations"
          element={
            <ProtectedRoute allowedRoles={["Patient"]}>
              <ConsultationsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/billing"
          element={
            <ProtectedRoute allowedRoles={["Patient"]}>
              <BillingWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/calendar"
          element={
            <ProtectedRoute allowedRoles={["Patient"]}>
              <CalendarView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-profile"
          element={
            <ProtectedRoute allowedRoles={["Patient", "Admin", "Doctor", "Receptionist"]}>
              <MyProfile />
            </ProtectedRoute>
          }
        />
        <Route path="/appointment/:docId" element={<Appointments />} />

        {/* Legacy / Generic Redirects */}
        <Route path="/dashboard" element={<RoleRedirect />} />
        <Route path="*" element={<RoleRedirect />} />
      </Routes>
      <Footer />
    </div>
  );
};

export default App;
