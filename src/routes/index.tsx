import { createFileRoute, Link } from "@tanstack/react-router";
import { Page } from "@/components/Page";
import { BG, INSTRUMENTS } from "@/lib/instruments";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "七彩星光电子琴 · 多乐器在线演奏" },
      { name: "description", content: "钢琴 88 键、吉他、小提琴、中提琴、大提琴、二胡等乐器在线演奏，登录后录音存云端。" },
      { property: "og:title", content: "七彩星光电子琴" },
      { property: "og:description", content: "多乐器在线演奏，录音保存云端。" },
    ],
  }),
  component: Index,
});

export function InstrumentGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 px-4 pb-10 sm:grid-cols-3 lg:grid-cols-4">
      {INSTRUMENTS.map((i) => (
        <Link key={i.id} to="/play/$id" params={{ id: i.id }} className="ghost-box rounded-2xl p-4">
          <div className="text-2xl">{i.name}</div>
          <div className="mt-1 text-xs">{i.desc}</div>
        </Link>
      ))}
    </div>
  );
}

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
    </Page>
  );
}
