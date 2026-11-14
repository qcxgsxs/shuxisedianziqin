import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_USERNAME, normalizeUsername, usernameToEmail } from "@/lib/username";
import { ensureAdmin } from "@/lib/account.functions";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "登录 · 七彩星光电子琴" },
      { name: "description", content: "登录七彩星光电子琴，使用云端录音功能。" },
      { property: "og:title", content: "登录 · 七彩星光电子琴" },
      { property: "og:description", content: "用户与管理员登录入口。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

function Login() {
  const nav = useNavigate();
  const ensure = useServerFn(ensureAdmin);
  const [u, setU] = useState(""); const [p, setP] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const name = normalizeUsername(u);
    try {
      if (name === ADMIN_USERNAME) await ensure({ data: { password: p } });
      const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(name), password: p });
      if (error) { setErr("用户名或密码错误"); return; }
      nav({ to: "/home" });
    } catch { setErr("登录失败，请稍后重试"); } finally { setBusy(false); }
  };
  return (
    <Page bg={BG.login} back="/">
      <form onSubmit={submit} className="mx-auto flex max-w-sm flex-col gap-4 px-6 py-10">
        <h1 className="text-center text-4xl">登录</h1>
        <input className="ghost-input" placeholder="用户名" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" />
        <input className="ghost-input" type="password" placeholder="密码" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" />
        {err && <p className="text-center">{err}</p>}
        <button className="ghost-btn" disabled={busy}>{busy ? "登录中…" : "登录"}</button>
        <p className="text-center text-sm">没有账号？<Link to="/register" className="underline">去注册</Link></p>
        <Link to="/reset-password" className="text-center text-xs">忘记密码？提交申请，由管理员核实后重设</Link>
      </form>
    </Page>
  );
}
