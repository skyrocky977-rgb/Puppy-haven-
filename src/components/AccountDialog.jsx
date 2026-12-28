import React, { useState } from "react";

export default function AccountDialog({ onClose, onSignedIn, supabase }) {
  const [mode, setMode] = useState("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (!supabase) throw new Error("Account access is not configured yet.");
      const result = mode === "sign-in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
      if (result.error) {
        const restricted = /banned|ban_duration/i.test(result.error.message);
        throw new Error(restricted
          ? "This account is currently restricted from accessing Puppy Haven. Please contact the site administrator if you believe this is a mistake."
          : result.error.message);
      }
      if (mode === "sign-up" && !result.data.session) {
        setMessage("Check your email to confirm your account, then sign in.");
      } else {
        onSignedIn(result.data.user);
        onClose();
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <button className="dialog-close account-close" type="button" aria-label="Close account dialog" onClick={onClose}>×</button>
        <p className="eyebrow">Puppy Haven account</p>
        <h2 id="account-title">{mode === "sign-in" ? "Welcome back" : "Create your account"}</h2>
        <p className="account-description">Sign in to contact us about an adoption.</p>
        {!supabase && <p className="storage-error" role="alert">Account access needs Supabase configuration. See the setup instructions in README.</p>}
        <form className="account-form" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {message && <p className="account-message" role="alert">{message}</p>}
          <button className="button button-primary button-full" disabled={busy || !supabase} type="submit">
            {busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
          </button>
        </form>
        <button className="manage-link account-switch" type="button" onClick={() => {
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          setMessage("");
        }}>
          {mode === "sign-in" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </section>
    </div>
  );
}
