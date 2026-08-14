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
  // Do not unconditionally block rendering with the loader. Instead signal to any
  // initial-html overlay (in public/index.html) that the app is ready so that the
  // delayed slow-load screen (if shown) is removed immediately when the app mounts.
  React.useEffect(() => {
    try {
      // signal to the initial loader in index.html
      try { window.__APP_LOADED__ = true; } catch(e) {}
      const el = document.getElementById("initial-loader-overlay");
      if (el && el.parentNode) el.parentNode.removeChild(el);
    } catch (e) {
      // noop
    }
  }, []);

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
