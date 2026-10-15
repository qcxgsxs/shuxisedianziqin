import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_USERNAME, usernameToEmail } from "./username";

// Creates/repairs the built-in admin account when the correct admin password is supplied.
export const ensureAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().min(1).max(500) }).parse(d))
  .handler(async ({ data }) => {
    const expected = process.env["ADMIN_PASSWORD"];
    if (!expected || data.password !== expected) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = usernameToEmail(ADMIN_USERNAME);
    const { data: prof } = await supabaseAdmin.from("profiles").select("id").eq("username", ADMIN_USERNAME).maybeSingle();
    let id = prof?.id;
    if (!id) {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email, password: expected, email_confirm: true, user_metadata: { username: ADMIN_USERNAME },
      });
      if (error) throw new Error(error.message);
      id = created.user.id;
    } else {
      await supabaseAdmin.auth.admin.updateUserById(id, { password: expected });
    }
    await supabaseAdmin.from("user_roles").upsert({ user_id: id, role: "admin" }, { onConflict: "user_id,role" });
    return { ok: true };
  });

async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("仅管理员可操作");
}

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("profiles").select("id, username, created_at").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createResetLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const expires = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const { error } = await supabaseAdmin.from("password_reset_tokens").insert({ token, user_id: data.userId, expires_at: expires });
    if (error) throw new Error(error.message);
    return { token, expires };
  });

export const resetWithToken = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(6).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("password_reset_tokens").select("*").eq("token", data.token).maybeSingle();
    if (!row || row.used || new Date(row.expires_at) < new Date()) return { ok: false, error: "链接无效或已过期，请联系管理员重新获取" };
    const { data: prof } = await supabaseAdmin.from("profiles").select("username").eq("id", row.user_id).maybeSingle();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(row.user_id, { password: data.password });
    if (error) return { ok: false, error: error.message };
    await supabaseAdmin.from("password_reset_tokens").update({ used: true }).eq("token", data.token);
    return { ok: true, username: prof?.username ?? "" };
  });
