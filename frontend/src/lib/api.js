import axios from "axios";

// Base URL of the FastAPI backend. Set VITE_BACKEND_URL in frontend/.env
// e.g. VITE_BACKEND_URL=http://localhost:8000
export const API = `${import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"}/api`;

const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

export const fmtINR = (n) => {
  const val = Number(n) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);
};

export const CATEGORIES = [
  "Food & Dining", "Groceries", "Travel", "Shopping", "Entertainment",
  "Bills & Utilities", "Health", "Education", "Rent", "Transport",
  "Salary", "Investment", "Gift", "Other",
];

export const CATEGORY_COLORS = {
  "Food & Dining": "#F97316",
  "Groceries": "#22C55E",
  "Travel": "#0EA5E9",
  "Shopping": "#EC4899",
  "Entertainment": "#A855F7",
  "Bills & Utilities": "#EF4444",
  "Health": "#14B8A6",
  "Education": "#6366F1",
  "Rent": "#DC2626",
  "Transport": "#84CC16",
  "Salary": "#16A34A",
  "Investment": "#5F259F",
  "Gift": "#F59E0B",
  "Other": "#64748B",
};

export default api;
