import { usePhone } from "@/hooks/usePhone";
import type { CatalogPiece } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { useShowroom } from "@/scene/store";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function HoverLabel({ byId }: { byId: Map<string, CatalogPiece> }) {
  const hover = useShowroom(s => s.hover);
  const show = useShowroom(s => s.mode === "3d" && s.focusedId === null);
  const { formatCents } = useCurrency();
  const p = hover ? byId.get(hover.id) : undefined;
  if (!hover || !p || !show) return null;
  const left = Math.min(window.innerWidth - 300, Math.max(12, hover.x + 18));
  return (
    <div
      className="glass pointer-events-none fixed z-30 flex h-12 items-center gap-3 rounded-full px-5 text-[16px] font-medium text-ink animate-in fade-in duration-200"
      style={{ left, top: hover.y - 64 }}
    >
      <span className="whitespace-nowrap">{p.title}</span>
      {p.status === "sold" ? (
        <span className="font-display text-rust">مباع</span>
      ) : p.status === "reserved" ? (
        <span className="font-display text-ink-soft">محجوز</span>
      ) : (
        <span className="num text-ink-soft">{formatCents(p.priceCents)}</span>
      )}
    </div>
  );
}

export function FocusArrows({ onStep }: { onStep: (dir: 1 | -1) => void }) {
  const rect = useShowroom(s => s.focusRect);
  const on = useShowroom(s => s.focusedId !== null && s.mode === "3d");
  const phone = usePhone();
  if (!on || !rect) return null;
  const mid = (rect.top + rect.bottom) / 2 - 28;
  const panelLeft = window.innerWidth - 480;
  const leftX = phone ? 10 : Math.max(20, rect.left - 84);
  const rightX = phone ? window.innerWidth - 66 : Math.min(panelLeft - 76, rect.right + 28);
  return (
    <>
      <button
        type="button"
        aria-label="القطعة السابقة"
        className="btn glass fixed z-30 h-14 w-14 !px-0 animate-in fade-in duration-300"
        style={{ left: leftX, top: mid }}
        onClick={() => onStep(-1)}
      >
        <ChevronLeft className="size-6" />
      </button>
      <button
        type="button"
        aria-label="القطعة التالية"
        className="btn glass fixed z-30 h-14 w-14 !px-0 animate-in fade-in duration-300"
        style={{ left: rightX, top: mid }}
        onClick={() => onStep(1)}
      >
        <ChevronRight className="size-6" />
      </button>
    </>
  );
}
