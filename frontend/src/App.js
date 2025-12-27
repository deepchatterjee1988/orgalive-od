import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import HSODashboard from "./pages/HSODashboard";
import PODDashboard from "./pages/PODDashboard";
import SupervisorDashboard from "./pages/SupervisorDashboard";
import ManagerDashboard from "./pages/ManagerDashboard";
import SuperAdminDashboard from "./pages/SuperAdminDashboard";
import SurveyForm from "./pages/SurveyForm";
// import BookingForm from "./pages/BookingForm"; // Hidden
import MySurveys from "./pages/MySurveys";
// import MyBookings from "./pages/MyBookings"; // Hidden
import FollowUps from "./pages/FollowUps";
import UserManagement from "./pages/UserManagement";
import ProductMaster from "./pages/ProductMaster";
import Reports from "./pages/Reports";
import OffersPage from "./pages/OffersPage";
import TrainingPage from "./pages/TrainingPage";
import PerformersPage from "./pages/PerformersPage";
import TeamTreePage from "./pages/TeamTreePage";
import PointManagement from "./pages/PointManagement";
import SupportPage from "./pages/SupportPage";
import AdminSupportInbox from "./pages/AdminSupportInbox";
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
    case "super_admin":
      return <Navigate to="/admin" replace />;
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
          <Route path="/hso" element={<ProtectedRoute allowedRoles={["hso"]}><HSODashboard /></ProtectedRoute>} />
          <Route path="/hso/survey" element={<ProtectedRoute allowedRoles={["hso", "pod", "super_admin"]}><SurveyForm /></ProtectedRoute>} />
          {/* Booking route hidden */}
          <Route path="/hso/my-surveys" element={<ProtectedRoute allowedRoles={["hso", "pod", "super_admin"]}><MySurveys /></ProtectedRoute>} />
          {/* MyBookings route hidden */}
          <Route path="/hso/follow-ups" element={<ProtectedRoute allowedRoles={["hso", "pod", "supervisor", "super_admin"]}><FollowUps /></ProtectedRoute>} />
          
          {/* POD Routes */}
          <Route path="/pod" element={<ProtectedRoute allowedRoles={["pod"]}><PODDashboard /></ProtectedRoute>} />
          
          {/* Supervisor Routes */}
          <Route path="/supervisor" element={<ProtectedRoute allowedRoles={["supervisor"]}><SupervisorDashboard /></ProtectedRoute>} />
          
          {/* Manager Routes */}
          <Route path="/manager" element={<ProtectedRoute allowedRoles={["manager"]}><ManagerDashboard /></ProtectedRoute>} />
          
          {/* Super Admin Routes */}
          <Route path="/admin" element={<ProtectedRoute allowedRoles={["super_admin"]}><SuperAdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute allowedRoles={["super_admin"]}><UserManagement /></ProtectedRoute>} />
          <Route path="/admin/products" element={<ProtectedRoute allowedRoles={["super_admin"]}><ProductMaster /></ProtectedRoute>} />
          <Route path="/admin/points" element={<ProtectedRoute allowedRoles={["super_admin"]}><PointManagement /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={["supervisor", "manager", "super_admin"]}><Reports /></ProtectedRoute>} />
          <Route path="/admin/support" element={<ProtectedRoute allowedRoles={["super_admin"]}><AdminSupportInbox /></ProtectedRoute>} />
          
          {/* Common Routes */}
          <Route path="/team-tree" element={<ProtectedRoute allowedRoles={["pod", "supervisor", "manager", "super_admin"]}><TeamTreePage /></ProtectedRoute>} />
          <Route path="/offers" element={<ProtectedRoute allowedRoles={["hso", "pod", "supervisor", "manager", "super_admin"]}><OffersPage /></ProtectedRoute>} />
          <Route path="/training" element={<ProtectedRoute allowedRoles={["hso", "pod", "supervisor", "manager", "super_admin"]}><TrainingPage /></ProtectedRoute>} />
          <Route path="/performers" element={<ProtectedRoute allowedRoles={["hso", "pod", "supervisor", "manager", "super_admin"]}><PerformersPage /></ProtectedRoute>} />
          <Route path="/support" element={<ProtectedRoute allowedRoles={["hso", "pod", "supervisor", "manager"]}><SupportPage /></ProtectedRoute>} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors />
    </AuthProvider>
  );
}

export default App;
