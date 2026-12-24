import { useBag } from "@/lib/bag";
import { useCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

export function CurrencyButton({ className }: { className?: string }) {
  const { currency, toggleCurrency } = useCurrency();
  return (
    <button
      type="button"
      onClick={toggleCurrency}
      title="تغيير العملة بين الريال اليمني والدولار"
      aria-label={currency === "YER" ? "العملة الحالية الريال اليمني، اضغط للتبديل إلى الدولار" : "العملة الحالية الدولار، اضغط للتبديل إلى الريال اليمني"}
      className={cn("btn glass h-14 !px-4 text-[15px] font-semibold text-ink whitespace-nowrap", className)}
    >
      {currency === "YER" ? "ر.ي" : "USD $"}
    </button>
  );
}

export function BagButton({ className }: { className?: string }) {
  const bag = useBag();
  const [tick, setTick] = useState(false);
  useEffect(() => {
    if (!bag.pulse) return;
    setTick(true);
    const t = setTimeout(() => setTick(false), 520);
    return () => clearTimeout(t);
  }, [bag.pulse]);
  const n = bag.ids.length;
  return (
    <button
      type="button"
      onClick={() => bag.setOpen(true)}
      className={cn("btn glass h-14 !px-5 text-ink transition-transform", tick && "scale-[1.08]", className)}
      aria-label={n ? `الحقيبة، ${n} قطع` : "الحقيبة فارغة"}
    >
      <ShoppingBag className="size-[22px]" strokeWidth={1.8} />
      <span className="hidden sm:inline">الحقيبة</span>
      {n > 0 && (
        <span className="num grid h-7 min-w-7 place-items-center rounded-full bg-rust px-2 text-[16px] font-semibold text-paper">{n}</span>
      )}
    </button>
  );
}

export function TopBar({ onVisit, markOnly }: { onVisit: () => void; markOnly: boolean }) {
  return (
    <header data-ui className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 md:p-5">
      <Link href="/" className="pointer-events-auto flex h-14 items-center rounded-full px-2" aria-label={brand.name}>
        <img
          src={markOnly ? brand.logo.mark : brand.logo.wordmark}
          alt={brand.name}
          className={cn("transition-all duration-500", markOnly ? "h-12 w-12" : "h-8 w-auto md:h-9")}
          draggable={false}
        />
      </Link>
      <div className="pointer-events-auto flex items-center gap-2">
        <CurrencyButton />
        <button type="button" onClick={onVisit} className="btn glass h-14 !px-5 text-ink whitespace-nowrap">
          زيارة المتجر
        </button>
        <BagButton />
      </div>
    </header>
  );
}
