import axios from "axios";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:3000";

const api = axios.create({
  baseURL: BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const authAPI = {
  login: (data) => api.post("/api/auth/login", data),
  register: (data) => api.post("/api/auth/register", data),

  generateKey: (data) =>
    api.post("/api/auth/keys/generate", data),
};

export const adminAPI = {
  getStats: () => api.get("/api/admin/stats"),

  getUsers: () => api.get("/api/admin/users"),

  approveUser: (id) =>
    api.patch(`/api/admin/users/${id}/approve`),

  changePlan: (id, planType) =>
    api.patch(`/api/admin/users/${id}/plan`, { planType }),
};

export const villageAPI = {
  getStates: (apiKey) =>
    api.get("/api/v1/states", {
      headers: {
        "X-API-Key": apiKey,
      },
    }),

  searchVillages: (query, apiKey) =>
    api.get(`/api/v1/search?q=${query}`, {
      headers: {
        "X-API-Key": apiKey,
      },
    }),

  autocomplete: (query, apiKey) =>
    api.get(`/api/v1/autocomplete?q=${query}`, {
      headers: {
        "X-API-Key": apiKey,
      },
    }),
};

export default api;