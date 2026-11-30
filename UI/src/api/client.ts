const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export function requestApi(path: string, options?: RequestInit) {
  return fetch(new URL(path, apiBaseUrl), options);
}
