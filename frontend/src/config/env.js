const backendUrl =
  import.meta.env.VITE_BACKEND_URL ||
  (typeof process !== "undefined" ? process.env.REACT_APP_BACKEND_URL : undefined) ||
  "http://localhost:8000";

export const clientConfig = Object.freeze({ backendUrl });
