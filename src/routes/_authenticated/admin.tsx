import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { decideResetRequest, listResetRequests, listUsers } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "用户管理 · 七彩星光电子琴" },
      { name: "description", content: "管理员审核用户的重设密码申请。" },
      { property: "og:title", content: "用户管理 · 七彩星光电子琴" },
      { property: "og:description", content: "管理员后台。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const list = useServerFn(listUsers);
  const listReq = useServerFn(listResetRequests);
  const decide = useServerFn(decideResetRequest);
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const { data = [], error, isLoading } = useQuery({ queryKey: ["admin-users"], queryFn: () => list() });
  const reqs = useQuery({ queryKey: ["admin-reset-requests"], queryFn: () => listReq(), refetchInterval: 10000 });
  const act = async (requestId: string, approve: boolean) => {
    try {
      const r = await decide({ data: { requestId, approve } });
      setMsg(approve ? (r.approved ? "已批准，用户可在其设备上设置新密码（1 小时内有效）" : "该用户名不存在，已自动拒绝") : "已拒绝");
    } catch (e) { setMsg((e as Error).message); }
    qc.invalidateQueries({ queryKey: ["admin-reset-requests"] });
  };
  return (
    <Page bg={BG.home} back="/home">
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-4">
        <h1 className="text-center text-3xl">用户管理</h1>
        <h2 className="text-center text-2xl">重设密码申请</h2>
        <p className="text-center text-sm">请先通过电话或当面确认是用户本人，并核对对方告诉你的核对码一致后再批准</p>
        {msg && <p className="text-center">{msg}</p>}
        {reqs.isLoading && <p className="text-center">加载中…</p>}
        {reqs.error && <p className="text-center">{(reqs.error as Error).message}</p>}
        {reqs.data?.length === 0 && <p className="text-center text-sm">暂无待处理申请</p>}
        {reqs.data?.map((r) => (
          <div key={r.id} className="ghost-box space-y-2 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg">{r.username}{!r.exists && "（用户不存在）"}</span>
              <span className="text-xl tracking-widest">核对码 {r.code}</span>
            </div>
            <div className="text-xs">{new Date(r.created_at).toLocaleString()}</div>
            <div className="flex gap-2">
              <button className="ghost-btn !py-1 text-base" disabled={!r.exists} onClick={() => act(r.id, true)}>核实无误，批准</button>
              <button className="ghost-btn !py-1 text-base" onClick={() => act(r.id, false)}>拒绝</button>
            </div>
          </div>
        ))}
        <h2 className="pt-4 text-center text-2xl">全部用户</h2>
        {isLoading && <p className="text-center">加载中…</p>}
        {error && <p className="text-center">{(error as Error).message}</p>}
        {data.map((u) => (
          <div key={u.id} className="ghost-box rounded-2xl p-4">
            <span className="text-lg">{u.username}</span>
          </div>
        ))}
      </div>
    </Page>
  );
}
