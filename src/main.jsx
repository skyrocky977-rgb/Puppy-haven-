import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import ChatPage from "./components/ChatPage.jsx";
import ResetPassword from "./components/ResetPassword.jsx";
import "./styles.css";
import { supabase, supabaseConfigurationError } from "./lib/supabase.js";

const isPasswordResetRoute = window.location.pathname.replace(/\/+$/, "") === "/reset-password";
const isChatRoute = window.location.pathname.replace(/\/+$/, "") === "/chat";

createRoot(document.getElementById("root")).render(
  isPasswordResetRoute
    ? <ResetPassword supabase={supabase} configurationError={supabaseConfigurationError} />
    : isChatRoute
      ? <ChatPage />
      : <App />,
);
