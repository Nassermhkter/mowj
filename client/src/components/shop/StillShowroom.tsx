import { usePhone } from "@/hooks/usePhone";
import { sceneImage, type CatalogPiece } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { railCommands, useShowroom } from "@/scene/store";
import { brand, type WallConfig, type WallId } from "@shared/brand.config";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { StatusTag } from "./PieceDetail";

type Props = {
  byWall: Record<WallId, CatalogPiece[]>;
  onOpen: (id: string) => void;
  onWallStep: (dir: 1 | -1) => void;
};

const plaster: CSSProperties = {
  backgroundColor: "var(--plaster)",
  backgroundImage: `url(${brand.scene.textures.plaster})`,
  backgroundSize: "720px",
  backgroundBlendMode: "multiply",
};

function Picture({
  piece,
  small,
  align,
  height = 1,
  hanging,
}: {
  piece: CatalogPiece;
  small: boolean;
  align: "top" | "bottom";
  /** share of the slot's height this picture takes (pieces keep their relative sizes) */
  height?: number;
  hanging?: boolean;
}) {
  const src = sceneImage(piece.imageUrl, small);
  const photo = piece.imageKind === "photo";
  const [ar, setAr] = useState<number | null>(photo ? 0.74 : null);
  return (
    <span className={cn("flex h-full w-full justify-center", align === "top" ? "items-start" : "items-end")}>
      <span className="relative block max-w-full" style={{ height: `${Math.min(1, height) * 100}%`, aspectRatio: ar ?? undefined }}>
        {photo ? (
          <span className="kraft relative flex h-full w-full flex-col items-center rounded-[6px] p-[7%] pb-[16%] shadow-[0_14px_24px_-14px_rgba(30,29,27,0.5)]">
            <span className="eyelet absolute top-[3%] left-1/2 -translate-x-1/2" />
            <img src={src} alt="" draggable={false} className="mt-[9%] min-h-0 w-full flex-1 rounded-[2px] object-cover" />
          </span>
        ) : (
          <img
            src={src}
            alt=""
            draggable={false}
            onLoad={e => setAr(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))}
            className={cn("h-full w-full object-contain drop-shadow-[0_18px_16px_rgba(30,29,27,0.22)]", align === "top" ? "object-top" : "object-bottom")}
          />
        )}
        {piece.status !== "available" && (
          <StatusTag
            status={piece.status}
            className={cn("absolute right-0 origin-left translate-x-[30%] -rotate-6 scale-90", hanging ? "top-[16%]" : "top-[8%]")}
          />
        )}
      </span>
    </span>
  );
}

function PieceButton({
  piece,
  onOpen,
  className,
  style,
  children,
  hanging,
}: {
  piece: CatalogPiece;
  onOpen: (id: string) => void;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  hanging?: boolean;
}) {
  const { formatCents } = useCurrency();
  return (
    <button
      type="button"
      onClick={() => onOpen(piece.id)}
      aria-label={`${piece.title}، ${piece.era}، ${piece.status === "sold" ? "مباع" : piece.status === "reserved" ? "محجوز" : formatCents(piece.priceCents)}`}
      className={cn(
        "group relative block shrink-0 transition-transform duration-500 ease-[cubic-bezier(.3,1.6,.5,1)]",
        hanging ? "origin-top hover:rotate-[1.6deg]" : "hover:-translate-y-1",
        className,
      )}
      style={style}
    >
      {children}
    </button>
  );
}

function Sign({ wall }: { wall: WallConfig }) {
  return <h2 className="font-display text-[44px] leading-none tracking-[-0.02em] md:text-[72px]">{wall.sign ?? wall.label}</h2>;
}

function Floor() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[15%]">
      <div className="h-3 bg-oak shadow-[0_-6px_14px_-8px_rgba(30,29,27,0.35)]" />
      <div className="h-full bg-floor" />
    </div>
  );
}

