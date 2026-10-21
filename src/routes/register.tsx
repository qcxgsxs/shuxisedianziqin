import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_USERNAME, isValidUsername, normalizeUsername, usernameToEmail } from "@/lib/username";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "注册 · 七彩星光电子琴" },
      { name: "description", content: "用用户名和密码注册七彩星光电子琴账号。" },
      { property: "og:title", content: "注册 · 七彩星光电子琴" },
      { property: "og:description", content: "注册后可使用云端录音。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Register,
});

function Register() {
  const nav = useNavigate();
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [p2, setP2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const name = normalizeUsername(u);
    if (!isValidUsername(name)) return setErr("用户名需 3–24 位，仅限小写字母、数字、下划线");
    if (name === ADMIN_USERNAME) return setErr("该用户名不可用");
    if (p.length < 6) return setErr("密码至少 6 位");
    if (p !== p2) return setErr("两次密码不一致");
    setBusy(true);
    const { error } = await supabase.auth.signUp({ email: usernameToEmail(name), password: p, options: { data: { username: name } } });
    setBusy(false);
    if (error) return setErr(error.message.includes("registered") ? "用户名已被注册" : error.message);
    nav({ to: "/home" });
  };
  return (
    <Page bg={BG.register} back="/">
      <form onSubmit={submit} className="mx-auto flex max-w-sm flex-col gap-4 px-6 py-10">
        <h1 className="text-center text-4xl">注册</h1>
        <input className="ghost-input" placeholder="用户名" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" />
        <input className="ghost-input" type="password" placeholder="密码" value={p} onChange={(e) => setP(e.target.value)} autoComplete="new-password" />
        <input className="ghost-input" type="password" placeholder="确认密码" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" />
        {err && <p className="text-center">{err}</p>}
        <button className="ghost-btn" disabled={busy}>{busy ? "注册中…" : "注册"}</button>
        <p className="text-center text-sm">已有账号？<Link to="/login" className="underline">去登录</Link></p>
        <p className="text-center text-xs">忘记密码需联系管理员获取重设密码链接</p>
      </form>
    </Page>
  );
}
