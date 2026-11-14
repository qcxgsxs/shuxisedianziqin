import { createFileRoute, Link } from "@tanstack/react-router";
import { Page } from "@/components/Page";
import { BG } from "@/lib/instruments";
import { InstrumentGrid } from "@/components/InstrumentGrid";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "七彩星光电子琴 · 多乐器在线演奏" },
      { name: "description", content: "钢琴 88 键、吉他、小提琴、中提琴、大提琴、二胡等乐器在线演奏，登录后录音存云端。" },
      { property: "og:title", content: "七彩星光电子琴" },
      { property: "og:description", content: "多乐器在线演奏，录音保存云端。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, ready } = useSession();
  return (
    <Page bg={BG.home}>
      <div className="flex flex-col items-center gap-4 px-4 py-6">
        <img src={BG.icon} alt="七彩星光电子琴图标" className="h-24 w-24 rounded-3xl" />
        <h1 className="text-4xl">七彩星光电子琴</h1>
        {ready && (user
          ? <Link to="/home" className="ghost-btn">进入我的主页</Link>
          : <div className="flex gap-3"><Link to="/login" className="ghost-btn">登录</Link><Link to="/register" className="ghost-btn">注册</Link></div>)}
      </div>
      <InstrumentGrid />
      <div className="py-5 text-center"><Link to="/scores" className="ghost-btn">免费曲谱库</Link></div>
    </Page>
  );
}
