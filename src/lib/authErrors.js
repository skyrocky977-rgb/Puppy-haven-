export function authErrorMessage(error) {
  const message = error?.message || String(error);
  const code = error?.code || "";

  if (/failed to fetch|networkerror|network request failed|load failed|enotfound|eai_again/i.test(message)) {
    return `Could not connect to Supabase (${message}). Check the project URL, DNS/network access, and deployment environment variables, then try again.`;
  }
  if (/email_not_confirmed/i.test(code) || /email not confirmed/i.test(message)) {
    return "Your email address has not been confirmed. Check your inbox for the confirmation link, then sign in.";
  }
  if (/invalid_credentials/i.test(code) || /invalid login credentials/i.test(message)) {
    return "The email or password is incorrect. Check both fields and try again.";
  }
  if (error?.status === 429 || /rate.?limit|too many requests|over_email_send_rate_limit|over_request_rate_limit/i.test(`${code} ${message}`)) {
    return `Supabase is rate limiting this request: ${message}`;
  }
  return message;
}
