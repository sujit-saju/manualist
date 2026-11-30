import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import {
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { signedIn, signedOut } from "../features/auth/sessionSlice";
import { DocumentsPage } from "../features/documents/DocumentsPage";
import { restoreSession } from "../services/authService";
import { useAppDispatch, useAppSelector } from "./store";

export function App() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { signedIn: authenticated, restoring } = useAppSelector(
    (state) => state.session,
  );

  const endSession = useCallback(() => {
    const privateQueries = { queryKey: ["private"] };
    void queryClient.cancelQueries(privateQueries);
    queryClient.removeQueries(privateQueries);
    dispatch(signedOut());
  }, [dispatch, queryClient]);

  useEffect(() => {
    let active = true;
    void restoreSession().then(
      (restored) => {
        if (active) dispatch(restored ? signedIn() : signedOut());
      },
      () => {
        if (active) dispatch(signedOut());
      },
    );
    return () => {
      active = false;
    };
  }, [dispatch]);

  if (restoring) {
    return (
      <main className="sign-in-main">
        <p role="status">Restoring your session…</p>
      </main>
    );
  }

  return (
    <Routes>
      <Route index element={<Navigate to="/documents" replace />} />
      <Route
        element={authenticated ? <Outlet /> : <Navigate to="/login" replace />}
      >
        <Route
          path="documents"
          element={<DocumentsPage onSignedOut={endSession} />}
        />
      </Route>
      <Route
        element={
          authenticated ? <Navigate to="/documents" replace /> : <Outlet />
        }
      >
        <Route path="login" element={<LoginRoute />} />
        <Route path="register" element={<RegisterRoute />} />
      </Route>
      <Route
        path="*"
        element={
          <main className="sign-in-main">
            <section className="sign-in-panel">
              <h1>Page not found</h1>
              <p className="auth-switch">
                <Link to="/">Go to Manualist</Link>
              </p>
            </section>
          </main>
        }
      />
    </Routes>
  );
}

function LoginRoute() {
  const location = useLocation();
  const dispatch = useAppDispatch();

  return (
    <LoginPage
      accountCreated={location.state === "account-created"}
      onSignedIn={() => dispatch(signedIn())}
    />
  );
}

function RegisterRoute() {
  const navigate = useNavigate();

  return (
    <RegisterPage
      onRegistered={() =>
        navigate("/login", { replace: true, state: "account-created" })
      }
    />
  );
}
