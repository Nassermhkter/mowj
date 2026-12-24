import type { OrderStatus, ProductStatus, UserRole } from "@/lib/firebase/types";
import { STATUS_LABEL } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { brand, type WallId } from "@shared/brand.config";
import type { ReactNode } from "react";

export const CATEGORY_LABELS: Record<WallId, string> = {
  jackets: brand.walls.find(w => w.id === "jackets")?.label ?? "الجاكيتات",
  knits: brand.walls.find(w => w.id === "knits")?.label ?? "الصوفيات",
  "hats-bags": brand.walls.find(w => w.id === "hats-bags")?.label ?? "القبعات والحقائب",
  boots: brand.walls.find(w => w.id === "boots")?.label ?? "الأحذية",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "مالك",
  admin: "مدير",
  manager: "مشرف كتالوج",
  fulfillment: "تجهيز طلبات",
  viewer: "مشاهد",
};

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  available: "متاح",
  reserved: "محجوز",
  sold: "مباع",
  draft: "مسودة",
};

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const styles: Record<ProductStatus, string> = {
    available: "bg-emerald-900/10 text-emerald-900 border-emerald-900/20",
    reserved: "bg-amber-800/10 text-amber-900 border-amber-800/25",
    sold: "bg-rust/12 text-[color-mix(in_srgb,var(--rust)_78%,black)] border-rust/25",
    draft: "bg-ink/8 text-ink-soft border-ink/15",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap", styles[status])}>
      {PRODUCT_STATUS_LABELS[status]}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    received: "bg-amber-800/10 text-amber-900 border-amber-800/25",
    packed: "bg-sky-900/10 text-sky-900 border-sky-900/20",
    ready: "bg-emerald-900/10 text-emerald-900 border-emerald-900/25",
    shipped: "bg-ink/10 text-ink border-ink/20",
    picked_up: "bg-ink/10 text-ink border-ink/20",
    cancelled: "bg-rust/12 text-[color-mix(in_srgb,var(--rust)_78%,black)] border-rust/25",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap", styles[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const styles: Record<UserRole, string> = {
    owner: "bg-ink text-paper border-ink",
    admin: "bg-amber-900/12 text-amber-950 border-amber-900/25",
    manager: "bg-emerald-900/10 text-emerald-900 border-emerald-900/20",
    fulfillment: "bg-sky-900/10 text-sky-900 border-sky-900/20",
    viewer: "bg-ink/8 text-ink-soft border-ink/15",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap", styles[role])}>
      {ROLE_LABELS[role]}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: ReactNode;
  tone?: "default" | "accent" | "warn";
}) {
  return (
    <div
      className={cn(
        "rounded-[22px] border p-5 transition-colors",
        tone === "accent"
          ? "border-ink/20 bg-paper shadow-[0_10px_28px_-20px_rgba(30,29,27,0.35)]"
          : tone === "warn"
            ? "border-amber-800/25 bg-amber-50/70"
            : "border-ink/10 bg-paper/85",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-ink-soft">{label}</span>
        {icon && <span className="text-ink-soft">{icon}</span>}
      </div>
      <div className="num mt-2 font-display text-[36px] leading-none text-ink">{value}</div>
      {sub && <p className="mt-2 text-[13px] text-ink-soft">{sub}</p>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-[32px] leading-tight tracking-[-0.015em] text-ink sm:text-[38px]">{title}</h1>
        {description && <p className="mt-1 text-[15px] text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[24px] border border-dashed border-ink/20 bg-paper/50 px-6 py-12 text-center">
      <p className="font-display text-[24px] text-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-[15px] text-ink-soft">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "تأكيد",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-ink/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-[26px] border border-ink/15 bg-paper p-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="font-display text-[26px] leading-tight text-ink">{title}</h2>
        <p className="mt-2.5 text-[15px] leading-relaxed text-ink-soft">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-ink/15 px-5 py-2.5 text-[14px] font-medium text-ink hover:bg-ink/5 disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={cn(
              "rounded-full px-5 py-2.5 text-[14px] font-medium text-paper transition-opacity disabled:opacity-50",
              danger ? "bg-rust hover:opacity-90" : "bg-ink hover:opacity-90",
            )}
          >
            {busy ? "جاري التنفيذ…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminInput({
  className,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cn(
        "w-full rounded-xl border border-ink/15 bg-paper px-3.5 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-soft/70 focus:border-ink/45",
        className,
      )}
    />
  );
}

export function AdminSelect({
  className,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cn(
        "w-full rounded-xl border border-ink/15 bg-paper px-3.5 py-2.5 text-[14px] text-ink outline-none transition-colors focus:border-ink/45",
        className,
      )}
    >
      {children}
    </select>
  );
}

export function AdminTextarea({
  className,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...rest}
      className={cn(
        "w-full rounded-xl border border-ink/15 bg-paper px-3.5 py-2.5 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-soft/70 focus:border-ink/45",
        className,
      )}
    />
  );
}
