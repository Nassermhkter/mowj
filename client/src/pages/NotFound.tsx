import { PageShell } from "@/components/shop/PageShell";
import { useEffect } from "react";
import { useLocation } from "wouter";

const NOT_FOUND_PATH = "/404";

export default function NotFound() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);

    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }

    return () => robots.remove();
  }, []);

  return (
    <PageShell>
      <section className="flex min-h-[72dvh] flex-col items-start justify-center gap-6">
        <div className="relative mb-2 h-[120px] w-[220px]" aria-hidden>
          <div className="rail-line absolute top-3 right-0 left-0" />
          <svg viewBox="0 0 220 120" className="absolute inset-0 h-full w-full text-ink/40">
            <path d="M110 6 q0 -6 6 -6 q6 0 6 6 q0 6 -12 12 L58 54 h104 L110 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="font-display text-[44px] font-bold leading-[1.1] md:text-[68px]">صفحة غير موجودة.</h1>
        <p className="max-w-[38ch] text-[18px] text-ink-soft">لا توجد قطعة معلّقة في هذا الرابط.</p>
        <button type="button" onClick={() => setLocation("/")} className="btn btn-ink">
          العودة إلى المعرض
        </button>
      </section>
    </PageShell>
  );
}
