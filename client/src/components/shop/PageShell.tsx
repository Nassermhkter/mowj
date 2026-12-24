import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import type { ReactNode } from "react";
import { Link } from "wouter";

/** Calm frame for the pages behind the showroom: plaster ground, wordmark, generous width. */
export function PageShell({
  children,
  right,
  wide,
  className,
}: {
  children: ReactNode;
  right?: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div className="min-h-dvh overflow-x-clip bg-plaster text-ink">
      <header
        className={cn(
          "mx-auto flex items-center justify-between gap-3 px-4 pt-3 md:px-8 md:pt-5",
          wide ? "max-w-[1280px]" : "max-w-[1160px]",
        )}
      >
        <Link href="/" className="flex h-14 items-center rounded-full pl-2" aria-label={`${brand.name}، العودة إلى المعرض`}>
          <img src={brand.logo.wordmark} alt={brand.name} className="h-8 w-auto md:h-9" draggable={false} />
        </Link>
        {right}
      </header>
      <main className={cn("mx-auto px-4 pb-24 md:px-8", wide ? "max-w-[1280px]" : "max-w-[1160px]", className)}>{children}</main>
    </div>
  );
}

/** Kraft hang tag: the receipt-like surface used for order summaries. */
export function KraftTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "kraft-soft relative rounded-[26px] px-6 pt-10 pb-6 shadow-[0_22px_44px_-26px_rgba(30,29,27,.45),0_0_0_1px_rgba(30,29,27,.06)] md:px-7",
        className,
      )}
    >
      <span aria-hidden className="eyelet absolute top-4 left-1/2 -translate-x-1/2" />
      {children}
    </div>
  );
}
