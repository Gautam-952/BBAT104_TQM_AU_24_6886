import React, { useContext } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AppContext } from "./context/AppContext.jsx";
import Login from "./pages/Login.jsx";
import Navbar from "./components/Navbar.jsx";
import Sidebar from "./components/Sidebar.jsx";
import AllAppointments from "./pages/Admin/AllAppointments.jsx";
import AddDoctor from "./pages/Admin/AddDoctor.jsx";
import DoctorsList from "./pages/Admin/DoctorsList.jsx";
import DoctorAppointments from "./pages/Doctor/DoctorAppointments.jsx";
import DoctorProfile from "./pages/Doctor/DoctorProfile.jsx";
import DashboardWorkspace from "./pages/DashboardWorkspace.jsx";
import CalendarView from "./pages/CalendarView.jsx";
import ConsultationsWorkspace from "./pages/ConsultationsWorkspace.jsx";
import BillingWorkspace from "./pages/BillingWorkspace.jsx";
import UsersManagement from "./pages/UsersManagement.jsx";
import PatientsWorkspace from "./pages/PatientsWorkspace.jsx";
import AppointmentsWorkspace from "./pages/AppointmentsWorkspace.jsx";

const RoleGuard = ({ allowedRoles, children }) => {
  const { userData } = useContext(AppContext);
  if (!userData) return null;
  if (allowedRoles && !allowedRoles.includes(userData.role)) {
    return (
      <div className="m-8 p-6 max-w-lg rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30">
        <h2 className="text-lg font-bold text-rose-700 dark:text-rose-300">
          403 Forbidden — Access Denied
        </h2>
        <p className="text-sm text-rose-600 dark:text-rose-400 mt-1">
          Role <strong>{userData.role}</strong> cannot access this endpoint/view.
        </p>
      </div>
    );
  }
  return children;
};

const App = () => {
  const { token, userData } = useContext(AppContext);

  if (!token || !userData) {
    return (
      <>
        <ToastContainer position="top-right" autoClose={3000} />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Login />} />
        </Routes>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FD] dark:bg-slate-950 transition-colors">
      <ToastContainer position="top-right" autoClose={3000} />
      <Navbar />
      <div className="flex items-start">
        <Sidebar />
        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          <Routes>
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/" element={<DashboardWorkspace />} />
            <Route path="/calendar" element={<CalendarView />} />
            <Route
              path="/workspace/appointments"
              element={<AppointmentsWorkspace />}
            />

            {/* Admin Routes */}
            <Route
              path="/all-appointments"
              element={
                <RoleGuard allowedRoles={["Admin"]}>
                  <AllAppointments />
                </RoleGuard>
              }
            />
            <Route
              path="/add-doctor"
              element={
                <RoleGuard allowedRoles={["Admin"]}>
                  <AddDoctor />
                </RoleGuard>
              }
            />
            <Route
              path="/doctors-list"
              element={
                <RoleGuard allowedRoles={["Admin"]}>
                  <DoctorsList />
                </RoleGuard>
              }
            />
            <Route
              path="/users"
              element={
                <RoleGuard allowedRoles={["Admin"]}>
                  <UsersManagement />
                </RoleGuard>
              }
            />

            {/* Doctor Routes */}
            <Route
              path="/doctor"
              element={
                <RoleGuard allowedRoles={["Doctor"]}>
                  <DashboardWorkspace />
                </RoleGuard>
              }
            />
            <Route
              path="/doctor/appointments"
              element={
                <RoleGuard allowedRoles={["Doctor"]}>
                  <DoctorAppointments />
                </RoleGuard>
              }
            />
            <Route
              path="/doctor/profile"
              element={
                <RoleGuard allowedRoles={["Doctor"]}>
                  <DoctorProfile />
                </RoleGuard>
              }
            />

            {/* Shared RBAC-Protected Workspaces */}
            <Route
              path="/consultations"
              element={
                <RoleGuard allowedRoles={["Doctor", "Patient"]}>
                  <ConsultationsWorkspace />
                </RoleGuard>
              }
            />
            <Route
              path="/billing"
              element={
                <RoleGuard allowedRoles={["Admin", "Receptionist", "Patient"]}>
                  <BillingWorkspace />
                </RoleGuard>
              }
            />
            <Route
              path="/patients"
              element={
                <RoleGuard allowedRoles={["Admin", "Receptionist", "Doctor"]}>
                  <PatientsWorkspace />
                </RoleGuard>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default App;
