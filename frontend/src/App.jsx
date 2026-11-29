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
import DashboardWorkspace from "./pages/DashboardWorkspace.jsx";
import CalendarView from "./pages/CalendarView.jsx";
import ConsultationsWorkspace from "./pages/ConsultationsWorkspace.jsx";
import BillingWorkspace from "./pages/BillingWorkspace.jsx";
import UsersManagement from "./pages/UsersManagement.jsx";
import PatientsWorkspace from "./pages/PatientsWorkspace.jsx";
import AppointmentsWorkspace from "./pages/AppointmentsWorkspace.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AppContext } from "./context/AppContext.jsx";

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

const App = () => {
  return (
    <div className="min-h-screen mx-4 sm:mx-[8%] transition-colors">
      <ToastContainer position="top-right" autoClose={3000} />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="/doctors/:speciality" element={<Doctors />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />

        {/* Authenticated Role Workspaces + 5 Q03 Usability Features */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Doctor", "Receptionist", "Patient"]}>
              <DashboardWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/calendar"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Doctor", "Receptionist", "Patient"]}>
              <CalendarView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/workspace/appointments"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Doctor", "Receptionist", "Patient"]}>
              <AppointmentsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/consultations"
          element={
            <ProtectedRoute allowedRoles={["Doctor", "Patient"]}>
              <ConsultationsWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/billing"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Receptionist", "Patient"]}>
              <BillingWorkspace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={["Admin"]}>
              <UsersManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patients"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Receptionist", "Doctor"]}>
              <PatientsWorkspace />
            </ProtectedRoute>
          }
        />

        {/* Patient Portal Routes */}
        <Route
          path="/my-profile"
          element={
            <ProtectedRoute allowedRoles={["Patient", "Admin", "Doctor", "Receptionist"]}>
              <MyProfile />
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
          path="/appointment/:docId"
          element={
            <ProtectedRoute allowedRoles={["Patient", "Receptionist", "Admin"]}>
              <Appointments />
            </ProtectedRoute>
          }
        />
      </Routes>
      <Footer />
    </div>
  );
};

export default App;
