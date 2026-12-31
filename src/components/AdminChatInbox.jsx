import React, { useCallback, useEffect, useState } from "react";
import ChatConversation from "./ChatConversation.jsx";

export default function AdminChatInbox({ supabase, currentUser }) {
  const [conversationIds, setConversationIds] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");

  const loadConversations = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("messages")
      .select("sender_id,recipient_id");
    if (loadError) throw loadError;
    const ids = [...new Set((data ?? []).flatMap((message) => [
      message.sender_id !== currentUser.id ? message.sender_id : null,
      message.recipient_id,
    ]).filter(Boolean))];
    setConversationIds(ids);
    setSelectedId((current) => current && ids.includes(current) ? current : ids[0] ?? "");
  }, [currentUser.id, supabase]);

  useEffect(() => {
    let active = true;
    loadConversations().catch((loadError) => {
      if (active) setError(`Could not load conversations: ${loadError.message}`);
    });
    const channel = supabase.channel(`admin-inbox-${currentUser.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        loadConversations().catch((loadError) => {
          if (active) setError(`Could not refresh conversations: ${loadError.message}`);
        });
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [currentUser.id, loadConversations, supabase]);

  return (
    <section className="admin-chat-inbox">
      <h3>Client messages</h3>
      {error && <p className="storage-error" role="alert">{error}</p>}
      {conversationIds.length === 0 ? <p className="admin-hint">No client conversations yet.</p> : (
        <>
          <label className="chat-conversation-picker">
            Select client
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              {conversationIds.map((id) => <option key={id} value={id}>{id}</option>)}
            </select>
          </label>
          {selectedId && <div className="admin-chat-thread"><ChatConversation supabase={supabase} currentUser={currentUser} isAdmin conversationId={selectedId} hideHeader /></div>}
        </>
      )}
    </section>
  );
}
