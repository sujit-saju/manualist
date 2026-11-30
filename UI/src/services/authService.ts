import { requestApi } from "../api/client";
import type { paths } from "../api/schema";
import { urls } from "../constants/urls";

type LoginRequest =
  paths[typeof urls.login]["post"]["requestBody"]["content"]["application/json"];
type LoginResponse =
  paths[typeof urls.login]["post"]["responses"][200]["content"]["application/json"];
type RegisterRequest =
  paths[typeof urls.register]["post"]["requestBody"]["content"]["application/json"];
type RefreshResponse =
  paths[typeof urls.refresh]["post"]["responses"][200]["content"]["application/json"];
type Profile =
  paths[typeof urls.profile]["get"]["responses"][200]["content"]["application/json"];

let accessToken: string | undefined;
let pendingRefresh: Promise<boolean> | undefined;
let signingOut = false;
let sessionVersion = 0;

async function refreshSession(): Promise<boolean> {
  const version = sessionVersion;
  const response = await requestApi(urls.refresh, {
    method: "POST",
    credentials: "include",
  });
  if (version !== sessionVersion) return false;
  if (response.status === 401) {
    accessToken = undefined;
    return false;
  }
  if (!response.ok) throw new Error("Could not restore your session.");
  const session: RefreshResponse = await response.json();
  if (version !== sessionVersion) return false;
  accessToken = session.access_token;
  return true;
}

export function restoreSession(): Promise<boolean> {
  if (signingOut) return Promise.resolve(false);
  pendingRefresh ??= refreshSession().finally(() => {
    pendingRefresh = undefined;
  });
  return pendingRefresh;
}

export class SessionExpiredError extends Error {}

export async function signIn(credentials: LoginRequest): Promise<void> {
  const response = await requestApi(urls.login, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });
  if (response.status === 401)
    throw new Error("Email or password is incorrect.");
  if (!response.ok) throw new Error("Sign-in is temporarily unavailable.");
  const session: LoginResponse = await response.json();
  sessionVersion += 1;
  accessToken = session.access_token;
}

export async function registerAccount(
  credentials: RegisterRequest,
): Promise<void> {
  const response = await requestApi(urls.register, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });
  if (response.status === 409)
    throw new Error("An account with this email already exists.");
  if (response.status === 422)
    throw new Error("Check your email and password and try again.");
  if (response.status !== 201)
    throw new Error("Registration is temporarily unavailable.");
}

// Requests retried after refreshing must have a replayable body.
export async function requestAuthenticated(
  path: string,
  options?: RequestInit,
) {
  const token = accessToken;
  const version = sessionVersion;
  if (!token || signingOut) throw new SessionExpiredError();
  const send = (credential: string) =>
    requestApi(path, {
      ...options,
      headers: authenticatedHeaders(credential, options?.headers),
    });
  let response = await send(token);
  if (response.status === 401 && version === sessionVersion && !signingOut) {
    options?.signal?.throwIfAborted();
    if (accessToken === token) await restoreSession();
    if (accessToken && version === sessionVersion && !signingOut) {
      options?.signal?.throwIfAborted();
      response = await send(accessToken);
    }
  }
  if (response.status === 401 || version !== sessionVersion) {
    throw new SessionExpiredError();
  }
  return response;
}

function authenticatedHeaders(token: string, headers?: HeadersInit) {
  const result = new Headers(headers);
  result.set("Authorization", `Bearer ${token}`);
  return result;
}

export async function getProfile(signal?: AbortSignal): Promise<Profile> {
  const response = await requestAuthenticated(urls.profile, {
    signal: signal ?? null,
  });
  if (!response.ok) throw new Error("Could not load your account.");
  return response.json();
}

export async function signOut(): Promise<void> {
  signingOut = true;
  try {
    await pendingRefresh?.catch(() => undefined);
    const response = await requestApi(urls.logout, {
      method: "POST",
      credentials: "include",
    });
    if (!response.ok) throw new Error("Could not sign out. Try again.");
    sessionVersion += 1;
    accessToken = undefined;
  } finally {
    signingOut = false;
  }
}
