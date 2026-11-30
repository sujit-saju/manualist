import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { App } from "./App";
import { createAppStore } from "./store";

type FetchMock = (url: URL, options?: RequestInit) => Promise<Response>;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderApp({
  path = "/login",
  request = vi.fn(),
  refresh = vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
} = {}) {
  const store = createAppStore();
  const client = new QueryClient();
  vi.stubGlobal("fetch", (url: URL, options?: RequestInit) =>
    url.pathname === "/api/v1/auth/refresh"
      ? refresh(url, options)
      : request(url, options),
  );
  render(
    <StrictMode>
      <Provider store={store}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[path]}>
            <App />
            <CurrentPath />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    </StrictMode>,
  );
  return client;
}

function CurrentPath() {
  return <span data-testid="current-path">{useLocation().pathname}</span>;
}

it("redirects a signed-out visit to Documents to the sign-in form", async () => {
  renderApp({ path: "/" });

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(screen.getByTestId("current-path").textContent).toBe("/login");
  expect(screen.getByLabelText("Email").getAttribute("autocomplete")).toBe(
    "email",
  );
  expect(screen.getByLabelText("Password").getAttribute("autocomplete")).toBe(
    "current-password",
  );
  expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
});

function submitCredentials() {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "demo@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "demo password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

it("registers an account and returns to sign-in", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(null, { status: 201 }));
  renderApp({ request: fetchMock });

  fireEvent.click(await screen.findByRole("link", { name: "Create account" }));
  const password = await screen.findByLabelText("Password");
  expect(password.getAttribute("autocomplete")).toBe("new-password");
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "demo@example.com" },
  });
  fireEvent.change(password, { target: { value: "a".repeat(14) } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Use at least 15 characters.",
  );
  expect(fetchMock).not.toHaveBeenCalled();

  const validPassword = " " + "a".repeat(14);
  fireEvent.change(password, { target: { value: validPassword } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe(
    "Account created. Sign in to continue.",
  );
  expect(fetchMock).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: "/api/v1/auth/register" }),
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        email: "demo@example.com",
        password: validPassword,
      }),
    }),
  );
});

it("keeps the registration form open for an existing email", async () => {
  renderApp({
    path: "/register",
    request: vi.fn().mockResolvedValue(new Response(null, { status: 409 })),
  });
  await screen.findByRole("heading", { name: "Create account" });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "demo@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "a".repeat(15) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));

  expect((await screen.findByRole("alert")).textContent).toBe(
    "An account with this email already exists.",
  );
  fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
});

it("shows field errors before sending an invalid form", async () => {
  const fetchMock = vi.fn();
  renderApp({ request: fetchMock });

  fireEvent.click(await screen.findByRole("button", { name: "Sign in" }));

  expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
  expect(screen.getByText("Enter your password.")).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("shows a sign-in error for rejected credentials", async () => {
  renderApp({
    request: vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
  });
  await screen.findByRole("heading", { name: "Sign in" });
  submitCredentials();

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Email or password is incorrect.",
  );
});

it("signs in, shows the profile, and signs out", async () => {
  const fetchMock = vi.fn<FetchMock>(async (url) => {
    if (url.pathname.endsWith("/login")) {
      return Response.json({
        access_token: "demo-token",
        token_type: "bearer",
      });
    }
    if (url.pathname.endsWith("/logout")) {
      return new Response(null, { status: 204 });
    }
    return Response.json({ id: "demo-id", email: "demo@example.com" });
  });
  const client = renderApp({ request: fetchMock });
  await screen.findByRole("heading", { name: "Sign in" });
  submitCredentials();

  expect(await screen.findByText("Signed in as demo@example.com")).toBeTruthy();
  expect(screen.getByTestId("current-path").textContent).toBe("/documents");
  expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
    credentials: "include",
  });
  expect(
    new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get("Authorization"),
  ).toBe("Bearer demo-token");

  client.setQueryData(["private", "documents"], ["manual"]);
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(client.getQueriesData({ queryKey: ["private"] })).toEqual([]);
  expect(fetchMock).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: "/api/v1/auth/logout" }),
    expect.objectContaining({ credentials: "include" }),
  );
});

it("restores a session on a direct Documents visit with one refresh request", async () => {
  const refresh = vi
    .fn()
    .mockResolvedValue(
      Response.json({ access_token: "restored-token", token_type: "bearer" }),
    );
  const request = vi.fn<FetchMock>(async () =>
    Response.json({ id: "demo-id", email: "demo@example.com" }),
  );
  renderApp({ path: "/documents", request, refresh });

  expect(screen.getByRole("status").textContent).toBe(
    "Restoring your session…",
  );
  expect(await screen.findByText("Signed in as demo@example.com")).toBeTruthy();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(refresh.mock.calls[0]?.[1]).toMatchObject({
    method: "POST",
    credentials: "include",
  });
  expect(
    new Headers(request.mock.calls[0]?.[1]?.headers).get("Authorization"),
  ).toBe("Bearer restored-token");
});

it("refreshes once and retries the profile when the access token expires", async () => {
  const refresh = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ access_token: "old-token" }))
    .mockResolvedValueOnce(Response.json({ access_token: "new-token" }));
  const request = vi.fn(async (_url: URL, options?: RequestInit) => {
    if (
      new Headers(options?.headers).get("Authorization") === "Bearer new-token"
    ) {
      return Response.json({ id: "demo-id", email: "demo@example.com" });
    }
    return new Response(null, { status: 401 });
  });
  renderApp({ path: "/", request, refresh });

  expect(await screen.findByText("Signed in as demo@example.com")).toBeTruthy();
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(
    new Headers(request.mock.lastCall?.[1]?.headers).get("Authorization"),
  ).toBe("Bearer new-token");
});

it("clears private data and redirects when refresh rejects the session", async () => {
  const refresh = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ access_token: "old-token" }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  const request = vi.fn(async () => new Response(null, { status: 401 }));
  const client = renderApp({ path: "/documents", request, refresh });
  client.setQueryData(["private", "documents"], ["manual"]);

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(screen.getByTestId("current-path").textContent).toBe("/login");
  expect(client.getQueriesData({ queryKey: ["private"] })).toEqual([]);
  expect(refresh).toHaveBeenCalledTimes(2);
});
