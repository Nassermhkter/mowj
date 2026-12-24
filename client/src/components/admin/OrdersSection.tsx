import { useCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import {
  adminUpdateOrderStatus,
  adminUpdateOrderTracking,
  type Actor,
} from "@/lib/firebase/services";
import type { Order, OrderStatus } from "@/lib/firebase/types";
import { stamp } from "@/lib/format";
import { NEXT, NEXT_LABEL, OPEN_STATUSES, STATUS_LABEL } from "@/lib/orders";
import { cn } from "@/lib/utils";
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Phone,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AdminInput,
  AdminSelect,
  ConfirmDialog,
  EmptyState,
  OrderStatusBadge,
  SectionHeader,
} from "./ui";

export function OrdersSection({
  orders,
  canManageOrders,
  actor,
  selectedOrder,
  onSelectOrder,
}: {
  orders: Order[];
  currency: string;
  canManageOrders: boolean;
  actor: Actor;
  selectedOrder: Order | null;
  onSelectOrder: (order: Order | null) => void;
}) {
  const { formatUsd, formatUsd2 } = useCurrency();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all" | "open">("all");
  const [trackingDraft, setTrackingDraft] = useState("");
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTrackingDraft(selectedOrder?.trackingNumber ?? "");
  }, [selectedOrder?.id, selectedOrder?.trackingNumber]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(o => {
      if (statusFilter === "open" && !OPEN_STATUSES.includes(o.status)) return false;
      if (statusFilter !== "all" && statusFilter !== "open" && o.status !== statusFilter) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.customerName} ${o.email} ${o.phone} ${o.trackingNumber ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const liveSelected = selectedOrder
    ? (orders.find(o => o.id === selectedOrder.id) ?? selectedOrder)
    : null;

  const advance = async (order: Order, nextStatus: OrderStatus) => {
    setBusy(true);
    try {
      await adminUpdateOrderStatus(
        order,
        nextStatus,
        actor,
        nextStatus === "shipped" ? trackingDraft : undefined,
      );
      toast.success(`تم تحديث الطلب ${order.orderNumber} إلى «${STATUS_LABEL[nextStatus]}».`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "فشل تحديث الطلب."));
    } finally {
      setBusy(false);
    }
  };

  const saveTracking = async (order: Order) => {
    setBusy(true);
    try {
      await adminUpdateOrderTracking(order, trackingDraft, actor);
      toast.success("تم حفظ رقم التتبع.");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر حفظ رقم التتبع."));
    } finally {
      setBusy(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await adminUpdateOrderStatus(cancelTarget, "cancelled", actor);
      toast.success(`تم إلغاء الطلب ${cancelTarget.orderNumber} وإرجاع القطع للحالة المتاحة.`);
      setCancelTarget(null);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر إلغاء الطلب."));
    } finally {
      setBusy(false);
    }
  };

  const copyStatusLink = async (token: string) => {
    const url = `${window.location.origin}/r/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("تم نسخ رابط تتبع الطلب.");
    } catch {
      toast(url);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="الطلبات"
        description={`عرض ${filtered.length} من أصل ${orders.length} طلب. تحديث الحالة يحدّث المخزون تلقائياً.`}
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-[22px] border border-ink/10 bg-paper/90 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <AdminInput
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث برقم الطلب أو اسم العميل أو البريد أو الهاتف أو التتبع…"
            className="pr-10"
          />
        </div>
        <AdminSelect
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}
          className="sm:w-[200px]"
        >
          <option value="all">كل الحالات</option>
          <option value="open">قيد التنفيذ</option>
          <option value="received">تم الاستلام</option>
          <option value="packed">تم التجهيز</option>
          <option value="ready">جاهز للاستلام</option>
          <option value="shipped">تم الشحن</option>
          <option value="picked_up">تم التسليم</option>
          <option value="cancelled">ملغي</option>
        </AdminSelect>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="لا توجد طلبات"
          description={orders.length === 0 ? "عند إتمام العملاء لطلبات من المتجر ستظهر هنا مباشرة." : "جرّب تغيير البحث أو فلتر الحالة."}
        />
      ) : (
        <div className="overflow-hidden rounded-[24px] border border-ink/10 bg-paper">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-[14px]">
              <thead className="border-b border-ink/10 bg-plaster/60 text-[12px] font-semibold text-ink-soft">
                <tr>
                  <th className="px-4 py-3.5">الطلب</th>
                  <th className="px-4 py-3.5">العميل</th>
                  <th className="px-4 py-3.5">التسليم</th>
                  <th className="px-4 py-3.5">القطع</th>
                  <th className="px-4 py-3.5">الحالة</th>
                  <th className="px-4 py-3.5 text-left">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/8">
                {filtered.map(o => {
                  const selected = liveSelected?.id === o.id;
                  return (
                    <tr
                      key={o.id}
                      onClick={() => onSelectOrder(o)}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-plaster/45",
                        selected && "bg-plaster/70",
                      )}
                    >
                      <td className="px-4 py-3.5">
                        <div dir="ltr" className="num inline-block font-semibold text-ink">{o.orderNumber}</div>
                        <div className="text-[12px] text-ink-soft">{stamp(o.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-ink">{o.customerName}</div>
                        <div dir="ltr" className="inline-block text-[12px] text-ink-soft">{o.email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        {o.fulfilment === "ship" ? "شحن" : "استلام من المتجر"}
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        {o.items.length} {o.items.length === 1 ? "قطعة" : o.items.length === 2 ? "قطعتان" : "قطع"}
                      </td>
                      <td className="px-4 py-3.5">
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td className="num px-4 py-3.5 text-left font-semibold text-ink">
                        {formatUsd2(o.total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order detail slide-over drawer */}
      {liveSelected && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-ink/35 backdrop-blur-[2px]" onClick={() => onSelectOrder(null)}>
          <div
            className="flex h-full w-full max-w-lg flex-col border-r border-ink/15 bg-paper shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span dir="ltr" className="num font-display text-[26px] leading-none">{liveSelected.orderNumber}</span>
                  <OrderStatusBadge status={liveSelected.status} />
                </div>
                <div className="mt-1 text-[12px] text-ink-soft">بتاريخ {stamp(liveSelected.createdAt)}</div>
              </div>
              <button
                type="button"
                onClick={() => onSelectOrder(null)}
                className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-ink/6"
                aria-label="إغلاق تفاصيل الطلب"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Customer contact */}
              <section className="rounded-2xl bg-plaster/65 p-4">
                <div className="text-[12px] font-semibold text-ink-soft">العميل</div>
                <div className="mt-1.5 text-[16px] font-semibold text-ink">{liveSelected.customerName}</div>
                <div dir="ltr" className="inline-block text-[13px] text-ink-soft">
                  {liveSelected.email} · {liveSelected.phone}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/${liveSelected.phone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(`مرحباً ${liveSelected.customerName}، بخصوص طلبك رقم ${liveSelected.orderNumber}: `)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-[12px] font-medium hover:bg-ink/5"
                  >
                    <MessageCircle className="size-3.5" /> واتساب
                  </a>
                  <a
                    href={`mailto:${liveSelected.email}?subject=${encodeURIComponent(`طلبك رقم ${liveSelected.orderNumber}`)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-[12px] font-medium hover:bg-ink/5"
                  >
                    <Mail className="size-3.5" /> بريد
                  </a>
                  <a
                    href={`tel:${liveSelected.phone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-[12px] font-medium hover:bg-ink/5"
                  >
                    <Phone className="size-3.5" /> اتصال
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyStatusLink(liveSelected.token)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-[12px] font-medium hover:bg-ink/5"
                  >
                    <Copy className="size-3.5" /> نسخ رابط التتبع
                  </button>
                </div>
              </section>

              {/* Shipping / Pickup address */}
              <section>
                <div className="text-[12px] font-semibold text-ink-soft">
                  {liveSelected.fulfilment === "ship" ? "عنوان الشحن" : "الاستلام من المتجر"}
                </div>
                {liveSelected.fulfilment === "ship" && liveSelected.shippingAddress ? (
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink">
                    {liveSelected.shippingAddress.address1}
                    {liveSelected.shippingAddress.address2 ? `، ${liveSelected.shippingAddress.address2}` : ""}
                    <br />
                    {liveSelected.shippingAddress.city}، {liveSelected.shippingAddress.state} {liveSelected.shippingAddress.zip}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[14px] text-ink-soft">سيقوم العميل بالاستلام شخصياً من المتجر.</p>
                )}
              </section>

              {/* Tracking number */}
              {liveSelected.fulfilment === "ship" && (
                <section>
                  <label className="mb-1.5 block text-[12px] font-semibold text-ink-soft">
                    رقم التتبع
                  </label>
                  <div className="flex gap-2">
                    <AdminInput
                      dir="ltr"
                      value={trackingDraft}
                      disabled={!canManageOrders}
                      onChange={e => setTrackingDraft(e.target.value)}
                      placeholder="مثال: 9400 1118 9956…"
                    />
                    {canManageOrders && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveTracking(liveSelected)}
                        className="shrink-0 rounded-xl border border-ink/15 px-4 py-2 text-[13px] font-medium hover:bg-ink/5 disabled:opacity-50"
                      >
                        حفظ
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Items */}
              <section>
                <div className="mb-2 text-[12px] font-semibold text-ink-soft">
                  القطع ({liveSelected.items.length})
                </div>
                <ul className="divide-y divide-ink/10 rounded-2xl border border-ink/10 px-3">
                  {liveSelected.items.map((it, idx) => (
                    <li key={`${it.productId}-${idx}`} className="flex items-center gap-3 py-3">
                      <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-plaster">
                        {it.imageUrl && <img src={it.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-medium text-ink">{it.title}</div>
                        <div className="text-[12px] text-ink-soft">{it.era} · مقاس {it.tagSize}</div>
                      </div>
                      <div className="num text-[14px] font-semibold text-ink">{formatUsd(it.price)}</div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-1.5 text-[14px]">
                  <div className="flex justify-between text-ink-soft">
                    <span>المجموع الفرعي</span>
                    <span className="num">{formatUsd2(liveSelected.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-ink-soft">
                    <span>{liveSelected.fulfilment === "ship" ? "الشحن" : "الاستلام"}</span>
                    <span className="num">{liveSelected.shippingCost ? formatUsd2(liveSelected.shippingCost) : "مجاني"}</span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-ink/20 pt-2 text-[16px] font-semibold text-ink">
                    <span>الإجمالي</span>
                    <span className="num">{formatUsd2(liveSelected.total)}</span>
                  </div>
                </div>
              </section>

              {liveSelected.customerNote && (
                <section className="rounded-2xl border border-ink/10 bg-plaster/45 p-4">
                  <div className="text-[12px] font-semibold text-ink-soft">ملاحظة العميل</div>
                  <p className="mt-1 text-[14px] text-ink">«{liveSelected.customerNote}»</p>
                </section>
              )}
            </div>

            {canManageOrders && (
              <div className="border-t border-ink/10 p-5">
                <div className="flex flex-wrap gap-2.5">
                  {NEXT[liveSelected.fulfilment]?.[liveSelected.status] && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void advance(liveSelected, NEXT[liveSelected.fulfilment][liveSelected.status]!)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
                    >
                      <Check className="size-4" />
                      {NEXT_LABEL[NEXT[liveSelected.fulfilment][liveSelected.status]!]}
                    </button>
                  )}
                  {OPEN_STATUSES.includes(liveSelected.status) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setCancelTarget(liveSelected)}
                      className="rounded-full border border-rust/30 bg-rust/8 px-5 py-3 text-[14px] font-medium text-[color-mix(in_srgb,var(--rust)_80%,black)] hover:bg-rust/14 disabled:opacity-60"
                    >
                      إلغاء الطلب
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`إلغاء الطلب ${cancelTarget?.orderNumber}؟`}
        description="سيؤدي الإلغاء إلى فك حجز القطع وإعادتها تلقائياً إلى جدار العرض كقطع متاحة."
        confirmLabel="إلغاء واستعادة المخزون"
        danger
        busy={busy}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
