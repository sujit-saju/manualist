import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";

import { signIn } from "../../services/authService";

const loginSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password."),
});

export function LoginPage({
  accountCreated,
  onSignedIn,
}: {
  accountCreated: boolean;
  onSignedIn: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof loginSchema>>();

  async function submit(values: z.input<typeof loginSchema>) {
    const result = loginSchema.safeParse(values);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field === "email" || field === "password") {
          setError(field, { message: issue.message }, { shouldFocus: true });
        }
      }
      return;
    }
    try {
      await signIn(result.data);
      onSignedIn();
    } catch (error) {
      setError("root", {
        message:
          error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : "Could not reach Manualist. Try again.",
      });
    }
  }

  return (
    <div className="sign-in-page">
      <header className="sign-in-header">
        <span className="wordmark">Manualist</span>
      </header>
      <main className="sign-in-main">
        <section className="sign-in-panel" aria-labelledby="sign-in-title">
          <h1 id="sign-in-title">Sign in</h1>
          <p className="sign-in-description">Access your document workspace.</p>
          {accountCreated && (
            <p className="auth-switch" role="status">
              Account created. Sign in to continue.
            </p>
          )}

          <form
            className="sign-in-form"
            onSubmit={handleSubmit(submit)}
            noValidate
          >
            <div className="sign-in-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                {...register("email")}
                type="email"
                autoComplete="email"
                required
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
              {errors.email && (
                <p id="email-error" role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>
            <div className="sign-in-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                {...register("password")}
                type="password"
                autoComplete="current-password"
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
              />
              {errors.password && (
                <p id="password-error" role="alert">
                  {errors.password.message}
                </p>
              )}
            </div>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in…" : "Sign in"}
            </button>
            {errors.root && <p role="alert">{errors.root.message}</p>}
          </form>
          <p className="auth-switch">
            New to Manualist?{" "}
            {isSubmitting ? (
              "Create account"
            ) : (
              <Link to="/register">Create account</Link>
            )}
          </p>
        </section>
      </main>
    </div>
  );
}
