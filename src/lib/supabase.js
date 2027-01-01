import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  || import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

let supabase = null;
let supabaseConfigurationError = !supabaseUrl || !supabaseAnonKey
  ? `Supabase is not configured. Set ${!supabaseUrl ? "VITE_SUPABASE_URL" : ""}${!supabaseUrl && !supabaseAnonKey ? " and " : ""}${!supabaseAnonKey ? "VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY" : ""} in the Vercel environment and redeploy.`
  : "";
if (supabaseUrl && supabaseAnonKey) {
  try {
    const url = new URL(supabaseUrl);
    if (url.protocol === "https:" || url.protocol === "http:") {
      const path = url.pathname.replace(/\/+$/, "");
      if (path && path !== "/rest/v1") {
        throw new Error("Use the Supabase project URL, not an API endpoint.");
      }
      url.pathname = "/";
      url.search = "";
      url.hash = "";
      supabase = createClient(url.toString().replace(/\/+$/, ""), supabaseAnonKey);
    } else {
      supabaseConfigurationError = "VITE_SUPABASE_URL must use HTTP or HTTPS.";
    }
  } catch (error) {
    supabaseConfigurationError = `VITE_SUPABASE_URL is invalid: ${error.message}`;
  }
}

export { supabase, supabaseConfigurationError };
