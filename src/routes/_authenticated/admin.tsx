import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { createResetLink, listUsers } from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "用户管理 · 七彩星光电子琴" },
      { name: "description", content: "管理员为用户生成重设密码链接。" },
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
  const mk = useServerFn(createResetLink);
  const [links, setLinks] = useState<Record<string, string>>({});
  const { data = [], error, isLoading } = useQuery({ queryKey: ["admin-users"], queryFn: () => list() });
  const gen = async (userId: string) => {
    const r = await mk({ data: { userId } });
    const url = `${window.location.origin}/reset-password?token=${r.token}`;
    setLinks((l) => ({ ...l, [userId]: url }));
    navigator.clipboard?.writeText(url).catch(() => {});
  };
  return (
    <Page bg={BG.home} back="/home">
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-4">
        <h1 className="text-center text-3xl">用户管理</h1>
        <p className="text-center text-sm">为忘记密码的用户生成重设链接（24 小时内有效，仅可使用一次），发送给用户即可</p>
        {isLoading && <p className="text-center">加载中…</p>}
        {error && <p className="text-center">{(error as Error).message}</p>}
        {data.map((u) => (
          <div key={u.id} className="ghost-box space-y-2 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg">{u.username}</span>
              <button className="ghost-btn !py-1 text-base" onClick={() => gen(u.id)}>生成重设密码链接</button>
            </div>
            {links[u.id] && <div className="break-all text-xs">已复制：{links[u.id]}</div>}
          </div>
        ))}
      </div>
    </Page>
  );
}
