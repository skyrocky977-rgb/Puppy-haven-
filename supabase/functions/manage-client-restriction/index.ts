import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond({ error: "Sign in as an administrator." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("ADMIN_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return respond({ error: "Server configuration is incomplete." }, 500);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const callerClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) return respond({ error: "Your session is invalid or has expired." }, 401);

  const { data: adminRow, error: adminError } = await adminClient
    .from("site_admins")
    .select("user_id")
    .eq("user_id", callerData.user.id)
    .maybeSingle();
  if (adminError) return respond({ error: "Could not verify administrator access." }, 500);
  if (!adminRow) return respond({ error: "Administrator access is required." }, 403);

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return respond({ error: "Request body must be valid JSON." }, 400);
  }

  if (payload.action === "list") {
    const [restrictionsResult, adminsResult] = await Promise.all([
      adminClient.from("client_restrictions").select("user_id, status, suspended_until, private_note"),
      adminClient.from("site_admins").select("user_id"),
    ]);
    if (restrictionsResult.error) return respond({ error: `Could not load restrictions: ${restrictionsResult.error.message}` }, 500);
    if (adminsResult.error) return respond({ error: `Could not load administrator accounts: ${adminsResult.error.message}` }, 500);

    const users = [];
    for (let page = 1; page <= 100; page += 1) {
      const usersResult = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (usersResult.error) return respond({ error: `Could not load client accounts: ${usersResult.error.message}` }, 500);
      users.push(...usersResult.data.users);
      if (usersResult.data.users.length < 1000) break;
      if (page === 100) return respond({ error: "Too many accounts to display in one request." }, 500);
    }

    const restrictions = new Map(restrictionsResult.data.map((row) => [row.user_id, row]));
    const adminIds = new Set(adminsResult.data.map((row) => row.user_id));
    const now = Date.now();
    return respond({
      clients: users.filter((user) => !adminIds.has(user.id)).map((user) => {
        const accountRestriction = restrictions.get(user.id) ?? null;
        const isExpired = accountRestriction?.status === "suspended"
          && new Date(accountRestriction.suspended_until).getTime() <= now;
        return {
          id: user.id,
          email: user.email ?? "",
          restriction: isExpired ? null : accountRestriction,
        };
      }),
    });
  }

  if (typeof payload.userId !== "string") return respond({ error: "A client account is required." }, 400);
  if (payload.userId === callerData.user.id) return respond({ error: "You cannot restrict your own administrator account." }, 400);

  const { data: targetData, error: targetError } = await adminClient.auth.admin.getUserById(payload.userId);
  if (targetError || !targetData.user?.email) return respond({ error: "Client account was not found." }, 404);
  const { data: targetAdmin, error: targetAdminError } = await adminClient
    .from("site_admins")
    .select("user_id")
    .eq("user_id", payload.userId)
    .maybeSingle();
  if (targetAdminError) return respond({ error: "Could not verify the target account role." }, 500);
  if (targetAdmin) return respond({ error: "Administrator accounts cannot be restricted from the client dashboard." }, 400);
  const targetEmail = targetData.user.email;

  if (payload.action === "restrict") {
    const status = payload.status;
    if (status !== "blocked" && status !== "suspended") return respond({ error: "Choose a permanent block or temporary suspension." }, 400);
    const privateNote = typeof payload.privateNote === "string" ? payload.privateNote.trim() : "";
    if (privateNote.length > 2000) return respond({ error: "Administrative notes must be 2,000 characters or fewer." }, 400);

    let suspendedUntil: string | null = null;
    let banDuration = "876000h";
    if (status === "suspended") {
      if (typeof payload.expiresAt !== "string") return respond({ error: "Set an end time for the suspension." }, 400);
      const expiry = new Date(payload.expiresAt);
      if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) {
        return respond({ error: "The suspension end time must be in the future." }, 400);
      }
      suspendedUntil = expiry.toISOString();
      banDuration = `${Math.max(1, Math.ceil((expiry.getTime() - Date.now()) / 1000))}s`;
    }

    const { error: restrictionError } = await adminClient.rpc("record_client_restriction", {
      p_user_id: payload.userId,
      p_email: targetEmail,
      p_actor_id: callerData.user.id,
      p_actor_email: callerData.user.email ?? "",
      p_action: status,
      p_suspended_until: suspendedUntil,
      p_private_note: privateNote,
    });
    if (restrictionError) return respond({ error: `Could not save the database restriction: ${restrictionError.message}` }, 500);
    const { error: banError } = await adminClient.auth.admin.updateUserById(payload.userId, { ban_duration: banDuration });
    if (banError) return respond({ error: `Database policies now deny messages and media, but sign-in could not be blocked: ${banError.message}` }, 500);
    return respond({ ok: true });
  }

  if (payload.action === "unblock") {
    const { error: unbanError } = await adminClient.auth.admin.updateUserById(payload.userId, { ban_duration: "none" });
    if (unbanError) return respond({ error: `Could not restore sign-in: ${unbanError.message}` }, 500);

    const { error: clearError } = await adminClient.rpc("record_client_restriction", {
      p_user_id: payload.userId,
      p_email: targetEmail,
      p_actor_id: callerData.user.id,
      p_actor_email: callerData.user.email ?? "",
      p_action: "unblocked",
      p_suspended_until: null,
      p_private_note: "",
    });
    if (clearError) return respond({ error: `Sign-in is restored, but the database restriction could not be cleared: ${clearError.message}` }, 500);
    return respond({ ok: true });
  }

  return respond({ error: "Unknown restriction action." }, 400);
});
