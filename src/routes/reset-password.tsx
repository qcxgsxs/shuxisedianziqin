import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { checkPasswordReset, completePasswordReset, requestPasswordReset } from "@/lib/account.functions";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "忘记密码 · 七彩星光电子琴" },
      { name: "description", content: "提交重设密码申请，管理员核实本人后批准。" },
      { property: "og:title", content: "忘记密码 · 七彩星光电子琴" },
      { property: "og:description", content: "提交重设密码申请，经管理员批准后重设。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

const KEY = "qcxg-reset-request";
type Pending = { requestId: string; code: string; claim: string; username: string };
type Status = "pending" | "approved" | "used" | "rejected" | "expired" | "invalid";

function Reset() {
  const request = useServerFn(requestPasswordReset);
  const check = useServerFn(checkPasswordReset);
  const complete = useServerFn(completePasswordReset);
  const [pending, setPending] = useState<Pending | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [username, setUsername] = useState("");
  const [p, setP] = useState(""); const [p2, setP2] = useState("");
  const [msg, setMsg] = useState(""); const [done, setDone] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setPending(JSON.parse(raw)); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!pending || done) return;
    let alive = true;
    const poll = async () => {
      const r = await check({ data: { requestId: pending.requestId, claim: pending.claim } }).catch(() => null);
      if (alive && r) setStatus(r.status);
    };
    poll();
    const t = setInterval(poll, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [pending, done, check]);

  const clear = () => { localStorage.removeItem(KEY); setPending(null); setStatus(null); setMsg(""); };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return setMsg("请输入用户名");
    try {
      const r = await request({ data: { username } });
      const next = { ...r, username: username.trim() };
      localStorage.setItem(KEY, JSON.stringify(next));
      setPending(next); setStatus("pending"); setMsg("");
    } catch { setMsg("提交失败，请稍后再试"); }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    if (p.length < 6) return setMsg("密码至少 6 位");
    if (p !== p2) return setMsg("两次密码不一致");
    const r = await complete({ data: { requestId: pending.requestId, claim: pending.claim, password: p } })
      .catch(() => ({ ok: false, error: "重设失败" } as const));
    if (r.ok) { localStorage.removeItem(KEY); setDone(true); setMsg(`密码已重设（用户名：${"username" in r ? r.username : ""}）`); }
    else setMsg("error" in r ? r.error ?? "失败" : "失败");
  };

  return (
    <Page bg={BG.login} back="/">
      <div className="mx-auto flex max-w-sm flex-col gap-4 px-6 py-10">
        <h1 className="text-center text-4xl">忘记密码</h1>
        {done ? (
          <Link to="/login" className="ghost-btn text-center">去登录</Link>
        ) : !pending ? (
          <form onSubmit={submitRequest} className="flex flex-col gap-4">
            <p className="text-center text-sm">输入用户名提交申请，管理员核实是你本人后批准，再在这台设备上设置新密码</p>
            <input className="ghost-input" placeholder="用户名" value={username} onChange={(e) => setUsername(e.target.value)} />
            <button className="ghost-btn">提交重设申请</button>
          </form>
        ) : status === "approved" ? (
          <form onSubmit={submitPassword} className="flex flex-col gap-4">
            <p className="text-center">管理员已批准，请在 1 小时内设置新密码</p>
            <input className="ghost-input" type="password" placeholder="新密码" value={p} onChange={(e) => setP(e.target.value)} />
            <input className="ghost-input" type="password" placeholder="确认新密码" value={p2} onChange={(e) => setP2(e.target.value)} />
            <button className="ghost-btn">确认重设</button>
          </form>
        ) : status === "pending" || status === null ? (
          <div className="flex flex-col gap-3 text-center">
            <p>申请已提交（用户名：{pending.username}）</p>
            <p className="text-sm">请联系管理员，并告诉他你的核对码：</p>
            <p className="text-4xl tracking-widest">{pending.code}</p>
            <p className="text-sm">请保持此页面，批准后会自动出现设置新密码的表单</p>
            <button className="ghost-btn" onClick={clear}>取消申请</button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 text-center">
            <p>{status === "rejected" ? "申请未通过" : status === "used" ? "该申请已使用" : "申请已过期或无效"}</p>
            <button className="ghost-btn" onClick={clear}>重新申请</button>
          </div>
        )}
        {msg && <p className="text-center">{msg}</p>}
      </div>
    </Page>
  );
}
