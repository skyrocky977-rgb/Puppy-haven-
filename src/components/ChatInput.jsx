import React, { useEffect, useRef, useState } from "react";

function Icon({ name, size = 22 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  const paths = {
    camera: <><path d="M14 4h-4L8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3" /></>,
    mic: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    smile: <><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></>,
    plus: <><circle cx="12" cy="12" r="10" /><path d="M12 8v8m-4-4h8" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    trash: <><path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6" /></>,
    stop: <><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function formatElapsed(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

export default function ChatInput({ isUploading, onSend, onUpload, onError }) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const cameraInput = useRef(null);
  const fileInput = useRef(null);
  const recorder = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const discardRecording = useRef(false);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!recording) return undefined;
    const timer = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => () => {
    discardRecording.current = true;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const uploadPickedFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const mediaType = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
        ? "video"
        : "file";
    void onUpload(file, mediaType);
  };

  const sendText = () => {
    const message = text.trim();
    if (!message || isUploading) return;
    setText("");
    void onSend(message);
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      onError("Voice recording is not supported by this browser.");
      return;
    }
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = nextStream;
      const nextRecorder = new MediaRecorder(nextStream);
      recorder.current = nextRecorder;
      chunks.current = [];
      discardRecording.current = false;
      nextRecorder.addEventListener("dataavailable", (event) => {
        if (event.data.size) chunks.current.push(event.data);
      });
      nextRecorder.addEventListener("stop", () => {
        nextStream.getTracks().forEach((track) => track.stop());
        stream.current = null;
        recorder.current = null;
        setRecording(false);
        if (discardRecording.current) return;
        const audio = new Blob(chunks.current, { type: nextRecorder.mimeType || "audio/webm" });
        if (audio.size) void onUpload(audio, "audio");
      }, { once: true });
      startedAt.current = Date.now();
      setElapsed(0);
      setRecording(true);
      nextRecorder.start();
    } catch (error) {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      recorder.current = null;
      onError(error.name === "NotAllowedError" || error.name === "PermissionDeniedError"
        ? "Microphone access was denied. Allow microphone access in your browser settings and try again."
        : `Could not start voice recording: ${error.message}`);
    }
  };

  const cancelRecording = () => {
    discardRecording.current = true;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    else {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setRecording(false);
    }
  };

  const stopRecording = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  return (
    <div className="chat-compose">
      <input
        ref={cameraInput}
        className="chat-hidden-input"
        type="file"
        accept="image/*,video/*"
        capture="environment"
        onChange={uploadPickedFile}
        aria-label="Take a photo or video"
      />
      <input
        ref={fileInput}
        className="chat-hidden-input"
        type="file"
        accept="image/*,video/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.doc,.docx"
        onChange={uploadPickedFile}
        aria-label="Choose a file to share"
      />
      <button
        className="chat-icon-button chat-camera-button"
        type="button"
        aria-label="Open camera"
        disabled={isUploading}
        onClick={() => cameraInput.current?.click()}
      >
        <Icon name="camera" size={25} />
      </button>

      <div className="chat-input-pill">
        {isUploading ? (
          <div className="chat-uploading" role="status">
            <span className="chat-spinner" aria-hidden="true" />
            <span>Uploading media...</span>
          </div>
        ) : recording ? (
          <div className="chat-recording">
            <span className="chat-recording-dot" aria-hidden="true" />
            <time>{formatElapsed(elapsed)}</time>
            <button className="chat-icon-button" type="button" aria-label="Discard recording" onClick={cancelRecording}>
              <Icon name="trash" />
            </button>
            <button className="chat-icon-button chat-stop-button" type="button" aria-label="Stop and send recording" onClick={stopRecording}>
              <Icon name="stop" />
            </button>
          </div>
        ) : (
          <>
            <input
              className="chat-text-input"
              type="text"
              maxLength={5000}
              placeholder="Message..."
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendText();
                }
              }}
              aria-label="Message"
            />
            {text.trim() ? (
              <button className="chat-send-button" type="button" onClick={sendText} aria-label="Send message">
                <span>Send</span><Icon name="send" size={19} />
              </button>
            ) : (
              <div className="chat-actions">
                <button className="chat-icon-button" type="button" aria-label="Record voice message" onClick={startRecording}>
                  <Icon name="mic" />
                </button>
                <button className="chat-icon-button" type="button" aria-label="Choose image, video, or document" onClick={() => fileInput.current?.click()}>
                  <Icon name="image" />
                </button>
                <div className="chat-emoji-wrap">
                  <button className="chat-icon-button" type="button" aria-label="Choose emoji" aria-expanded={showEmojiPicker} onClick={() => setShowEmojiPicker((visible) => !visible)}>
                    <Icon name="smile" />
                  </button>
                  {showEmojiPicker && (
                    <div className="chat-emoji-picker" role="group" aria-label="Emoji">
                      {["😀", "😊", "❤️", "🐶", "🐾", "👍"].map((emoji) => (
                        <button key={emoji} type="button" onClick={() => {
                          setText((current) => `${current}${emoji}`);
                          setShowEmojiPicker(false);
                        }}>{emoji}</button>
                      ))}
                    </div>
                  )}
                </div>
                <button className="chat-icon-button" type="button" aria-label="More upload options" onClick={() => fileInput.current?.click()}>
                  <Icon name="plus" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
