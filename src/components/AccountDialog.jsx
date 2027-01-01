import React, { useEffect, useRef, useState } from "react";
import { authErrorMessage } from "../lib/authErrors.js";

function getRedirectUrl() {
  return new URL("/", window.location.origin).toString();
}

export default function AccountDialog({ configurationError = "", onClose, onSignedIn, supabase }) {
  const [mode, setMode] = useState("options");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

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
          redirectTo: new URL("/reset-password", window.location.origin).toString(),
        });
      }

      if (result.error) {
        const restricted = /banned|ban_duration/i.test(result.error.message);
        throw new Error(restricted
          ? "This account is currently restricted from accessing Puppy Haven. Please contact the site administrator if you believe this is a mistake."
          : authErrorMessage(result.error));
      }

      if (mode === "forgot-password") {
        setMessage("If an account exists for that address, a password reset link has been sent. Check your inbox and spam folder.");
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
    options: "Welcome to Puppy Haven",
    "sign-in": "Welcome back",
    "sign-up": "Create your account",
    "forgot-password": "Reset your password",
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
          {mode === "options" ? "Sign in or create an account to save favorites and chat with our team." : mode === "forgot-password" ? "Enter the email address for your account and we’ll send a reset link." : "Sign in to contact us about an adoption."}
        </p>
        {!supabase && <p className="storage-error" role="alert">{configurationError || "Account access needs Supabase configuration. See the setup instructions in README."}</p>}
        {mode === "options" ? (
          <div className="account-actions">
            <button className="button button-secondary" type="button" onClick={() => setMode("sign-in")}>Log in</button>
            <button className="button button-primary" type="button" onClick={() => setMode("sign-up")}>Join</button>
          </div>
        ) : <form className="account-form" onSubmit={submit}>
          <label>
            Email address
            <input type="email" autoComplete="email" value={email} disabled={busy} onChange={(event) => {
              setEmail(event.target.value.trim());
              setMessage("");
            }} required />
          </label>
          {mode !== "forgot-password" && (
            <label>Password<input
              type="password"
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              minLength={mode === "sign-up" ? 8 : undefined}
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
            }[mode]}
          </button>
        </form>}
        <div className="account-divider"><span>For our partners</span></div>
        <button className="manage-link breeder-login" type="button" disabled={busy} onClick={() => {
          setMode("sign-in");
          setMessage("");
        }}>Breeder / admin login</button>
        {mode === "sign-in" && (
          <button className="manage-link account-switch" type="button" disabled={busy} onClick={() => {
            setMode("forgot-password");
            setPassword("");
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
        {mode === "forgot-password" && (
          <button className="manage-link account-switch" type="button" disabled={busy} onClick={() => {
            setMode("sign-in");
            setPassword("");
            setMessage("");
          }}>Back to sign in</button>
        )}
      </section>
    </div>
  );
}
