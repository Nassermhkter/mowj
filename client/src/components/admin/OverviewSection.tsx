import { useCurrency } from "@/lib/currency";
import { stamp } from "@/lib/format";
import type { Order, Product } from "@/lib/firebase/types";
import { OPEN_STATUSES } from "@/lib/orders";
import { seedDemoCatalog, type Actor } from "@/lib/firebase/services";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import {
  ArrowLeft,
  CheckCircle2,
  PackageCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { AdminSectionId } from "./AdminLayout";
import {
  CATEGORY_LABELS,
  OrderStatusBadge,
  ProductStatusBadge,
  SectionHeader,
  StatCard,
} from "./ui";

export function OverviewSection({
  products,
  orders,
  canManageCatalog,
  actor,
  onNavigate,
  onOpenOrder,
  onEditProduct,
}: {
  products: Product[];
  orders: Order[];
  currency: string;
  canManageCatalog: boolean;
  actor: Actor;
  onNavigate: (id: AdminSectionId) => void;
  onOpenOrder: (order: Order) => void;
  onEditProduct: (product: Product) => void;
}) {
  const { formatUsd, formatUsd2 } = useCurrency();
  const [seeding, setSeeding] = useState(false);

  const availableCount = products.filter(p => p.status === "available").length;
  const reservedCount = products.filter(p => p.status === "reserved").length;
  const soldCount = products.filter(p => p.status === "sold").length;
  const draftCount = products.filter(p => p.status === "draft").length;
  const demoCount = products.filter(p => p.isDemo).length;

  const pendingOrders = orders.filter(o => OPEN_STATUSES.includes(o.status));
  const completedOrders = orders.filter(o => o.status === "shipped" || o.status === "picked_up");
  const totalSales = orders
    .filter(o => o.status !== "cancelled")
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  const recentOrders = orders.slice(0, 6);
  const recentProducts = [...products]
    .sort((a, b) => {
      const ta = a.createdAt instanceof Date ? a.createdAt.getTime() : a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
      const tb = b.createdAt instanceof Date ? b.createdAt.getTime() : b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
      return tb - ta;
    })
    .slice(0, 6);

  const runSeed = async () => {
    setSeeding(true);
    try {
      const res = await seedDemoCatalog(actor);
      toast.success(
        `تمت إضافة ${res.added} منتجاً${res.ordersAdded > 0 ? ` و${res.ordersAdded} طلبات تجريبية` : ""}${res.skipped > 0 ? ` (تم تخطي ${res.skipped} موجودة مسبقاً)` : ""}.`,
      );
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذّر تحميل البيانات التجريبية."));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="نظرة عامة على المتجر"
        description="المخزون والطلبات والحجوزات محدّثة مباشرة من قاعدة بيانات Supabase."
        actions={
          canManageCatalog ? (
            <button
              type="button"
              onClick={() => void runSeed()}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-4 py-2 text-[13px] font-medium text-ink hover:bg-ink/5 disabled:opacity-50"
            >
              <Sparkles className="size-4" />
              {seeding ? "جاري التحميل…" : products.length === 0 ? "تحميل البيانات التجريبية (34 + 6)" : "استعادة البيانات التجريبية الناقصة"}
            </button>
          ) : null
        }
      />

      {products.length === 0 && canManageCatalog && (
        <div className="rounded-[26px] border border-amber-900/20 bg-paper p-6 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-[22px] font-bold leading-tight">كتالوج Supabase فارغ حالياً</h2>
              <p className="mt-1.5 max-w-xl text-[15px] text-ink-soft">
                يمكنك إضافة 34 منتجاً و6 طلبات تجريبية بضغطة واحدة دون استبدال أي سجلات قمت بتعديلها مسبقاً.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void runSeed()}
              disabled={seeding}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              <Sparkles className="size-4" />
              {seeding ? "جاري التحميل…" : "إضافة البيانات التجريبية"}
            </button>
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="إجمالي المنتجات"
          value={products.length}
          sub={`${draftCount} مسودة · ${demoCount} تجريبي`}
          icon={<Shirt className="size-4" />}
          tone="accent"
        />
        <StatCard
          label="متاح الآن"
          value={availableCount}
          sub={`${reservedCount} محجوز · ${soldCount} مباع`}
          icon={<CheckCircle2 className="size-4" />}
        />
        <StatCard
          label="طلبات قيد التنفيذ"
          value={pendingOrders.length}
          sub={`${orders.length} إجمالي · ${completedOrders.length} مكتمل`}
          icon={<ShoppingBag className="size-4" />}
          tone={pendingOrders.length > 0 ? "warn" : "default"}
        />
        <StatCard
          label="حجم المبيعات"
          value={formatUsd(totalSales)}
          sub="باستثناء الطلبات الملغاة"
          icon={<TrendingUp className="size-4" />}
          tone="accent"
        />
      </div>

      {/* Category breakdown quick strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["jackets", "knits", "hats-bags", "boots"] as const).map(cat => {
          const list = products.filter(p => p.category === cat);
          const avail = list.filter(p => p.status === "available").length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onNavigate("categories")}
              className="flex items-center justify-between rounded-2xl border border-ink/10 bg-paper/80 px-4 py-3.5 text-right transition-colors hover:border-ink/25 hover:bg-paper"
            >
              <div>
                <div className="text-[14px] font-semibold text-ink">{CATEGORY_LABELS[cat]}</div>
                <div className="text-[12px] text-ink-soft">
                  {avail} متاح / {list.length} إجمالي
                </div>
              </div>
              <ArrowLeft className="size-4 text-ink-soft" />
            </button>
          );
        })}
      </div>

      {/* Two-column activity tables */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-[24px] border border-ink/10 bg-paper/90 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-[20px] font-bold leading-none">أحدث الطلبات</h2>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="text-[13px] font-medium text-ink-soft hover:text-ink"
            >
              عرض الكل ←
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-ink-soft">
              <PackageCheck className="mx-auto mb-2 size-6 opacity-50" />
              لا توجد طلبات مسجّلة حتى الآن.
            </div>
          ) : (
            <ul className="divide-y divide-ink/8">
              {recentOrders.map(o => (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => onOpenOrder(o)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-right transition-colors hover:bg-ink/[0.02]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="num text-[14px] font-semibold text-ink" dir="ltr">{o.orderNumber}</span>
                        <OrderStatusBadge status={o.status} />
                      </div>
                      <div className="mt-0.5 truncate text-[13px] text-ink-soft">
                        {o.customerName} · {o.items.length} {o.items.length === 1 ? "قطعة" : "قطع"} · {stamp(o.createdAt)}
                      </div>
                    </div>
                    <div className="num shrink-0 text-[15px] font-semibold text-ink">
                      {formatUsd2(o.total)}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[24px] border border-ink/10 bg-paper/90 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-[20px] font-bold leading-none">أحدث القطع المضافة</h2>
            <button
              type="button"
              onClick={() => onNavigate("products")}
              className="text-[13px] font-medium text-ink-soft hover:text-ink"
            >
              إدارة ←
            </button>
          </div>
          {recentProducts.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-ink-soft">
              أضف أول قطعة أو قم بتحميل البيانات التجريبية أعلاه.
            </div>
          ) : (
            <ul className="divide-y divide-ink/8">
              {recentProducts.map(p => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onEditProduct(p)}
                    className="flex w-full items-center gap-3 py-2.5 text-right transition-colors hover:bg-ink/[0.02]"
                  >
                    <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-plaster">
                      <img src={p.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium text-ink">{p.title}</div>
                      <div className="flex items-center gap-2 text-[12px] text-ink-soft">
                        <span>{CATEGORY_LABELS[p.category]}</span>
                        <span>·</span>
                        <span>{p.era}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="num text-[14px] font-semibold text-ink">{formatUsd(p.price)}</span>
                      <ProductStatusBadge status={p.status} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
