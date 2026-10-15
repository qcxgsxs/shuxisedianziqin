import { Link } from "@tanstack/react-router";
import { INSTRUMENTS } from "@/lib/instruments";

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

