import axios from "axios";

export const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:8000",
  // Vercel + Neon cold starts can take well over 8s; a short timeout made
  // slow-but-healthy responses look like empty inventory. 30s matches the
  // backend's serverless limit.
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