/* ── Jackets: brass rail, scrolls sideways ─────────────────────────────── */
function RailWall({ pieces, onOpen, phone }: { pieces: CatalogPiece[]; onOpen: Props["onOpen"]; phone: boolean }) {
  const strip = useRef<HTMLDivElement>(null);
  const active = useShowroom(s => s.wall === "jackets");
  useEffect(() => {
    if (!active) return;
    const prev = railCommands.nudge;
    railCommands.nudge = (dir: number) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.5, behavior: "smooth" });
    return () => {
      railCommands.nudge = prev;
    };
  }, [active]);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const railTop = phone ? "36%" : "41%";
  return (
    <>
      <div className="absolute inset-x-0 top-[11%] text-center md:top-[12%]">
        <h1 className="font-display leading-[0.86] tracking-[-0.035em]" style={{ fontSize: phone ? "88px" : "min(150px, 10.5vw)" }}>
          {phone ? (
            <>
              {brand.wordmark.line1}
              <br />
              {brand.wordmark.line2}
            </>
          ) : (
            `${brand.wordmark.line1} ${brand.wordmark.line2}`
          )}
        </h1>
        <p className="mt-3 font-display text-[22px] italic text-ink-soft md:text-[28px]">{brand.heroHeadline}</p>
      </div>
      <div className="rail-line absolute left-[4%] right-[4%] h-1 shadow-[0_6px_6px_-3px_rgba(30,29,27,0.3)]" style={{ top: railTop }} />
      <div
        ref={strip}
        className="no-scrollbar absolute inset-x-0 bottom-[15%] flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden px-[8vw]"
        style={{ top: `calc(${railTop} - 10px)` }}
      >
        {pieces.map(p => (
          <PieceButton
            key={p.id}
            piece={p}
            onOpen={onOpen}
            hanging
            className="h-[94%] snap-center"
            style={{ width: phone ? "64vw" : "min(300px, 21vw)", marginInline: phone ? "-4vw" : "-1vw" }}
          >
            <Picture piece={p} small={phone} align="top" height={p.scale || 1} hanging />
          </PieceButton>
        ))}
      </div>
    </>
  );
}

