import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import ResetPassword from "./components/ResetPassword.jsx";
import "./styles.css";
import { supabase, supabaseConfigurationError } from "./lib/supabase.js";

const isPasswordResetRoute = window.location.pathname.replace(/\/+$/, "") === "/reset-password";

createRoot(document.getElementById("root")).render(
  isPasswordResetRoute
    ? <ResetPassword supabase={supabase} configurationError={supabaseConfigurationError} />
    : <App />,
);
