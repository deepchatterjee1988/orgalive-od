import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import HSODashboard from "./pages/HSODashboard";
import PODDashboard from "./pages/PODDashboard";
import SupervisorDashboard from "./pages/SupervisorDashboard";
import ManagerDashboard from "./pages/ManagerDashboard";
import SurveyForm from "./pages/SurveyForm";
import BookingForm from "./pages/BookingForm";
import MySurveys from "./pages/MySurveys";
import MyBookings from "./pages/MyBookings";
import UserManagement from "./pages/UserManagement";
import Reports from "./pages/Reports";
import "@/App.css";

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

const RoleBasedRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  switch (user.role) {
    case "hso":
      return <Navigate to="/hso" replace />;
    case "pod":
      return <Navigate to="/pod" replace />;
    case "supervisor":
      return <Navigate to="/supervisor" replace />;
    case "manager":
      return <Navigate to="/manager" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<RoleBasedRedirect />} />
          
          {/* HSO Routes */}
          <Route
            path="/hso"
            element={
              <ProtectedRoute allowedRoles={["hso"]}>
                <HSODashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hso/survey"
            element={
              <ProtectedRoute allowedRoles={["hso", "pod"]}>
                <SurveyForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hso/booking"
            element={
              <ProtectedRoute allowedRoles={["hso", "pod"]}>
                <BookingForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hso/my-surveys"
            element={
              <ProtectedRoute allowedRoles={["hso", "pod"]}>
                <MySurveys />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hso/my-bookings"
            element={
              <ProtectedRoute allowedRoles={["hso", "pod"]}>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          
          {/* POD Routes */}
          <Route
            path="/pod"
            element={
              <ProtectedRoute allowedRoles={["pod"]}>
                <PODDashboard />
              </ProtectedRoute>
            }
          />
          
          {/* Supervisor Routes */}
          <Route
            path="/supervisor"
            element={
              <ProtectedRoute allowedRoles={["supervisor"]}>
                <SupervisorDashboard />
              </ProtectedRoute>
            }
          />
          
          {/* Manager Routes */}
          <Route
            path="/manager"
            element={
              <ProtectedRoute allowedRoles={["manager"]}>
                <ManagerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/users"
            element={
              <ProtectedRoute allowedRoles={["manager", "supervisor"]}>
                <UserManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/reports"
            element={
              <ProtectedRoute allowedRoles={["manager", "supervisor"]}>
                <Reports />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors />
    </AuthProvider>
  );
}

export default App;
