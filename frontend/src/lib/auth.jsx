import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearTokens, hasSession, saveTokens, setOnSessionLost } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setOnSessionLost(() => setUser(null));
    (async () => {
      try { if (hasSession()) setUser((await api.get('/users/me')).data); } catch { /* session expirée : visiteur */ } finally { setReady(true); }
    })();
  }, []);

  const startSession = useCallback((data) => { saveTokens(data.access_token, data.refresh_token); setUser(data.user); }, []);
  const login = useCallback(async (email, password) => startSession((await api.post('/auth/login', { email, password })).data), [startSession]);
  const register = useCallback(async (payload) => startSession((await api.post('/auth/register', payload)).data), [startSession]);
  const logout = useCallback(async () => { try { await api.post('/auth/logout'); } catch { /* déjà expiré */ } clearTokens(); setUser(null); }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout, setUser }), [user, ready, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
