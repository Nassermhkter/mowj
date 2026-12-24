import { BagDrawer } from "@/components/shop/BagDrawer";
import { FocusArrows, HoverLabel } from "@/components/shop/Overlays";
import { PieceDetail } from "@/components/shop/PieceDetail";
import { StillShowroom } from "@/components/shop/StillShowroom";
import { TopBar } from "@/components/shop/TopBar";
import { ContactButtons, VisitPanel } from "@/components/shop/VisitPanel";
import { WallNav } from "@/components/shop/WallNav";
import { useBag } from "@/lib/bag";
import { useCatalog, useStoreSettings } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { isPhoneViewport, stillReason } from "@/lib/effect";
import { railCommands, showroom, useShowroom } from "@/scene/store";
import { brand, type WallId } from "@shared/brand.config";
import { X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";

const Showroom3D = lazy(() => import("@/scene/Showroom3D"));

export default function Home() {
  const { byWall, byId, isLoading, isError, data } = useCatalog();
  const { settings } = useStoreSettings();
  const { formatCents } = useCurrency();
  const bag = useBag();
  const mode = useShowroom(s => s.mode);
  const wall = useShowroom(s => s.wall);
  const focusedId = useShowroom(s => s.focusedId);
  const [visit, setVisit] = useState(false);
  const [announcementClosed, setAnnouncementClosed] = useState(false);
  // Keep mobile browsers on the lightweight showroom: WebGL startup can stall on phones\n  // and a blank 3D suspense fallback hides the entire storefront.\n  const [allow3d] = useState(() => !isPhoneViewport() && stillReason() === null);

  useEffect(() => {
    if (!allow3d) showroom.set({ mode: "still" });
  }, [allow3d]);

  // Give desktop 3D a short startup window; never leave the visitor staring at an empty poster.
  useEffect(() => {
    if (mode !== "poster") return;
    const t = setTimeout(() => {
      if (showroom.get().mode === "poster") showroom.set({ mode: "still" });
    }, 8_000);
    return () => clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    if (isError) showroom.set({ mode: "still" });
  }, [isError]);

  const setWall = useCallback((id: WallId) => {
    showroom.set({ wall: id, focusedId: null, focusRect: null, hover: null });
  }, []);

  const wallStep = useCallback(
    (dir: 1 | -1) => {
      const i = brand.walls.findIndex(w => w.id === showroom.get().wall);
      const next = brand.walls[i + dir];
      if (next) setWall(next.id);
    },
    [setWall],
  );

  const open = useCallback(
    (id: string) => {
      const p = byId.get(id);
      if (!p) return;
      showroom.set({ wall: p.wall as WallId, focusedId: id, hover: null, focusRect: null });
    },
    [byId],
  );

  const close = useCallback(() => showroom.set({ focusedId: null, focusRect: null }), []);

  const neighbour = useCallback(
    (dir: 1 | -1) => {
      const st = showroom.get();
      if (st.focusedId === null) return;
      const list = byWall[st.wall] ?? [];
      const i = list.findIndex(p => p.id === st.focusedId);
      if (i < 0 || list.length < 2) return;
      const next = list[(i + dir + list.length) % list.length];
      showroom.set({ focusedId: next.id, focusRect: null });
    },
    [byWall],
  );

  // keyboard: Esc closes, arrows move between pieces / along the rail / between walls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (bag.open || visit) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const st = showroom.get();
      if (e.key === "Escape" && st.focusedId !== null) {
        close();
        return;
      }
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const dir = e.key === "ArrowRight" ? 1 : -1;
      e.preventDefault();
      if (st.focusedId !== null) neighbour(dir);
      else if (st.wall === "jackets") railCommands.nudge(dir);
      else wallStep(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bag.open, visit, close, neighbour, wallStep]);

  const focused = focusedId !== null ? (byId.get(focusedId) ?? null) : null;
  const still = mode === "still";
  const ready = !isLoading;
  const empty = ready && !isError && data.length === 0;
  const showAnnouncement = Boolean(settings.announcement?.trim()) && !announcementClosed && !focused;

  return (
    <main className="fixed inset-0 overflow-hidden bg-plaster text-ink">
      {!still && (
        <picture className="pointer-events-none absolute inset-0">
          <source media="(max-width: 767px)" srcSet={brand.scene.poster.mobile} />
          <img src={brand.scene.poster.desktop} alt="" className="h-full w-full object-cover" fetchPriority="high" />
        </picture>
      )}

      {allow3d && !still && ready && !empty && (
        <Suspense fallback={null}>
          <Showroom3D byWall={byWall} onNeighbour={neighbour} onWallStep={wallStep} />
        </Suspense>
      )}

      {/* Bundled catalog renders immediately; Supabase rows replace it when available. */}
      {still && !empty && <StillShowroom byWall={byWall} onOpen={open} onWallStep={wallStep} />}

      {empty && (
        <div className="absolute inset-0 grid place-items-center px-6">
          <div className="sheet w-full max-w-md rounded-[28px] p-7">
            <p className="font-display text-[28px] font-bold leading-tight">جاري تجهيز المعرض.</p>
            <p className="mt-2 text-ink-soft">
              {isError
                ? "تواصل معنا وسنخبرك بالقطع المتوفرة حالياً."
                : "لا توجد قطع معروضة حالياً. سجّل الدخول إلى لوحة التحكم لإضافة أو تحميل المنتجات."}
            </p>
            <div className="mt-5">
              <ContactButtons />
            </div>
          </div>
        </div>
      )}

      {/* the whole stock as a plain list for screen readers and keyboard users */}
      <nav aria-label="جميع القطع" className="sr-only">
        {brand.walls.map(w => (
          <div key={w.id}>
            <h2>{w.label}</h2>
            <ul>
              {(byWall[w.id] ?? []).map(p => (
                <li key={p.id}>
                  <button type="button" onClick={() => open(p.id)}>
                    {p.title}، {p.era}، {p.status === "available" ? formatCents(p.priceCents) : p.status === "sold" ? "مباع" : "محجوز"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {showAnnouncement && (
        <div className="pointer-events-auto fixed top-20 left-1/2 z-30 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-ink/15 bg-paper/90 px-4 py-2 text-[14px] font-medium text-ink shadow-sm backdrop-blur-md">
          <span className="truncate">{settings.announcement}</span>
          <button
            type="button"
            onClick={() => setAnnouncementClosed(true)}
            aria-label="إغلاق الإعلان"
            className="grid size-6 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-ink/10 hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <TopBar onVisit={() => setVisit(true)} markOnly={wall === "jackets" && !isError && !empty} />
      <HoverLabel byId={byId} />
      <FocusArrows onStep={neighbour} />
      <PieceDetail piece={focused} onClose={close} onStep={neighbour} showImage={still} />
      <div className={focused ? "pointer-events-none opacity-0 transition-opacity duration-300" : "transition-opacity duration-300"}>
        <WallNav wall={wall} onWall={setWall} />
      </div>
      <BagDrawer />
      <VisitPanel open={visit} onClose={() => setVisit(false)} />
      {isLoading && <span className="sr-only">جاري تحميل المعرض</span>}
    </main>
  );
}