/* ── Knits: oak cubbies ───────────────────────────────────────────────── */
function CubbyWall({ wall, pieces, onOpen, phone }: { wall: WallConfig; pieces: CatalogPiece[]; onOpen: Props["onOpen"]; phone: boolean }) {
  const cols = phone ? 2 : pieces.length > 6 ? 4 : 3;
  return (
    <div className="absolute inset-x-0 top-[10%] bottom-[15%] flex flex-col items-center px-5">
      <Sign wall={wall} />
      <div className="mt-[4vh] flex min-h-0 flex-1 items-end pb-[3vh]">
        <div
          className="grid gap-2.5 rounded-[6px] bg-oak p-2.5 shadow-[0_30px_40px_-24px_rgba(30,29,27,0.55)]"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, width: phone ? "88vw" : "min(760px, 56vw)" }}
        >
          {pieces.map(p => (
            <div key={p.id} className="relative aspect-[1.45] rounded-[3px] bg-plaster-deep shadow-[inset_0_10px_18px_-8px_rgba(30,29,27,0.45)]">
              <PieceButton piece={p} onOpen={onOpen} className="absolute inset-x-[7%] bottom-[4%] top-[14%]">
                <Picture piece={p} small={phone} align="bottom" />
              </PieceButton>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Hats & bags: pegboard ────────────────────────────────────────────── */
function PegWall({ wall, pieces, onOpen, phone }: { wall: WallConfig; pieces: CatalogPiece[]; onOpen: Props["onOpen"]; phone: boolean }) {
  const cols = phone ? 2 : Math.max(3, pieces.length);
  const tallest = Math.max(1, ...pieces.map(p => p.scale || 1));
  return (
    <div className="absolute inset-x-0 top-[10%] bottom-[15%] flex flex-col items-center px-5">
      <Sign wall={wall} />
      <div className="mt-[4vh] flex min-h-0 w-full flex-1 items-center justify-center pb-[3vh]">
        <div
          className="grid max-h-full gap-x-5 gap-y-3 rounded-[6px] px-6 pt-5 pb-6 shadow-[0_30px_40px_-24px_rgba(30,29,27,0.5)]"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridAutoRows: phone ? "min(20vh, 170px)" : "min(44vh, 400px)",
            width: phone ? "88vw" : "min(1040px, 72vw)",
            backgroundColor: "var(--oak)",
            backgroundImage: "radial-gradient(circle, rgba(60,36,14,0.5) 0 2.6px, transparent 3.2px)",
            backgroundSize: "30px 30px",
          }}
        >
          {pieces.map(p => (
            <div key={p.id} className="relative flex min-h-0 flex-col items-center">
              <span className="z-10 h-3 w-3 shrink-0 rounded-full bg-brass shadow-[0_2px_2px_rgba(0,0,0,0.35)]" />
              <PieceButton piece={p} onOpen={onOpen} hanging className="-mt-1.5 min-h-0 w-full flex-1">
                <Picture piece={p} small={phone} align="top" height={(p.scale || 1) / tallest} hanging />
              </PieceButton>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Boots: oak shelf ─────────────────────────────────────────────────── */
function ShelfWall({ wall, pieces, onOpen, phone }: { wall: WallConfig; pieces: CatalogPiece[]; onOpen: Props["onOpen"]; phone: boolean }) {
  const perRow = phone ? 2 : Math.max(3, Math.ceil(pieces.length / (pieces.length > 5 ? 2 : 1)));
  const rows: CatalogPiece[][] = [];
  for (let i = 0; i < pieces.length; i += perRow) rows.push(pieces.slice(i, i + perRow));
  const tallest = Math.max(1, ...pieces.map(p => p.scale || 1));
  return (
    <div className="absolute inset-x-0 top-[10%] bottom-[15%] flex flex-col items-center px-5">
      <Sign wall={wall} />
      <div
        className="flex min-h-0 w-full flex-1 flex-col justify-center gap-[4vh] pb-[2vh]"
        style={{ maxWidth: phone ? "88vw" : "min(940px, 66vw)" }}
      >
        {rows.map((row, i) => (
          <div key={i} className="relative shrink-0" style={{ height: phone ? "min(21vh, 180px)" : rows.length > 1 ? "min(24vh, 220px)" : "min(32vh, 290px)" }}>
            <div className="absolute inset-x-0 bottom-3 top-0 flex items-end justify-around gap-4 px-4">
              {row.map(p => (
                <PieceButton key={p.id} piece={p} onOpen={onOpen} className="h-full" style={{ width: `${88 / perRow}%` }}>
                  <Picture piece={p} small={phone} align="bottom" height={(p.scale || 1) / tallest} />
                </PieceButton>
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 h-3 rounded-[2px] bg-oak shadow-[0_12px_14px_-8px_rgba(30,29,27,0.5)]">
              <div className="h-[3px] rounded-t-[2px] bg-brass/80" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StillShowroom({ byWall, onOpen, onWallStep }: Props) {
  const phone = usePhone();
  const wall = useShowroom(s => s.wall);
  const idx = Math.max(0, brand.walls.findIndex(w => w.id === wall));
  const swipe = useRef<{ x: number; y: number } | null>(null);

  return (
    <div dir="ltr" className="fixed inset-0 overflow-hidden" style={plaster}>
      <div
        className="flex h-full transition-transform duration-[1050ms] ease-[cubic-bezier(.65,0,.35,1)]"
        style={{ width: `${brand.walls.length * 100}vw`, transform: `translateX(${-idx * 100}vw)` }}
      >
        {brand.walls.map(w => {
          const pieces = byWall[w.id] ?? [];
          const here = w.id === wall;
          return (
            <section
              key={w.id}
              aria-label={w.label}
              aria-hidden={!here}
              inert={!here}
              className="relative h-full w-screen shrink-0"
              onTouchStart={w.fixture === "rail" ? undefined : e => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
              onTouchEnd={
                w.fixture === "rail"
                  ? undefined
                  : e => {
                      const s = swipe.current;
                      swipe.current = null;
                      if (!s) return;
                      const dx = e.changedTouches[0].clientX - s.x;
                      const dy = e.changedTouches[0].clientY - s.y;
                      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) onWallStep(dx < 0 ? 1 : -1);
                    }
              }
            >
              {w.fixture === "rail" && <RailWall pieces={pieces} onOpen={onOpen} phone={phone} />}
              {w.fixture === "cubbies" && <CubbyWall wall={w} pieces={pieces} onOpen={onOpen} phone={phone} />}
              {w.fixture === "pegboard" && <PegWall wall={w} pieces={pieces} onOpen={onOpen} phone={phone} />}
              {w.fixture === "slanted-shelf" && <ShelfWall wall={w} pieces={pieces} onOpen={onOpen} phone={phone} />}
              <Floor />
            </section>
          );
        })}
      </div>
    </div>
  );
}
