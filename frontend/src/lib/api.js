import axios from 'axios';

const BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '');
export const imageUrl = (path) => (path?.startsWith('http') ? path : `${BASE}${path}`);

// Jetons : localStorage (simple). Pour un durcissement supplémentaire, préférez des cookies httpOnly côté serveur.
const KEY = 'vm_tokens';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let tokens = typeof localStorage === 'undefined' ? {} : read();
export const hasSession = () => !!tokens.refresh;
export function saveTokens(access, refresh) { tokens = { access, refresh }; localStorage.setItem(KEY, JSON.stringify(tokens)); }
export function clearTokens() { tokens = {}; localStorage.removeItem(KEY); }

let onSessionLost = () => {};
export const setOnSessionLost = (fn) => { onSessionLost = fn; };

export const api = axios.create({ baseURL: `${BASE}/api`, timeout: 15000 });
api.interceptors.request.use((cfg) => { if (tokens.access) cfg.headers.Authorization = `Bearer ${tokens.access}`; return cfg; });

let refreshing = null;
async function tryRefresh() {
  if (!tokens.refresh) return false;
  try {
    const { data } = await axios.post(`${BASE}/api/auth/refresh`, { refresh_token: tokens.refresh }, { timeout: 15000 });
    saveTokens(data.access_token, data.refresh_token);
    return true;
  } catch { return false; }
}
api.interceptors.response.use((r) => r, async (error) => {
  const cfg = error.config;
  if (error.response?.status === 401 && cfg && !cfg._retried && !cfg.url?.startsWith('/auth/') && tokens.refresh) {
    cfg._retried = true;
    refreshing ??= tryRefresh().finally(() => { refreshing = null; });
    if (await refreshing) return api(cfg);
    clearTokens();
    onSessionLost();
  }
  return Promise.reject(error);
});

/** Message d'erreur lisible (réseau, validation, métier). */
export function errorMessage(e) {
  if (e?.isAxiosError) {
    if (!e.response) return 'Impossible de joindre le serveur. Vérifiez votre connexion.';
    const d = e.response.data?.detail;
    if (typeof d === 'string') return d;
    if (Array.isArray(d)) return d.map((x) => x.msg).filter(Boolean).join('\n') || 'Données invalides.';
    if (d && typeof d === 'object' && d.message) return d.message;
    return `Erreur ${e.response.status}`;
  }
  return 'Une erreur inattendue est survenue.';
}
export const errorCode = (e) => e?.response?.data?.detail?.code;
