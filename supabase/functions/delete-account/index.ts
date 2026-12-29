// Delete my account (required by the App Store and Google Play): erases the signed-in user's files, backups,
// connection secrets and the auth user. Every table row goes with the user (foreign keys cascade on auth.users).
import { createClient } from "npm:@supabase/supabase-js@2.46.1";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

/** Every object under `prefix/` in a bucket (folders walked recursively). */
async function listAll(bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const it of data ?? []) {
      const path = `${prefix}/${it.name}`;
      if (it.id) out.push(path); else out.push(...(await listAll(bucket, path))); // no id = folder
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}
async function wipe(bucket: string, uid: string) {
  const paths = await listAll(bucket, uid);
  for (let i = 0; i < paths.length; i += 500) {
    const { error } = await db.storage.from(bucket).remove(paths.slice(i, i + 500));
    if (error) throw error;
  }
  return paths.length;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error: ue } = await db.auth.getUser(token);
    if (ue || !u.user) return json({ error: "Not signed in" }, 401);
    const body = await req.json().catch(() => ({}));
    if (body?.confirm !== "DELETE") return json({ error: "Confirmation missing" }, 400);
    const uid = u.user.id;

    const files = await wipe("files", uid);
    const backups = await wipe("backups", uid);
    // secrets that are keyed by user id (e.g. Google Drive connection) and social tokens of the user's accounts
    await db.from("app_secrets").delete().like("key", `%:${uid}`);
    const { data: accts } = await db.from("social_accounts").select("id").eq("owner_id", uid);
    if (accts?.length) await db.from("social_tokens").delete().in("account_id", accts.map((a) => a.id));

    const { error: de } = await db.auth.admin.deleteUser(uid);
    if (de) throw de;
    return json({ ok: true, files, backups });
  } catch (e) {
    console.error("delete-account", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
