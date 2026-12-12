import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('flowup_platform_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// FIX SEC-3: Auto-logout on 401 (invalid/expired token).
// The platform frontend uses its own token key and login route.
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      localStorage.removeItem('flowup_platform_token');
      localStorage.removeItem('flowup_platform_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default API;
