import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BG } from "@/lib/instruments";

export function Page({ bg, children, back }: { bg: string; children: ReactNode; back?: string }) {
  return (
    <div className="photo-bg ghost-text" style={{ backgroundImage: `url(${bg})` }}>
      <header className="flex items-center gap-3 px-4 py-3">
        {back && <Link to={back} className="ghost-btn !px-3 !py-1 text-base">← 返回</Link>}
        <img src={BG.icon} alt="七彩星光电子琴" className="h-9 w-9 rounded-xl" />
        <span className="text-xl">七彩星光电子琴</span>
        <Link to="/scores" className="ml-auto shrink-0 text-sm underline">曲谱库</Link>
      </header>
      {children}
    </div>
  );
}
