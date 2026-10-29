const configuredBackendUrl = import.meta.env.VITE_BACKEND_URL?.trim();

// Netlify proxies /api to Render. Keeping browser requests on this origin lets
// the HttpOnly session cookie work for admin and other signed-in workspaces.
const localPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const backendUrl = (import.meta.env.PROD && !localPreview
  ? window.location.origin
  : configuredBackendUrl || "http://localhost:8000").replace(/\/$/, "");

export const clientConfig = Object.freeze({ backendUrl });
