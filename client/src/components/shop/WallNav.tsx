import { usePhone } from "@/hooks/usePhone";
import { cn } from "@/lib/utils";
import { brand, type WallId } from "@shared/brand.config";
import { useRef } from "react";

type Props = { wall: WallId; onWall: (id: WallId) => void };

function DesktopNav({ wall, onWall }: Props) {
  return (
    <nav data-ui aria-label="الأقسام" className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1.5">
      {brand.walls.map(w => {
        const on = w.id === wall;
        return (
          <button
            key={w.id}
            type="button"
            aria-current={on ? "true" : undefined}
            onClick={() => onWall(w.id)}
            className={cn(
              "h-14 rounded-full px-6 text-[16px] md:text-[18px] font-medium tracking-[-0.005em] transition-colors duration-300",
              on ? "bg-ink text-paper" : "text-ink hover:bg-ink/6",
            )}
          >
            {w.label}
          </button>
        );
      })}
    </nav>
  );
}

/** Phones: one label in the middle, its neighbours peeking. Swipe the bar or tap a neighbour. */
function PhoneNav({ wall, onWall }: Props) {
  const idx = brand.walls.findIndex(w => w.id === wall);
  const g = useRef<{ x: number; id: number } | null>(null);
  const step = (dir: number) => {
    const next = brand.walls[Math.min(brand.walls.length - 1, Math.max(0, idx + dir))];
    if (next && next.id !== wall) onWall(next.id);
  };
  return (
    <nav
      data-ui
      aria-label="الأقسام"
      className="glass pointer-events-auto relative h-[68px] w-full touch-pan-y overflow-hidden rounded-full"
      onPointerDown={e => (g.current = { x: e.clientX, id: e.pointerId })}
      onPointerUp={e => {
        const s = g.current;
        g.current = null;
        if (!s || s.id !== e.pointerId) return;
        const dx = e.clientX - s.x;
        if (Math.abs(dx) > 36) step(dx < 0 ? 1 : -1);
      }}
      onPointerCancel={() => (g.current = null)}
    >
      <div
        dir="ltr"
        className="absolute inset-0"
        style={{ maskImage: "linear-gradient(90deg, transparent 0, #000 16%, #000 84%, transparent 100%)", WebkitMaskImage: "linear-gradient(90deg, transparent 0, #000 16%, #000 84%, transparent 100%)" }}
      >
      {brand.walls.map((w, i) => {
        const off = i - idx;
        const on = off === 0;
        return (
          <button
            key={w.id}
            type="button"
            aria-current={on ? "true" : undefined}
            tabIndex={Math.abs(off) > 1 ? -1 : 0}
            onClick={() => onWall(w.id)}
            className={cn(
              "absolute top-1.5 h-14 -translate-x-1/2 whitespace-nowrap rounded-full px-6 text-[16px] md:text-[18px] font-medium transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
              on ? "bg-ink text-paper" : "text-ink/55",
              Math.abs(off) > 1 && "opacity-0",
            )}
            style={{ left: `${50 + off * 38}%` }}
          >
            {w.label}
          </button>
        );
      })}
      </div>
    </nav>
  );
}

export function WallNav(props: Props) {
  const phone = usePhone();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:pb-6">
      {phone ? <PhoneNav {...props} /> : <DesktopNav {...props} />}
    </div>
  );
}
