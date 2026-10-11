import "@/App.css";
import React from "react";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import SmoothScroll from "@/components/SmoothScroll";
import WhatsAppBubble from "@/components/WhatsAppBubble";
import { Toaster } from "@/components/ui/sonner";
import AppRoutes from "@/routes/AppRoutes";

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
          <AppRoutes />
          <WhatsAppBubble />
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
