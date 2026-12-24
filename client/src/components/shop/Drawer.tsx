import { usePhone } from "@/hooks/usePhone";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Props = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** accessible name when the title is not plain text */
  label: string;
};

/** Right-hand drawer on desktop, bottom sheet on phones. Closes on Esc, backdrop tap or the close button. */
export function Drawer({ open, onClose, title, children, footer, label }: Props) {
  const phone = usePhone();
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    last.current = document.activeElement;
    const t = setTimeout(() => panel.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey, true);
      (last.current as HTMLElement | null)?.focus?.();
    };
  }, [open, onClose]);

  return createPortal(
    <div
      className={cn("fixed inset-0 z-50", open ? "pointer-events-auto" : "pointer-events-none")}
      aria-hidden={!open}
      inert={!open}
      style={{ visibility: open ? "visible" : "hidden", transition: open ? "visibility 0s" : "visibility 0s linear 0.5s" }}
    >
      <div
        className={cn("absolute inset-0 bg-ink/30 transition-opacity duration-300", open ? "opacity-100" : "opacity-0")}
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn(
          "sheet absolute flex flex-col outline-none transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
          phone
            ? "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-[28px] pb-[env(safe-area-inset-bottom)]"
            : "top-3 right-3 bottom-3 w-[440px] rounded-[28px]",
          open ? "translate-x-0 translate-y-0" : phone ? "translate-y-full" : "translate-x-[calc(100%+24px)]",
        )}
      >
        {phone && <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-ink/15" />}
        <div className="flex items-center justify-between gap-4 px-6 pt-4 pb-2 md:px-7 md:pt-6">
          <div className="font-display text-[28px] leading-tight md:text-[32px]">{title}</div>
          <button type="button" className="btn btn-quiet -ml-2 h-14 w-14 shrink-0 !px-0" onClick={onClose} aria-label="إغلاق">
            <X className="size-6" strokeWidth={1.8} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 md:px-7">{children}</div>
        {footer && <div className="border-t border-ink/10 px-6 py-4 md:px-7 md:py-5">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
