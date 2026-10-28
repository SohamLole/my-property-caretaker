const configuredBackendUrl = import.meta.env.VITE_BACKEND_URL?.trim();

if (import.meta.env.PROD && (!configuredBackendUrl || !configuredBackendUrl.startsWith("https://"))) {
  throw new Error("Production web builds require an HTTPS VITE_BACKEND_URL.");
}

const backendUrl = (configuredBackendUrl || "http://localhost:8000").replace(/\/$/, "");

export const clientConfig = Object.freeze({ backendUrl });
