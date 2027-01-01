# Puppy Haven for Adoption

## Supabase account restrictions

The site uses Supabase Auth for client accounts, messages, private media uploads, and the administrator dashboard. Configure a Supabase project before enabling these features:

1. Copy `.env.example` to `.env.local` and set the base project URL (for example, `https://your-project.supabase.co`, without `/rest/v1`) and client key. The app accepts `VITE_SUPABASE_PUBLISHABLE_KEY` or the legacy `VITE_SUPABASE_ANON_KEY`. Never put a service-role key in the browser.
2. Apply `supabase/migrations/20261228153000_client_restrictions.sql` to the project.
3. Apply `supabase/migrations/20261231151400_chat_messages.sql` to enable private chat, realtime message updates, and the public `chat-media` bucket. The bucket URLs are public by design; do not upload sensitive documents.
4. Apply `supabase/migrations/20270101155800_puppy_post_media.sql` to enable public puppy galleries and the admin-only `puppy-media` uploads. Each managed post requires at least five photos and one video.
5. Apply `supabase/migrations/20270101170000_account_status_rpc.sql` to refresh the account status RPC and reload the PostgREST schema cache.
6. Open `/chat` after signing in to message Puppy Haven. Administrators can review and reply to client threads from the chat inbox.
7. Create your administrator account through the site, then add its Auth user UUID in the Supabase SQL editor:

   ```sql
   insert into public.site_admins (user_id)
   values ('YOUR-AUTH-USER-UUID');
   ```

   Keep this table limited to trusted administrators. Only a project owner/service role should add administrators.
8. Deploy `supabase/functions/manage-client-restriction` and configure its `SITE_ORIGIN` secret to your website origin. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.
9. In Supabase Auth settings, enable the email/password provider and set **Site URL** to `https://puppy-haven-lybs.vercel.app`. Add **Redirect URLs** for `http://localhost:5173/**`, `http://localhost:4173/**`, `https://puppy-haven-lybs.vercel.app/**`, and the matching Vercel preview URL pattern. Password-reset requests use `https://<current-origin>/reset-password`; the production URL must be explicitly allowed.
10. Check **Authentication > Providers > Email** to confirm whether **Confirm email** is enabled. If it is, users must open the confirmation email before signing in. Verify the email templates use Supabase's confirmation/reset token placeholders and that password-reset links return to `/reset-password`.
11. In Vercel, set `VITE_SUPABASE_URL` to the base project URL and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) to the project's client key for both **Production** and **Preview** environments. These are build-time Vite variables; redeploy after changing them. Merging to `main` triggers the production deployment when `main` is configured as the Vercel production branch.

If the Supabase hostname reports “server can't be found,” verify the project ref/URL in Supabase project settings and check DNS resolution from another network and device. A DNS lookup in this development environment also failed, so the application cannot yet confirm whether the endpoint is reachable. VPN, Private Relay, DNS filtering, or ISP filtering can block resolution; the app reports connection failures rather than presenting them as incorrect credentials.

Administrators can view accounts, permanently block or temporarily suspend clients, save private notes, unblock accounts, and review the action history. Supabase Auth bans prevent blocked accounts from signing in; database policies deny restricted users from sending messages or reading/writing their private media. A database trigger also prevents a blocked email address from registering again. Do not expose the service-role key or grant client access to the administrator tables.

Temporary suspensions expire automatically. The audit history remains available to administrators after an account is unblocked.

## Social profile links

The footer links to the official platform homepages by default. To point them to Puppy Haven's profiles, set any of these optional Vite variables to an HTTPS profile URL in the deployment environment:

- `VITE_TIKTOK_PROFILE_URL`
- `VITE_FACEBOOK_PROFILE_URL`
- `VITE_TELEGRAM_PROFILE_URL`
- `VITE_INSTAGRAM_PROFILE_URL`

Invalid or non-HTTPS values fall back to the matching platform homepage. Facebook and Telegram include direct website-share links; **Share website** uses the device share sheet when available and copies the site URL otherwise.
