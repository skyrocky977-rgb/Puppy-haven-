import React, { useEffect, useState } from "react";
import AccountDialog from "./AccountDialog.jsx";
import AdminChatInbox from "./AdminChatInbox.jsx";
import ChatConversation from "./ChatConversation.jsx";
import { supabase, supabaseConfigurationError } from "../lib/supabase.js";

export default function ChatPage() {
  const puppyName = new URLSearchParams(window.location.search).get("puppy");
  const [currentUser, setCurrentUser] = useState(null);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [restriction, setRestriction] = useState(null);
  const [statusCheckWarning, setStatusCheckWarning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let authChanged = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      setCurrentUser(session?.user ?? null);
      setError("");
    });
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || authChanged) return;
      if (sessionError) {
        setError(`Could not check account session: ${sessionError.message}`);
        return;
      }
      setCurrentUser(data.session?.user ?? null);
    }).catch((sessionError) => {
      if (active && !authChanged) setError(`Could not check account session: ${sessionError.message}`);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !currentUser) {
      setIsAdmin(false);
      setRestriction(null);
      setStatusCheckWarning(false);
      return undefined;
    }
    let active = true;
    supabase.rpc("get_my_account_status").then(({ data, error: statusError }) => {
      if (!active) return;
      if (statusError) {
        console.error("Could not check account restrictions:", statusError.message);
        setIsAdmin(false);
        setRestriction(null);
        setStatusCheckWarning(true);
        return;
      }
      const status = Array.isArray(data) ? data[0] : data;
      setIsAdmin(Boolean(status?.is_admin));
      setRestriction(status?.status ? status : null);
      setStatusCheckWarning(false);
    }).catch((statusError) => {
      if (active) {
        console.error("Could not check account restrictions:", statusError.message);
        setIsAdmin(false);
        setRestriction(null);
        setStatusCheckWarning(true);
      }
    });
    return () => { active = false; };
  }, [currentUser]);

  const signOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(`Could not sign out: ${signOutError.message}`);
    else {
      setCurrentUser(null);
      setIsAdmin(false);
      setRestriction(null);
    }
  };

  return (
    <main className="chat-route-shell">
      <div className="chat-page chat-route-page">
        <header className="chat-header">
          <a className="chat-back-link" href="/" aria-label="Return to Puppy Haven">‹</a>
          <div className="chat-avatar" aria-hidden="true">🐾</div>
          <div className="chat-header-info"><strong>{isAdmin ? "Client messages" : "Puppy Haven"}</strong><span>{puppyName ? `Asking about ${puppyName} · private chat` : "Private adoption chat"}</span></div>
          {currentUser && <button className="chat-signout" type="button" onClick={signOut}>Sign out</button>}
        </header>
        {!supabase && <p className="chat-route-notice" role="alert">{supabaseConfigurationError}</p>}
        {error && <p className="chat-route-notice" role="alert">{error}</p>}
        {statusCheckWarning && <p className="chat-status-note" role="status">Account status is temporarily unavailable. Message permissions remain protected by the server.</p>}
        {restriction ? (
          <p className="chat-route-notice" role="alert">This account is restricted from sending messages and uploading media.</p>
        ) : currentUser && supabase ? (
          isAdmin
            ? <AdminChatInbox supabase={supabase} currentUser={currentUser} />
            : <ChatConversation supabase={supabase} currentUser={currentUser} hideHeader />
        ) : supabase ? (
          <section className="chat-route-welcome">
            <div className="chat-avatar" aria-hidden="true">🐾</div>
            <h1>Chat with Puppy Haven</h1>
            <p>Sign in or create an account to send private messages{puppyName ? ` about ${puppyName}` : " about adopting a puppy"}.</p>
            <button className="chat-route-signin" type="button" onClick={() => setAccountDialogOpen(true)}>Sign in to chat</button>
          </section>
        ) : null}
      </div>
      {accountDialogOpen && (
        <AccountDialog
          supabase={supabase}
          configurationError={supabaseConfigurationError}
          onClose={() => setAccountDialogOpen(false)}
          onSignedIn={setCurrentUser}
        />
      )}
    </main>
  );
}
