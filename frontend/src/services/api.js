import axios from 'axios';

export const TOKEN_KEY = 'peopledesk_token';

const api = axios.create({ baseURL: 'http://localhost:5000/api', timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A 401 from a protected endpoint means the current session is no longer valid.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const config = error.config;
    if (error.response?.status === 401 && config?.url !== '/auth/login') {
      const sent = config?.headers?.Authorization;
      const current = localStorage.getItem(TOKEN_KEY);
      if (current && sent === `Bearer ${current}`) {
        localStorage.removeItem(TOKEN_KEY);
        window.dispatchEvent(new Event('peopledesk:session-expired'));
      }
    }
    return Promise.reject(error);
  },
);

export default api;
