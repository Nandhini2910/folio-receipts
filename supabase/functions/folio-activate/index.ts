// The one-time invitation authenticates this endpoint before a session exists.
// Only the database trigger can claim it. The admin credential stays here.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status: number) =>
  Response.json({ ok: status === 200 }, { status, headers });
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply(405);
  try {
    const { username, password, code } = await request.json();
    if (
      typeof username !== "string" ||
      !/^[a-z0-9_]{3,32}$/.test(username) ||
      typeof password !== "string" ||
      password.length < 12 ||
      new TextEncoder().encode(password).length > 72 ||
      typeof code !== "string" ||
      !/^[a-f0-9]{32}$/.test(code)
    )
      return reply(400);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(code),
    );
    const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!key) return reply(503);
    const result = await fetch(
      Deno.env.get("SUPABASE_URL") + "/auth/v1/admin/users",
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: username + "@folio.invalid",
          password,
          email_confirm: true,
          user_metadata: { folio_invitation: fingerprint },
        }),
      },
    );
    await result.body?.cancel();
    return reply(result.ok ? 200 : 403);
  } catch {
    return reply(400);
  }
});
