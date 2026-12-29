# Puppy Haven for Adoption

## Supabase account restrictions

The site uses Supabase Auth for client accounts, messages, private media uploads, and the administrator dashboard. Configure a Supabase project before enabling these features:

1. Copy `.env.example` to `.env.local` and set the project URL and publishable anon key. Never put a service-role key in the browser.
2. Apply `supabase/migrations/20261228153000_client_restrictions.sql` to the project.
3. Create your administrator account through the site, then add its Auth user UUID in the Supabase SQL editor:

   ```sql
   insert into public.site_admins (user_id)
   values ('YOUR-AUTH-USER-UUID');
   ```

   Keep this table limited to trusted administrators. Only a project owner/service role should add administrators.
4. Deploy `supabase/functions/manage-client-restriction` and configure its `SITE_ORIGIN` secret to your website origin. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.
5. In Supabase Auth settings, enable the email/password provider and set **Site URL** to the production website origin. Add **Redirect URLs** for local development (`http://localhost:5173/**` and `http://localhost:4173/**`), the production origin, and the Vercel preview pattern (for example, `https://*-<team>.vercel.app/**`, adjusted to match the actual project/team URLs). The app sends the current origin as the confirmation and password-reset callback, so each preview origin must match an allowed redirect URL.
6. Check **Authentication > Providers > Email** to confirm whether **Confirm email** is enabled. If it is, users must open the confirmation email before signing in. Verify the email template's confirmation link returns to the application. Password-reset links return to the same site and open the change-password form.

Administrators can view accounts, permanently block or temporarily suspend clients, save private notes, unblock accounts, and review the action history. Supabase Auth bans prevent blocked accounts from signing in; database policies deny restricted users from sending messages or reading/writing their private media. A database trigger also prevents a blocked email address from registering again. Do not expose the service-role key or grant client access to the administrator tables.

Temporary suspensions expire automatically. The audit history remains available to administrators after an account is unblocked.
