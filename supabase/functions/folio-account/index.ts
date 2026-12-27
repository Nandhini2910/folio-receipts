// Public registration and password-confirmed self-deletion. Never accept
// a caller-supplied user ID or expose admin responses to the client.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status: number) =>
  Response.json({ ok: status === 200 }, { status, headers });
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const encode = (value: string) => new TextEncoder().encode(value);
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405);
  const base = Deno.env.get("SUPABASE_URL")!;
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  if (!secret || !base || !anon) return reply(503);
  const adminHeaders = {
    apikey: secret,
    Authorization: "Bearer " + secret,
    "Content-Type": "application/json",
  };
  try {
    if (Number(req.headers.get("content-length")) > 2048) return reply(413);
    const body = await req.json();
    const { action, password } = body;
    if (
      typeof password !== "string" ||
      !password ||
      encode(password).length > 72
    )
      return reply(400);
    if (action === "register") {
      if (
        typeof body.username !== "string" ||
        !/^[a-z0-9_]{3,32}$/.test(body.username) ||
        password.trim().length < 12
      )
        return reply(400);
      const proof = hex(crypto.getRandomValues(new Uint8Array(32)));
      const fingerprint = hex(
        new Uint8Array(await crypto.subtle.digest("SHA-256", encode(proof))),
      );
      const reserve = await fetch(
        base + "/rest/v1/rpc/folio_reserve_registration",
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({ fingerprint_hex: fingerprint }),
        },
      );
      if (!reserve.ok) return reply(503);
      if ((await reserve.json()) !== true) return reply(429);
      const result = await fetch(base + "/auth/v1/admin/users", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          email: body.username + "@folio.invalid",
          password,
          email_confirm: true,
          user_metadata: { folio_invitation: proof },
        }),
      });
      await result.body?.cancel();
      return reply(result.ok ? 200 : result.status === 422 ? 409 : 503);
    }
    if (action !== "delete" || body.confirm !== "DELETE") return reply(400);
    const bearer = req.headers.get("Authorization");
    if (!bearer?.startsWith("Bearer ")) return reply(401);
    const current = await fetch(base + "/auth/v1/user", {
      headers: { apikey: anon, Authorization: bearer },
    });
    if (!current.ok) return reply(401);
    const user = await current.json();
    if (!user.id || !user.email?.endsWith("@folio.invalid")) return reply(403);
    const login = await fetch(base + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: anon, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password }),
    });
    if (login.status === 429) return reply(429);
    if (!login.ok || (await login.json()).user?.id !== user.id)
      return reply(403);
    const removed = await fetch(
      base + "/auth/v1/admin/users/" + encodeURIComponent(user.id),
      {
        method: "DELETE",
        headers: adminHeaders,
        body: JSON.stringify({ should_soft_delete: false }),
      },
    );
    await removed.body?.cancel();
    return reply(removed.ok ? 200 : 503);
  } catch {
    return reply(400);
  }
});
