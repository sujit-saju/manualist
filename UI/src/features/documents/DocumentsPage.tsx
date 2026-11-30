import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  getProfile,
  SessionExpiredError,
  signOut,
} from "../../services/authService";

export function DocumentsPage({ onSignedOut }: { onSignedOut: () => void }) {
  const profile = useQuery({
    queryKey: ["private", "profile"],
    queryFn: ({ signal }) => getProfile(signal),
    retry: false,
  });
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: onSignedOut,
  });

  useEffect(() => {
    if (profile.error instanceof SessionExpiredError && !logout.isPending) {
      onSignedOut();
    }
  }, [profile.error, logout.isPending, onSignedOut]);

  return (
    <div className="sign-in-page">
      <header className="sign-in-header">
        <span className="wordmark">Manualist</span>
        <button
          type="button"
          className="sign-out"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {logout.isPending ? "Signing out…" : "Sign out"}
        </button>
      </header>
      <main className="sign-in-main">
        <section className="sign-in-panel" aria-labelledby="documents-title">
          <h1 id="documents-title">Documents</h1>
          {profile.isPending && <p role="status">Loading your account…</p>}
          {profile.isError && <p role="alert">Could not load your account.</p>}
          {profile.data && (
            <p className="sign-in-description">
              Signed in as {profile.data.email}
            </p>
          )}
          {logout.isError && <p role="alert">Could not sign out. Try again.</p>}
        </section>
      </main>
    </div>
  );
}
