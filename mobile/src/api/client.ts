/**
 * Axios client for the KIKSMA backend.
 *  - base URL is mutable at runtime (Settings screen override)
 *  - bearer token attached automatically
 *  - errors normalized into readable messages
 */
import axios, { AxiosError } from 'axios';

import { DEFAULT_API_URL } from '../config';

let currentBaseUrl = DEFAULT_API_URL;
let authToken: string | null = null;

export const client = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 30_000,
});

client.interceptors.request.use((config) => {
  config.baseURL = currentBaseUrl;
  if (authToken) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

/** Update the API base URL at runtime. */
export function setApiBaseUrl(url: string): void {
  currentBaseUrl = (url || DEFAULT_API_URL).trim().replace(/\/+$/, '');
  client.defaults.baseURL = currentBaseUrl;
}

export function getApiBaseUrl(): string {
  return currentBaseUrl;
}

/** Update the stored bearer token (null clears it). */
export function setAuthToken(token: string | null): void {
  authToken = token;
}

/** Resolve a relative backend path ("/api/files/...") against the current base URL. */
export function absoluteUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${currentBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Extract a readable message from any API/network error. */
export function describeApiError(err: unknown, fallback = 'Request failed'): string {
  const axErr = err as AxiosError<{ detail?: string; message?: string }>;
  if (axErr?.isAxiosError) {
    if (axErr.code === 'ECONNABORTED') return 'The server took too long to respond.';
    if (!axErr.response) return 'Cannot reach the server. Check the API URL in Settings.';
    const status = axErr.response.status;
    const detail =
      axErr.response.data?.detail || axErr.response.data?.message || axErr.message || fallback;
    if (status === 401) return `Not authorized: ${detail}`;
    if (status === 413) return detail || 'The file is too large.';
    if (status >= 500) return `Server error (${status}): ${String(detail).slice(0, 160)}`;
    return String(detail).slice(0, 200);
  }
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export function isUnauthorized(err: unknown): boolean {
  const axErr = err as AxiosError;
  return axErr?.isAxiosError === true && axErr.response?.status === 401;
}
