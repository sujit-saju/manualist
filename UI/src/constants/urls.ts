import type { paths } from "../api/schema";

export const urls = {
  liveness: "/api/v1/health/live",
  login: "/api/v1/auth/login",
  register: "/api/v1/auth/register",
  refresh: "/api/v1/auth/refresh",
  profile: "/api/v1/auth/me",
  logout: "/api/v1/auth/logout",
} as const satisfies Record<string, keyof paths>;
