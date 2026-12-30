import React, { useEffect, useRef, useState } from "react";
import { authErrorMessage } from "../lib/authErrors.js";

export default function ResetPassword({ configurationError = "", supabase }) {
  const [status, setStatus] = useState("checking");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const recoveryEventSeen = useRef(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (!supabase) {
      setStatus("unavailable");
      return undefined;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        recoveryEventSeen.current = true;
        setStatus("ready");
      }
    });

    const checkRecoverySession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        if (error) throw error;

        const linkError = new URLSearchParams(window.location.search).get("error_description")
          || new URLSearchParams(window.location.hash.slice(1)).get("error_description");
        if (linkError) {
          setMessage(linkError);
          setStatus("invalid");
          window.history.replaceState({}, document.title, window.location.pathname);
          return;
        }
        if (data.session || recoveryEventSeen.current) {
          setStatus("ready");
          window.history.replaceState({}, document.title, window.location.pathname);
        } else {
          setStatus("invalid");
          setMessage("This password reset link is invalid or has expired. Request a new link and try again.");
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } catch (error) {
        if (!active) return;
        setStatus("invalid");
        setMessage(authErrorMessage(error));
      }
    };

    checkRecoverySession();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current) return;
    if (password !== confirmPassword) {
      setMessage("The passwords do not match.");
      return;
    }

    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      setPassword("");
      setConfirmPassword("");
      setStatus("success");
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setMessage(`Your password was updated, but your session could not be signed out: ${authErrorMessage(signOutError)}`);
      }
    } catch (error) {
      setMessage(authErrorMessage(error));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <main className="modal-backdrop">
      <section className="dialog account-dialog" aria-labelledby="reset-title">
        <p className="eyebrow">Puppy Haven account</p>
        <h2 id="reset-title">
          {status === "success" ? "Password updated" : "Reset your password"}
        </h2>
        {status === "checking" && <p className="account-description" role="status">Verifying your password reset link…</p>}
        {status === "unavailable" && (
          <p className="storage-error" role="alert">
            {configurationError || "Account access needs Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)."}
          </p>
        )}
        {status === "invalid" && (
          <>
            <p className="account-message" role="alert">{message}</p>
            <a className="button button-primary button-full" href="/">Return to Puppy Haven</a>
          </>
        )}
        {status === "ready" && (
          <>
            <p className="account-description">Choose a new password for your account.</p>
            <form className="account-form" onSubmit={submit}>
              <label>
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  disabled={busy}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  disabled={busy}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </label>
              {message && <p className="account-message" role="alert">{message}</p>}
              <button className="button button-primary button-full" type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save new password"}
              </button>
            </form>
          </>
        )}
        {status === "success" && (
          <>
            <p className="account-description">
              {message || "Your password is saved. You can now sign in with your new password."}
            </p>
            <a className="button button-primary button-full" href="/">Return to Puppy Haven</a>
          </>
        )}
      </section>
    </main>
  );
}
