import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  const restoreSession = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) { setUser(null); setStatus('ready'); return; }
    setStatus('loading');
    try {
      const { data } = await api.get('/auth/me');
      if (localStorage.getItem(TOKEN_KEY) === token) setUser(data.data.user);
      setStatus('ready');
    } catch (error) {
      if (localStorage.getItem(TOKEN_KEY) !== token && localStorage.getItem(TOKEN_KEY) !== null) return;
      if (error.response?.status === 401) { setUser(null); setStatus('ready'); }
      else if (localStorage.getItem(TOKEN_KEY) === token) setStatus('error');
    }
  }, []);

  useEffect(() => {
    restoreSession();
    const expired = () => { setUser(null); setStatus('ready'); };
    const onStorage = (event) => { if (event.key === TOKEN_KEY) restoreSession(); };
    window.addEventListener('peopledesk:session-expired', expired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('peopledesk:session-expired', expired);
      window.removeEventListener('storage', onStorage);
    };
  }, [restoreSession]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, data.data.token);
    setUser(data.data.user);
    setStatus('ready');
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setStatus('ready');
  }, []);

  const value = useMemo(() => ({ user, status, login, logout, restoreSession }), [user, status, login, logout, restoreSession]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
