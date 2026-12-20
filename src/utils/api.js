// src/utils/api.js - Configurable Backend API Base URL Helper
const STORAGE_API_BASE_KEY = 'areos_api_base_url';

export function getApiBaseUrl() {
  const stored = (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_API_BASE_KEY)) || '';
  const envBase = import.meta.env.VITE_API_BASE_URL || '';
  return (stored || envBase).trim().replace(/\/+$/, '');
}

export function setApiBaseUrl(url) {
  if (typeof localStorage === 'undefined') return;
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem(STORAGE_API_BASE_KEY, clean);
  } else {
    localStorage.removeItem(STORAGE_API_BASE_KEY);
  }
}

export function apiUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}
