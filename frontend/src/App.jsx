import "@/App.css";
import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Outlet, Navigate } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import SmoothScroll from "@/components/SmoothScroll";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LoadingScreen from "@/components/LoadingScreen";
import ProtectedRoute from "@/components/ProtectedRoute";
import WhatsAppBubble from "@/components/WhatsAppBubble";
import { Toaster } from "@/components/ui/sonner";
import { ADMIN_LOGIN_PATH } from "@/config/site";

import Home from "@/pages/Home";
import ServicesPage from "@/pages/ServicesPage";
import HowItWorksPage from "@/pages/HowItWorksPage";
import WhoWeServePage from "@/pages/WhoWeServePage";
import WhyChooseUsPage from "@/pages/WhyChooseUsPage";
import BookAssessment from "@/pages/BookAssessment";
import AdminLogin from "@/pages/AdminLogin";
import ClientDashboard from "@/pages/ClientDashboard";
import AdminDashboard from "@/pages/AdminDashboard";

// Marketing layout with fixed navbar + footer
function MarketingLayout() {
  return (
    <>
      <Navbar />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function App() {
  const [showLoader, setShowLoader] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowLoader(false);
    }, 2400);

    return () => window.clearTimeout(timer);
  }, []);

  if (showLoader) {
    return <LoadingScreen />;
  }

  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <SmoothScroll />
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

            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/admin/login" element={<Navigate to={ADMIN_LOGIN_PATH} replace />} />
            <Route path={ADMIN_LOGIN_PATH} element={<AdminLogin />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute role="client">
                  <ClientDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute role="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
          </Routes>
          <WhatsAppBubble />
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
