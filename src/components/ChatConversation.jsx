import React, { useCallback, useEffect, useRef, useState } from "react";
import ChatInput from "./ChatInput.jsx";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

function getFileExtension(file, mediaType) {
  const originalExtension = file.name?.split(".").pop()?.toLowerCase();
  if (originalExtension && /^[a-z0-9]{1,10}$/.test(originalExtension)) return originalExtension;
  if (mediaType === "audio") return "webm";
  return file.type.split(";")[0]?.split("/")[1]
    ?.replace("vnd.openxmlformats-officedocument.wordprocessingml.document", "docx") || "bin";
}

function ChatMessage({ message, isOwn }) {
  const body = message.content?.trim();
  return (
    <article className={`chat-message ${isOwn ? "chat-message-own" : "chat-message-other"}`}>
      {body && <div className="chat-message-bubble">{body}</div>}
      {message.media_url && (
        <div className="chat-message-media">
          {message.media_type === "image" && <a href={message.media_url} target="_blank" rel="noreferrer"><img src={message.media_url} alt="Shared image" /></a>}
          {message.media_type === "video" && <video src={message.media_url} controls playsInline preload="metadata">Your browser does not support video playback.</video>}
          {message.media_type === "audio" && <audio src={message.media_url} controls preload="metadata">Your browser does not support audio playback.</audio>}
          {message.media_type === "file" && <a className="chat-file-link" href={message.media_url} target="_blank" rel="noreferrer" download>Download attachment</a>}
        </div>
      )}
      <time className="chat-message-time" dateTime={message.created_at}>
        {new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
      </time>
    </article>
  );
}

export default function ChatConversation({ supabase, currentUser, isAdmin = false, conversationId = null, hideHeader = false }) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const messageList = useRef(null);

  const loadMessages = useCallback(async () => {
    let query = supabase.from("messages").select("id,sender_id,recipient_id,content,media_url,media_type,created_at");
    if (isAdmin && conversationId) {
      query = query.or(`sender_id.eq.${conversationId},recipient_id.eq.${conversationId}`);
    }
    const { data, error: loadError } = await query.order("created_at", { ascending: true });
    if (loadError) throw loadError;
    setMessages(data ?? []);
  }, [conversationId, isAdmin, supabase]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError("");
    loadMessages().catch((loadError) => {
      if (active) setError(`Could not load messages: ${loadError.message}`);
    }).finally(() => {
      if (active) setIsLoading(false);
    });

    const channel = supabase.channel(`messages-${currentUser.id}-${conversationId || "client"}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        loadMessages().catch((loadError) => {
          if (active) setError(`Could not refresh messages: ${loadError.message}`);
        });
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" && active) setError("Live message updates could not be connected.");
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [conversationId, currentUser.id, loadMessages, supabase]);

  useEffect(() => {
    messageList.current?.scrollTo({ top: messageList.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const insertMessage = async ({ content, file = null, mediaType = "text" }) => {
    setError("");
    let mediaPath;
    let mediaUrl = null;
    try {
      if (file) {
        if (file.size > MAX_UPLOAD_BYTES) throw new Error("Files must be 20 MB or smaller.");
        const extension = getFileExtension(file, mediaType);
        const unique = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
        mediaPath = `${currentUser.id}/${Date.now()}-${unique}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("chat-media").upload(mediaPath, file, {
          contentType: file.type.split(";")[0] || "audio/webm",
          upsert: false,
        });
        if (uploadError) throw uploadError;
        mediaUrl = supabase.storage.from("chat-media").getPublicUrl(mediaPath).data.publicUrl;
      }

      const { error: insertError } = await supabase.from("messages").insert({
        sender_id: currentUser.id,
        recipient_id: isAdmin ? conversationId : null,
        content,
        media_url: mediaUrl,
        media_type: mediaType,
      });
      if (insertError) throw insertError;
      void loadMessages().catch((loadError) => setError(`Message was sent, but the conversation could not refresh: ${loadError.message}`));
    } catch (sendError) {
      if (mediaPath) {
        try {
          const { error: cleanupError } = await supabase.storage.from("chat-media").remove([mediaPath]);
          if (cleanupError) console.error("Could not remove an unlinked chat upload:", cleanupError.message);
        } catch (cleanupError) {
          console.error("Could not remove an unlinked chat upload:", cleanupError.message);
        }
      }
      setError(`Could not send message: ${sendError.message}`);
    }
  };

  const uploadMedia = async (file, mediaType) => {
    setIsUploading(true);
    try {
      await insertMessage({ content: "", file, mediaType });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className={`chat-page chat-conversation${hideHeader ? " chat-conversation-no-header" : ""}`}>
    {!hideHeader && <header className="chat-header">
      <div className="chat-avatar" aria-hidden="true">🐾</div>
      <div className="chat-header-info"><strong>{isAdmin ? "Client conversation" : "Puppy Haven"}</strong><span>Private adoption chat</span></div>
    </header>}
      <div className="chat-message-list" ref={messageList} aria-live="polite" aria-label="Messages">
        {isLoading ? <p className="chat-empty-state">Loading messages...</p> : messages.length === 0 ? (
          <p className="chat-empty-state">Start the conversation with Puppy Haven.</p>
        ) : messages.map((message) => (
          <ChatMessage key={message.id} message={message} isOwn={message.sender_id === currentUser.id} />
        ))}
      </div>
      {error && <p className="chat-error" role="alert">{error}</p>}
      <ChatInput
        isUploading={isUploading}
        onSend={(content) => insertMessage({ content })}
        onUpload={uploadMedia}
        onError={setError}
      />
    </div>
  );
}
