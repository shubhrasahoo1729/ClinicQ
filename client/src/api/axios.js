import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the server says "you are not logged in" anywhere except the login screens,
// the saved login is no longer valid. Clear it and go back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    const onAuthPage = ["/login", "/register"].includes(
      window.location.pathname,
    );

    if (
      error.response?.status === 401 &&
      !url.startsWith("/auth/") &&
      !onAuthPage
    ) {
      localStorage.removeItem("token");
      window.location.assign("/login?expired=1");
    }
    return Promise.reject(error);
  },
);

export default api;
