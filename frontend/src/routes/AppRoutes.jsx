import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import WhatsAppBubble from "@/components/WhatsAppBubble";
import ProtectedRoute from "@/components/ProtectedRoute";
import { ADMIN_LOGIN_PATH } from "@/config/site";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminLogin from "@/pages/AdminLogin";
import BookAssessment from "@/pages/BookAssessment";
import ClientDashboard from "@/pages/ClientDashboard";
import CorporateLogin from "@/pages/CorporateLogin";
import CorporatePortal from "@/pages/CorporatePortal";
import Home from "@/pages/Home";
import HowItWorksPage from "@/pages/HowItWorksPage";
import OperationsPortal, { OperationsLogin } from "@/pages/OperationsPortal";
import ServicesPage from "@/pages/ServicesPage";
import TenantActivation from "@/pages/TenantActivation";
import TenantLogin from "@/pages/TenantLogin";
import TenantPortal from "@/pages/TenantPortal";
import WhoWeServePage from "@/pages/WhoWeServePage";
import WhyChooseUsPage from "@/pages/WhyChooseUsPage";

function MarketingLayout() {
  return (
    <>
      <Navbar />
      <main><Outlet /></main>
      <Footer />
      <WhatsAppBubble />
    </>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MarketingLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/who-we-serve" element={<WhoWeServePage />} />
        <Route path="/why-choose" element={<Navigate to="/why-choose-us" replace />} />
        <Route path="/why-choose-us" element={<WhyChooseUsPage />} />
        <Route path="/book" element={<BookAssessment />} />
      </Route>

      <Route path="/login" element={<CorporateLogin />} />
      <Route path="/corporate/login" element={<CorporateLogin />} />
      <Route path="/tenant/login" element={<TenantLogin />} />
      <Route path="/tenant/activate/:token" element={<TenantActivation />} />
      <Route path="/partner/login" element={<OperationsLogin partner />} />
      <Route path="/property-admin/login" element={<OperationsLogin />} />
      <Route path="/admin/login" element={<Navigate to={ADMIN_LOGIN_PATH} replace />} />
      <Route path={ADMIN_LOGIN_PATH} element={<AdminLogin />} />

      <Route path="/dashboard" element={<ProtectedRoute role="client"><ClientDashboard /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard view="overview" /></ProtectedRoute>} />
      <Route path="/admin/bookings" element={<ProtectedRoute role="admin"><AdminDashboard view="consultations" /></ProtectedRoute>} />
      <Route path="/admin/operations" element={<ProtectedRoute role="admin"><AdminDashboard view="operations" /></ProtectedRoute>} />
      <Route path="/corporate/*" element={<ProtectedRoute role="corporate"><CorporatePortal /></ProtectedRoute>} />
      <Route path="/tenant" element={<ProtectedRoute role="tenant"><TenantPortal /></ProtectedRoute>} />
      <Route path="/property-admin/operations" element={<ProtectedRoute role="property_admin"><OperationsPortal /></ProtectedRoute>} />
      <Route path="/partner" element={<ProtectedRoute role="partner"><OperationsPortal /></ProtectedRoute>} />
    </Routes>
  );
}
