import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { resetWithToken } from "@/lib/account.functions";

export const Route = createFileRoute("/reset-password")({
  validateSearch: z.object({ token: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "重设密码 · 七彩星光电子琴" },
      { name: "description", content: "使用管理员提供的链接重设密码。" },
      { property: "og:title", content: "重设密码 · 七彩星光电子琴" },
      { property: "og:description", content: "管理员重设密码链接。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const { token } = Route.useSearch();
  const reset = useServerFn(resetWithToken);
  const [p, setP] = useState(""); const [p2, setP2] = useState("");
  const [msg, setMsg] = useState(""); const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (p.length < 6) return setMsg("密码至少 6 位");
    if (p !== p2) return setMsg("两次密码不一致");
    const r = await reset({ data: { token: token ?? "", password: p } }).catch(() => ({ ok: false, error: "链接无效" } as const));
    if (r.ok) { setDone(true); setMsg(`密码已重设${"username" in r && r.username ? `（用户名：${r.username}）` : ""}`); }
    else setMsg("error" in r ? r.error ?? "失败" : "失败");
  };
  return (
    <Page bg={BG.login} back="/">
      <form onSubmit={submit} className="mx-auto flex max-w-sm flex-col gap-4 px-6 py-10">
        <h1 className="text-center text-4xl">重设密码</h1>
        {!token ? <p className="text-center">缺少重设链接，请联系管理员获取</p> : !done && <>
          <input className="ghost-input" type="password" placeholder="新密码" value={p} onChange={(e) => setP(e.target.value)} />
          <input className="ghost-input" type="password" placeholder="确认新密码" value={p2} onChange={(e) => setP2(e.target.value)} />
          <button className="ghost-btn">确认重设</button>
        </>}
        {msg && <p className="text-center">{msg}</p>}
        {done && <Link to="/login" className="ghost-btn text-center">去登录</Link>}
      </form>
    </Page>
  );
}
