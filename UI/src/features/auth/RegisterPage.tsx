import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";

import { registerAccount } from "../../services/authService";

const registerPageSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .refine(
      (password) => [...password].length >= 15,
      "Use at least 15 characters.",
    ),
});

export function RegisterPage({ onRegistered }: { onRegistered: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof registerPageSchema>>();

  async function submit(values: z.input<typeof registerPageSchema>) {
    const result = registerPageSchema.safeParse(values);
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
      await registerAccount(result.data);
      onRegistered();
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
        <section
          className="sign-in-panel"
          aria-labelledby="create-account-title"
        >
          <h1 id="create-account-title">Create account</h1>
          <p className="sign-in-description">Set up your document workspace.</p>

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
                autoComplete="new-password"
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : "password-hint"
                }
              />
              {errors.password ? (
                <p id="password-error" role="alert">
                  {errors.password.message}
                </p>
              ) : (
                <p id="password-hint" className="auth-hint">
                  Use at least 15 characters.
                </p>
              )}
            </div>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account…" : "Create account"}
            </button>
            {errors.root && <p role="alert">{errors.root.message}</p>}
          </form>
          <p className="auth-switch">
            Already have an account?{" "}
            {isSubmitting ? "Sign in" : <Link to="/login">Sign in</Link>}
          </p>
        </section>
      </main>
    </div>
  );
}
