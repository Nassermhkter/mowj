import { usePhone } from "@/hooks/usePhone";
import { useBag } from "@/lib/bag";
import { useStoreSettings, type CatalogPiece } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { isSafeImageUrl } from "@/lib/firebase/types";
import { inchesNumber, measureLabelAr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Kraft hang tag used for "مباع" and "محجوز" in the UI. */
export function StatusTag({ status, className }: { status: CatalogPiece["status"]; className?: string }) {
  if (status === "available" || status === "draft") return null;
  const sold = status === "sold";
  return (
    <span
      className={cn(
        "kraft relative inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-r-lg pl-7 pr-4 font-display text-[17px] font-semibold leading-none",
        sold ? "text-[color-mix(in_srgb,var(--rust)_72%,black)]" : "text-ink",
        className,
      )}
      style={{ clipPath: "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)" }}
    >
      <span className="eyelet absolute left-[9px] top-1/2 -translate-y-1/2" style={{ width: 12, height: 12 }} />
      {sold ? "مباع" : "محجوز"}
    </span>
  );
}

/** A woven size label, the way it is sewn into the collar. */
export function SizeLabel({ size }: { size: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="text-[16px] text-ink-soft">المقاس المسجّل</span>
      <span className="relative inline-flex h-10 min-w-12 items-center justify-center rounded-[4px] bg-paper px-3 text-[16px] font-semibold tracking-wide text-ink shadow-[0_1px_0_rgba(0,0,0,0.06),0_0_0_1px_rgba(30,29,27,0.12)]">
        <span className="pointer-events-none absolute inset-[3px] rounded-[2px] border border-dashed border-ink/25" />
        <span dir="ltr">{size}</span>
      </span>
    </span>
  );
}

export function Measurements({ piece, compact }: { piece: CatalogPiece; compact?: boolean }) {
  const list = piece.measurements ?? [];
  if (!list.length) return null;
  return (
    <dl className={cn("grid gap-x-4 gap-y-4", list.length >= 3 ? "grid-cols-3" : "grid-cols-2")}>
      {list.map(m => (
        <div key={m.label} className="min-w-0">
          <dd className={cn("num font-display", compact ? "text-[34px]" : "text-[38px]", "leading-none")}>
            {inchesNumber(m.inches)}
            <span className="mr-1 font-ui text-[14px] font-medium text-ink-soft">بوصة</span>
          </dd>
          <dt className="mt-1.5 text-[14px] md:text-[15px] leading-snug text-ink-soft">{measureLabelAr(m.label)}</dt>
        </div>
      ))}
    </dl>
  );
}

function BagAction({ piece }: { piece: CatalogPiece }) {
  const bag = useBag();
  const inBag = bag.has(piece.id);
  if (piece.status === "sold") {
    return (
      <div className="flex min-h-14 items-center gap-4">
        <StatusTag status="sold" />
        <span className="text-[16px] text-ink-soft">تم بيع هذه القطعة الفريدة.</span>
      </div>
    );
  }
  if (piece.status === "reserved") {
    return (
      <div className="flex min-h-14 items-center gap-4">
        <StatusTag status="reserved" />
        <span className="text-[15px] leading-snug text-ink-soft">
          أحد العملاء يقوم بإتمام الطلب حالياً. إذا ألغاه ستعود متاحة هنا.
        </span>
      </div>
    );
  }
  if (inBag) {
    return (
      <div className="flex gap-2">
        <button type="button" className="btn btn-quiet flex-1 whitespace-nowrap !px-4" onClick={() => bag.remove(piece.id)}>
          <Check className="size-5" strokeWidth={2.2} /> في الحقيبة
        </button>
        <button type="button" className="btn btn-ink flex-1 whitespace-nowrap !px-4" onClick={() => bag.setOpen(true)}>
          عرض الحقيبة
        </button>
      </div>
    );
  }
  return (
    <button type="button" className="btn btn-ink w-full" onClick={() => bag.add(piece.id)}>
      إضافة إلى الحقيبة
    </button>
  );
}

type DetailProps = {
  piece: CatalogPiece | null;
  onClose: () => void;
  onStep: (dir: 1 | -1) => void;
  /** still showroom: show the picture inside the panel area */
  showImage: boolean;
};

function useLastPiece(piece: CatalogPiece | null) {
  const last = useRef<CatalogPiece | null>(piece);
  if (piece) last.current = piece;
  return last.current;
}

export function PieceDetail({ piece, onClose, onStep, showImage }: DetailProps) {
  const phone = usePhone();
  const { settings } = useStoreSettings();
  const { formatCents } = useCurrency();
  const shown = useLastPiece(piece);
  const open = !!piece;
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  useEffect(() => {
    setActiveImgIdx(0);
  }, [piece?.id]);

  if (!shown) return null;
  const p = shown;

  const gallery = (() => {
    const raw = [p.imageUrl, ...(p.gallery ?? [])].filter(u => u && isSafeImageUrl(u));
    return Array.from(new Set(raw));
  })();
  const activeImg = gallery[activeImgIdx] ?? p.imageUrl;

  const shipCents = Math.round((Number(settings.shippingPrice) || 0) * 100);
  const shipLine =
    settings.shippingEnabled && settings.pickupEnabled
      ? `توصيل مقابل ${formatCents(shipCents)} أو استلام من ${brand.shop.city}`
      : settings.shippingEnabled
        ? `توصيل ثابت مقابل ${formatCents(shipCents)}`
        : `استلام محلي من ${brand.shop.city}`;

  const compareAtCents =
    p.compareAtPrice && p.compareAtPrice > p.price ? Math.round(p.compareAtPrice * 100) : null;

  const image = showImage && (
    <div
      className={cn(
        "pointer-events-none fixed z-30 flex items-center justify-center transition-opacity duration-300",
        phone ? "inset-x-0 top-16 h-[38dvh]" : "inset-y-24 left-0 right-[480px]",
        open ? "opacity-100" : "opacity-0",
      )}
    >
      <img
        key={`${p.id}-${activeImg}`}
        src={activeImg}
        alt={p.title}
        className="max-h-full max-w-[86%] animate-in fade-in zoom-in-95 object-contain drop-shadow-[0_24px_30px_rgba(30,29,27,0.28)] duration-500"
      />
    </div>
  );

  const head = (
    <>
      <h2 className={cn("font-display font-bold", phone ? "text-[24px]" : "text-[30px]", "leading-[1.2]")}>{p.title}</h2>
      <p className="mt-1 font-display text-[17px] text-ink-soft">الحقبة: {p.era}</p>
    </>
  );

  const priceBlock = (size: "compact" | "full") => (
    <div className="flex flex-wrap items-baseline gap-3">
      <div className={cn("num font-display font-bold leading-none", size === "compact" ? "text-[30px]" : "text-[36px]")}>
        {formatCents(p.priceCents)}
      </div>
      {compareAtCents && (
        <div className="num text-[17px] text-ink-soft line-through">
          {formatCents(compareAtCents)}
        </div>
      )}
    </div>
  );

  const galleryStrip =
    gallery.length > 1 ? (
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {gallery.map((url, idx) => (
          <button
            key={`${url}-${idx}`}
            type="button"
            onClick={() => setActiveImgIdx(idx)}
            aria-label={`عرض الصورة ${idx + 1}`}
            className={cn(
              "h-14 w-14 shrink-0 overflow-hidden rounded-xl border bg-plaster transition-all",
              idx === activeImgIdx ? "border-ink ring-1 ring-ink/30" : "border-ink/15 opacity-75 hover:opacity-100",
            )}
          >
            <img src={url} alt="" className="h-full w-full object-contain p-1" />
          </button>
        ))}
      </div>
    ) : null;

  if (phone) {
    return (
      <>
        {showImage && open && <div className="fixed inset-0 z-20 bg-ink/25" onClick={onClose} />}
        {image}
        <section
          data-ui
          role="dialog"
          aria-label={p.title}
          className={cn(
            "sheet fixed inset-x-0 bottom-0 z-40 flex max-h-[58dvh] flex-col rounded-t-[28px] pb-[max(12px,env(safe-area-inset-bottom))] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
            open ? "translate-y-0" : "translate-y-[105%]",
          )}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-ink/15" />
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{head}</div>
              <div className="shrink-0 pt-0.5">{priceBlock("compact")}</div>
            </div>
            {galleryStrip}
            <div className="mt-4">
              <SizeLabel size={p.tagSize} />
            </div>
            <div className="mt-5">
              <Measurements piece={p} compact />
            </div>
            <p className="mt-5 text-[16px] font-medium leading-snug">{p.condition}</p>
            {p.description && <p className="mt-2.5 text-[15px] leading-relaxed text-ink-soft">{p.description}</p>}
            <p className="mt-3 pb-2 text-[14px] text-ink-soft">{shipLine}</p>
          </div>
          <div className="flex gap-2 px-5 pt-3">
            <button type="button" className="btn btn-quiet h-14 w-14 shrink-0 !px-0" onClick={onClose} aria-label="إغلاق">
              <X className="size-6" strokeWidth={1.8} />
            </button>
            <div className="min-w-0 flex-1">
              <BagAction piece={p} />
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      {showImage && open && <div className="fixed inset-0 z-20 bg-ink/25 backdrop-blur-[2px]" onClick={onClose} />}
      {image}
      {showImage && open && (
        <>
          <button
            type="button"
            aria-label="القطعة السابقة"
            className="btn glass fixed left-6 top-1/2 z-30 h-14 w-14 -translate-y-1/2 !px-0"
            onClick={() => onStep(-1)}
          >
            <ChevronLeft className="size-6" />
          </button>
          <button
            type="button"
            aria-label="القطعة التالية"
            className="btn glass fixed right-[484px] top-1/2 z-30 h-14 w-14 -translate-y-1/2 !px-0"
            onClick={() => onStep(1)}
          >
            <ChevronRight className="size-6" />
          </button>
        </>
      )}
      <section
        data-ui
        role="dialog"
        aria-label={p.title}
        className={cn(
          "sheet fixed top-24 right-5 bottom-28 z-40 flex w-[440px] flex-col rounded-[28px] transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
          open ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-[calc(100%+40px)] opacity-0",
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-8 pt-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">{head}</div>
            <button
              type="button"
              className="btn btn-quiet -ml-3 -mt-2 h-14 w-14 shrink-0 !px-0"
              onClick={onClose}
              aria-label="إغلاق"
            >
              <X className="size-6" strokeWidth={1.8} />
            </button>
          </div>
          <div className="mt-5">{priceBlock("full")}</div>
          {galleryStrip}
          <div className="mt-6">
            <SizeLabel size={p.tagSize} />
          </div>
          <div className="mt-7">
            <Measurements piece={p} />
          </div>
          <p className="mt-7 text-[17px] font-medium leading-snug">{p.condition}</p>
          {p.description && <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{p.description}</p>}
        </div>
        <div className="px-8 pt-4 pb-7">
          <BagAction piece={p} />
          <p className="mt-3 text-center text-[15px] text-ink-soft">{shipLine}</p>
        </div>
      </section>
    </>
  );
}
