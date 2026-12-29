import React, { useEffect, useRef, useState } from "react";

function authErrorMessage(error) {
  const message = error?.message || String(error);
  const code = error?.code || "";

  if (/failed to fetch|networkerror|network request failed|load failed/i.test(message)) {
    return `Could not reach Supabase (${message}). Check the project URL, network/CORS access, and deployment environment variables, then try again.`;
  }
  if (/email_not_confirmed/i.test(code) || /email not confirmed/i.test(message)) {
    return "Your email address has not been confirmed. Check your inbox for the confirmation link, then sign in.";
  }
  if (error?.status === 429 || /rate.?limit|too many requests|over_email_send_rate_limit|over_request_rate_limit/i.test(`${code} ${message}`)) {
    return `Supabase is rate limiting this request: ${message}`;
  }
  return message;
}

function getRedirectUrl() {
  return new URL("/", window.location.origin).toString();
}

export default function AccountDialog({ configurationError = "", onClose, onSignedIn, recovery = false, supabase }) {
  const [mode, setMode] = useState("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (recovery) {
      setMode("update-password");
      setPassword("");
      setMessage("");
    }
  }, [recovery]);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (!supabase) throw new Error("Account access is not configured yet.");
      const normalizedEmail = email.trim().toLowerCase();
      if (mode !== "update-password") setEmail(normalizedEmail);
      let result;

      if (mode === "sign-in") {
        result = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      } else if (mode === "sign-up") {
        result = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { emailRedirectTo: getRedirectUrl() },
        });
      } else if (mode === "forgot-password") {
        result = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: getRedirectUrl(),
        });
      } else {
        result = await supabase.auth.updateUser({ password });
      }

      if (result.error) {
        const restricted = /banned|ban_duration/i.test(result.error.message);
        throw new Error(restricted
          ? "This account is currently restricted from accessing Puppy Haven. Please contact the site administrator if you believe this is a mistake."
          : authErrorMessage(result.error));
      }

      if (mode === "forgot-password") {
        setMessage("If an account exists for that address, a password reset link has been sent.");
        return;
      }
      if (mode === "sign-up" && !result.data.session) {
        setMessage("Check your email to confirm your account, then sign in.");
      } else {
        onSignedIn(result.data?.user ?? null);
        onClose();
      }
    } catch (error) {
      setMessage(authErrorMessage(error));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  const title = {
    "sign-in": "Welcome back",
    "sign-up": "Create your account",
    "forgot-password": "Reset your password",
    "update-password": "Choose a new password",
  }[mode];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (!busy && event.target === event.currentTarget) onClose();
    }}>
      <section className="dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <button className="dialog-close account-close" type="button" aria-label="Close account dialog" disabled={busy} onClick={onClose}>×</button>
        <p className="eyebrow">Puppy Haven account</p>
        <h2 id="account-title">{title}</h2>
        <p className="account-description">
          {mode === "update-password" ? "Enter a new password for your account." : "Sign in to contact us about an adoption."}
        </p>
        {!supabase && <p className="storage-error" role="alert">{configurationError || "Account access needs Supabase configuration. See the setup instructions in README."}</p>}
        <form className="account-form" onSubmit={submit}>
          {mode !== "update-password" && (
            <label>Email address<input type="email" autoComplete="email" value={email} disabled={busy} onChange={(event) => {
              setEmail(event.target.value.trim());
              setMessage("");
            }} required /></label>
          )}
          {mode !== "forgot-password" && (
            <label>Password<input
              type="password"
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              minLength={mode === "sign-up" || mode === "update-password" ? 8 : undefined}
              value={password}
              disabled={busy}
              onChange={(event) => {
                setPassword(event.target.value);
                setMessage("");
              }}
              required
            /></label>
          )}
          {message && <p className="account-message" role="alert">{message}</p>}
          <button className="button button-primary button-full" disabled={busy || !supabase} type="submit">
            {busy ? "Please wait…" : {
              "sign-in": "Sign in",
              "sign-up": "Create account",
              "forgot-password": "Send reset link",
              "update-password": "Save new password",
            }[mode]}
          </button>
        </form>
        {mode === "sign-in" && (
          <button className="manage-link account-switch" type="button" disabled={busy} onClick={() => {
            setMode("forgot-password");
            setMessage("");
          }}>Forgot your password?</button>
        )}
        {(mode === "sign-in" || mode === "sign-up") && (
          <button className="manage-link account-switch" type="button" disabled={busy} onClick={() => {
            setMode(mode === "sign-in" ? "sign-up" : "sign-in");
            setPassword("");
            setMessage("");
          }}>
            {mode === "sign-in" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        )}
        {(mode === "forgot-password" || mode === "update-password") && (
          <button className="manage-link account-switch" type="button" disabled={busy} onClick={onClose}>Back to the site</button>
        )}
      </section>
    </div>
  );
}
