import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { InstrumentGrid } from "@/components/InstrumentGrid";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "我的主页 · 七彩星光电子琴" },
      { name: "description", content: "选择乐器演奏、管理云端录音。" },
      { property: "og:title", content: "我的主页 · 七彩星光电子琴" },
      { property: "og:description", content: "用户与管理员主页。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  const { username, isAdmin } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();
  const out = async () => { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); nav({ to: "/login", replace: true }); };
  return (
    <Page bg={BG.home}>
      <div className="flex flex-col items-center gap-3 px-4 py-6">
        <h1 className="text-3xl">你好，{username}{isAdmin ? "（管理员）" : ""}</h1>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/recordings" className="ghost-btn">云端录音</Link>
          {isAdmin && <Link to="/admin" className="ghost-btn">用户管理</Link>}
          <button className="ghost-btn" onClick={out}>退出登录</button>
        </div>
      </div>
      <InstrumentGrid />
    </Page>
  );
}
