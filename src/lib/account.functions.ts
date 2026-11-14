import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ADMIN_USERNAME, normalizeUsername, usernameToEmail } from "./username";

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

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(text: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}
const claimSchema = z.string().regex(/^[a-f0-9]{64}$/);

// Step 1 (public): the person who forgot their password files a request from their own device.
// The claim secret stays in that browser; only a hash is stored. The response never reveals
// whether the username exists.
export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ username: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const username = normalizeUsername(data.username);
    const { data: prof } = await supabaseAdmin.from("profiles").select("id").eq("username", username).maybeSingle();
    const claim = hex(crypto.getRandomValues(new Uint8Array(32)));
    const code = String((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 1_000_000).padStart(6, "0");
    const { data: row, error } = await supabaseAdmin.from("password_reset_requests")
      .insert({ user_id: prof?.id ?? null, username, code, claim_hash: await sha256(claim) })
      .select("id").single();
    if (error || !row) throw new Error("提交失败，请稍后再试");
    return { requestId: row.id, code, claim };
  });

async function loadClaimed(requestId: string, claim: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin.from("password_reset_requests").select("*").eq("id", requestId).maybeSingle();
  if (!row || row.claim_hash !== (await sha256(claim))) return { supabaseAdmin, row: null };
  return { supabaseAdmin, row };
}

// The requester's browser polls its own request status (requires the claim secret).
export const checkPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ requestId: z.string().uuid(), claim: claimSchema }).parse(d))
  .handler(async ({ data }) => {
    const { row } = await loadClaimed(data.requestId, data.claim);
    if (!row) return { status: "invalid" as const };
    if (row.status !== "used" && row.status !== "rejected" && new Date(row.expires_at) < new Date()) return { status: "expired" as const };
    return { status: row.status as "pending" | "approved" | "used" | "rejected" };
  });

// Step 3 (public): after admin approval, only the original requester (holding the claim) can set the password.
export const completePasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ requestId: z.string().uuid(), claim: claimSchema, password: z.string().min(6).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin, row } = await loadClaimed(data.requestId, data.claim);
    if (!row || row.status !== "approved" || !row.user_id || new Date(row.expires_at) < new Date()) {
      return { ok: false, error: "申请无效、未获批准或已过期，请重新申请" };
    }
    const { data: claimed } = await supabaseAdmin.from("password_reset_requests")
      .update({ status: "used" }).eq("id", row.id).eq("status", "approved").select("id");
    if (!claimed?.length) return { ok: false, error: "该申请已使用" };
    const { error } = await supabaseAdmin.auth.admin.updateUserById(row.user_id, { password: data.password });
    if (error) return { ok: false, error: "重设失败，请重新申请" };
    return { ok: true, username: row.username };
  });

// Step 2 (admin): review pending requests and approve only after confirming the person and their code.
export const listResetRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("password_reset_requests")
      .select("id, username, code, user_id, status, created_at, expires_at")
      .eq("status", "pending").gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("读取申请失败");
    return (data ?? []).map((r) => ({ id: r.id, username: r.username, code: r.code, exists: !!r.user_id, created_at: r.created_at }));
  });

export const decideResetRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ requestId: z.string().uuid(), approve: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("password_reset_requests").select("user_id, status").eq("id", data.requestId).maybeSingle();
    if (!row || row.status !== "pending") throw new Error("申请不存在或已处理");
    const approve = data.approve && !!row.user_id;
    const { error } = await supabaseAdmin.from("password_reset_requests").update(
      approve
        ? { status: "approved", approved_at: new Date().toISOString(), expires_at: new Date(Date.now() + 3600 * 1000).toISOString() }
        : { status: "rejected" },
    ).eq("id", data.requestId).eq("status", "pending");
    if (error) throw new Error("操作失败");
    return { ok: true, approved: approve };
  });
