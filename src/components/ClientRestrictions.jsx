import React, { useCallback, useEffect, useState } from "react";

function localDateTime(value) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

async function getActionError(error) {
  try {
    const body = await error.context.json();
    if (body.error) return body.error;
  } catch {
    // Keep the SDK error when the response has no readable JSON body.
  }
  return error.message;
}

export default function ClientRestrictions({ supabase }) {
  const [clients, setClients] = useState([]);
  const [audit, setAudit] = useState([]);
  const [selected, setSelected] = useState(null);
  const [restriction, setRestriction] = useState("blocked");
  const [expiresAt, setExpiresAt] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setError("");
    const [clientResult, auditResult] = await Promise.all([
      supabase.functions.invoke("manage-client-restriction", { body: { action: "list" } }),
      supabase.from("client_restriction_audit")
        .select("id, target_email, action, actor_email, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    if (clientResult.error) throw new Error(await getActionError(clientResult.error));
    if (auditResult.error) throw auditResult.error;
    setClients(clientResult.data.clients);
    setAudit(auditResult.data);
  }, [supabase]);

  useEffect(() => {
    loadData().catch((loadError) => setError(loadError.message));
  }, [loadData]);

  const restrictClient = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    const expiry = restriction === "suspended" ? new Date(expiresAt) : null;
    if (expiry && (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now())) {
      setError("The suspension end time must be in the future.");
      setBusy(false);
      return;
    }
    const { error: actionError } = await supabase.functions.invoke("manage-client-restriction", {
      body: {
        action: "restrict",
        userId: selected.id,
        status: restriction,
        expiresAt: expiry?.toISOString() ?? null,
        privateNote: note,
      },
    });
    if (actionError) setError(await getActionError(actionError));
    else {
      setSelected(null);
      await loadData().catch((loadError) => setError(loadError.message));
    }
    setBusy(false);
  };

  const unblock = async (client) => {
    setBusy(true);
    setError("");
    const { error: actionError } = await supabase.functions.invoke("manage-client-restriction", {
      body: { action: "unblock", userId: client.id },
    });
    if (actionError) setError(await getActionError(actionError));
    else await loadData().catch((loadError) => setError(loadError.message));
    setBusy(false);
  };

  const restrictedClients = clients.filter((client) => client.restriction);

  return (
    <section className="admin-panel" aria-labelledby="clients-title">
      <div className="admin-section-heading">
        <div>
          <p className="eyebrow">Account safety</p>
          <h3 id="clients-title">Client restrictions</h3>
        </div>
        <button className="button button-secondary" type="button" onClick={() => loadData().catch((loadError) => setError(loadError.message))}>
          Refresh
        </button>
      </div>
      {error && <p className="storage-error" role="alert">{error}</p>}
      <div className="restriction-columns">
        <div>
          <h4>Clients <span>{clients.length}</span></h4>
          {clients.map((client) => (
            <article className="client-row" key={client.id}>
              <div className="client-row-info">
                <strong>{client.email || "Email unavailable"}</strong>
                <span>{client.restriction
                  ? `${client.restriction.status === "blocked" ? "Permanently blocked" : "Suspended"}${client.restriction.expires_at ? ` until ${new Date(client.restriction.expires_at).toLocaleString()}` : ""}`
                  : "Active"}</span>
                {client.restriction?.private_note && <small>Private note: {client.restriction.private_note}</small>}
              </div>
              {client.restriction
                ? <button className="text-action" type="button" disabled={busy} onClick={() => unblock(client)}>Unblock</button>
                : <button className="text-action text-danger" type="button" onClick={() => {
                  setSelected(client);
                  setRestriction("blocked");
                  setExpiresAt("");
                  setNote("");
                }}>Block client</button>}
            </article>
          ))}
          {restrictedClients.length > 0 && <p className="admin-hint">{restrictedClients.length} restricted account{restrictedClients.length === 1 ? "" : "s"} shown in this list.</p>}
        </div>
        <div>
          <h4>Recent actions <span>{audit.length}</span></h4>
          {audit.map((entry) => (
            <article className="audit-row" key={entry.id}>
              <strong>{entry.action === "unblocked" ? "Unblocked" : entry.action === "suspended" ? "Suspended" : "Blocked"} {entry.target_email}</strong>
              <span>By {entry.actor_email} · {new Date(entry.created_at).toLocaleString()}</span>
            </article>
          ))}
          {audit.length === 0 && <p className="admin-hint">No restriction actions recorded yet.</p>}
        </div>
      </div>
      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}>
          <section className="dialog restriction-dialog" role="dialog" aria-modal="true" aria-labelledby="restriction-title">
            <button className="dialog-close account-close" type="button" aria-label="Close restriction form" onClick={() => setSelected(null)}>×</button>
            <p className="eyebrow">Restrict account</p>
            <h3 id="restriction-title">Block {selected.email}</h3>
            <form className="account-form" onSubmit={restrictClient}>
              <label>Restriction type
                <select value={restriction} onChange={(event) => setRestriction(event.target.value)}>
                  <option value="blocked">Permanent block</option>
                  <option value="suspended">Temporary suspension</option>
                </select>
              </label>
              {restriction === "suspended" && (
                <label>Suspension ends
                  <input type="datetime-local" min={localDateTime(new Date(Date.now() + 60_000))} value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} required />
                </label>
              )}
              <label>Private administrative note
                <textarea rows={3} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Only administrators can view this note." />
              </label>
              <p className="admin-hint">The client will lose access to sign-in, messages, and media uploads. This action is recorded.</p>
              <div className="form-actions">
                <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Applying…" : "Confirm restriction"}</button>
                <button className="button button-secondary" type="button" onClick={() => setSelected(null)}>Cancel</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
