import {
  AddressFields,
  checkAddress,
  cleanAddress,
  DeliveryChoice,
  emptyAddress,
  type AddressValues,
  type Errors,
} from "@/components/shop/OrderForm";
import { Drawer } from "@/components/shop/Drawer";
import { KraftTag, PageShell } from "@/components/shop/PageShell";
import { CurrencyButton } from "@/components/shop/TopBar";
import { ContactButtons, contactLinks } from "@/components/shop/VisitPanel";
import { useStoreSettings, type PublicOrder } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import {
  customerCancelOrderAtomic,
  customerUpdateDelivery,
  subscribeOrderByToken,
} from "@/lib/firebase/services";
import { stamp } from "@/lib/format";
import {
  paymentLine,
  STATUS_LABEL,
  STEPS,
  stepTime,
  trackingHref,
  type Fulfilment,
  type OrderStatus as OrderStatusType,
} from "@/lib/orders";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link, useParams } from "wouter";

function useJustPlaced(token: string) {
  return useMemo(() => {
    try {
      const hit = sessionStorage.getItem("lt-just-placed") === token;
      if (hit) sessionStorage.removeItem("lt-just-placed");
      return hit;
    } catch {
      return false;
    }
  }, [token]);
}

function TagRail({ order, fresh }: { order: PublicOrder; fresh: boolean }) {
  const steps = STEPS[order.fulfilment as Fulfilment];
  const status = order.status as OrderStatusType;
  const reached = status === "cancelled" ? -1 : steps.indexOf(status);
  const cancelled = status === "cancelled";
  return (
    <div className="relative">
      <div className={cn(cancelled && "opacity-35")}>
        <div className="relative hidden md:block">
          <div className="rail-line mx-2" />
          <ol className="grid gap-6" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
            {steps.map((s, i) => (
              <Tag
                key={s}
                label={STATUS_LABEL[s]}
                at={stepTime(order, s)}
                done={!cancelled && i <= reached}
                current={!cancelled && i === reached}
                drop={fresh && i === 0}
              />
            ))}
          </ol>
        </div>
        <ol className="relative space-y-3 pr-7 md:hidden">
          <span aria-hidden className="rail-line absolute top-0 bottom-0 right-[7px] !h-auto w-[3px]" />
          {steps.map((s, i) => {
            const done = !cancelled && i <= reached;
            const at = stepTime(order, s);
            return (
              <li key={s} className="relative">
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1/2 -right-7 h-[2px] w-6 -translate-y-1/2",
                    done ? "bg-ink/35" : "bg-ink/12",
                  )}
                />
                <div
                  className={cn(
                    "flex min-h-[64px] items-center justify-between gap-3 rounded-[18px] px-5 py-3",
                    done
                      ? "kraft shadow-[0_10px_22px_-16px_rgba(30,29,27,.6)]"
                      : "border border-dashed border-ink/20 text-ink/45",
                    fresh && i === 0 && "tag-drop",
                  )}
                >
                  <span className="text-[17px] font-semibold">{STATUS_LABEL[s]}</span>
                  <span className="num text-[14px]">{done && at ? stamp(at) : ""}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {cancelled && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div
            className="stamp-land rounded-[14px] border-[3px] border-rust bg-plaster px-5 py-3 text-center whitespace-nowrap text-rust shadow-[0_0_0_8px_var(--plaster)] md:px-7"
            style={{ transform: "rotate(-8deg)" }}
          >
            <div className="font-display text-[32px] font-bold leading-none md:text-[42px]">ملغي</div>
            {order.cancelledAt && <div className="num mt-1 text-[15px] font-semibold">{stamp(order.cancelledAt)}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function Tag({
  label,
  at,
  done,
  current,
  drop,
}: {
  label: string;
  at: Date | null;
  done: boolean;
  current: boolean;
  drop: boolean;
}) {
  return (
    <li className="flex flex-col items-center">
      <span aria-hidden className={cn("h-7 w-[2px]", done ? "bg-ink/35" : "bg-ink/12")} />
      <div
        className={cn(
          "relative w-full max-w-[220px] rounded-[18px] px-4 pt-7 pb-4 text-center",
          done
            ? "kraft shadow-[0_16px_28px_-18px_rgba(30,29,27,.6)]"
            : "border border-dashed border-ink/20 text-ink/45",
          drop ? "tag-drop" : current && "tag-sway",
        )}
      >
        <span aria-hidden className={cn("eyelet absolute top-2.5 left-1/2 -translate-x-1/2", !done && "opacity-40")} />
        <div className="text-[17px] font-semibold">{label}</div>
        <div className="num mt-1 min-h-[24px] text-[14px]">{done && at ? stamp(at) : ""}</div>
      </div>
    </li>
  );
}

function ChangeDelivery({
  order,
  open,
  onClose,
}: {
  order: PublicOrder;
  open: boolean;
  onClose: () => void;
}) {
  const [how, setHow] = useState<Fulfilment>(order.fulfilment as Fulfilment);
  const [addr, setAddr] = useState<AddressValues>(emptyAddress);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHow(order.fulfilment as Fulfilment);
    setAddr({
      address1: order.shippingAddress?.address1 ?? "",
      address2: order.shippingAddress?.address2 ?? "",
      city: order.shippingAddress?.city ?? "",
      state: order.shippingAddress?.state ?? "YE",
      zip: order.shippingAddress?.zip ?? "00967",
    });
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = async () => {
    const e = how === "ship" ? checkAddress(addr) : {};
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const cleaned = how === "ship" ? cleanAddress(addr) : null;
      await customerUpdateDelivery(
        order.token,
        how,
        cleaned
          ? {
              address1: cleaned.address1,
              address2: cleaned.address2 ?? null,
              city: cleaned.city,
              state: cleaned.state,
              zip: cleaned.zip,
            }
          : null,
      );
      toast.success("تم تحديث طريقة الاستلام");
      onClose();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذّر تحديث طريقة الاستلام."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      label="تعديل التوصيل"
      title="تعديل طريقة الاستلام"
      footer={
        <button type="button" className="btn btn-ink w-full" onClick={save} disabled={saving}>
          {saving ? "جاري الحفظ…" : "حفظ التعديلات"}
        </button>
      }
    >
      <div className="space-y-8 pt-2">
        <DeliveryChoice value={how} onChange={setHow} stacked />
        {how === "ship" && <AddressFields value={addr} onChange={setAddr} errors={errors} />}
      </div>
    </Drawer>
  );
}

function CancelOrder({
  order,
  open,
  onClose,
}: {
  order: PublicOrder;
  open: boolean;
  onClose: () => void;
}) {
  const [cancelling, setCancelling] = useState(false);

  const confirmCancel = async () => {
    setCancelling(true);
    try {
      await customerCancelOrderAtomic(order.token);
      toast.success("تم إلغاء الطلب");
      onClose();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذّر إلغاء الطلب."));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} label="إلغاء الطلب" title="هل تريد إلغاء هذا الطلب؟">
      <p className="pt-1 text-[17px] leading-relaxed text-ink-soft">
        {order.items.length === 1 ? "ستعود القطعة" : "ستعود القطع"} متاحة مرة أخرى في المعرض.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          className="btn w-full bg-rust text-paper hover:bg-[color-mix(in_srgb,var(--rust)_88%,black)]"
          disabled={cancelling}
          onClick={confirmCancel}
        >
          {cancelling ? "جاري الإلغاء…" : "نعم، إلغاء الطلب"}
        </button>
        <button type="button" className="btn btn-quiet w-full" onClick={onClose}>
          الاحتفاظ بالطلب
        </button>
      </div>
    </Drawer>
  );
}

function Delivery({ order }: { order: PublicOrder }) {
  const status = order.status as OrderStatusType;
  if (order.fulfilment === "ship") {
    const href = trackingHref(order.trackingNumber);
    const addr = order.shippingAddress;
    return (
      <div>
        <h2 className="font-display text-[24px] font-bold md:text-[28px]">عنوان التوصيل</h2>
        <p className="mt-3 text-[17px] leading-relaxed">
          {order.customerName}
          {addr && (
            <>
              <br />
              {addr.address1}
              {addr.address2 ? `، ${addr.address2}` : ""}
              <br />
              {addr.city}، {addr.state}
            </>
          )}
        </p>
        {status === "shipped" && order.trackingNumber ? (
          <div className="mt-6">
            <div className="text-[15px] text-ink-soft">{brand.fulfilment.shipping.carrier} — رقم التتبع</div>
            <div className="num mt-1 text-[20px] font-semibold tracking-wide break-all select-all" dir="ltr">
              {order.trackingNumber}
            </div>
            {href && (
              <a href={href} target="_blank" rel="noreferrer" className="btn btn-ink mt-4">
                تتبع الشحنة
              </a>
            )}
          </div>
        ) : (
          status !== "cancelled" && (
            <p className="mt-3 text-[16px] text-ink-soft">{brand.fulfilment.shipping.detail}</p>
          )
        )}
      </div>
    );
  }
  return (
    <div>
      <h2 className="font-display text-[24px] font-bold md:text-[28px]">الاستلام من المتجر</h2>
      <p className="mt-3 text-[17px] leading-relaxed">
        {brand.name}
        <br />
        {brand.shop.street}
        <br />
        {brand.shop.city}، {brand.shop.state}
      </p>
      {status !== "picked_up" && status !== "cancelled" && (
        <>
          <dl className="mt-4 grid max-w-[340px] grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[16px]">
            {brand.shop.hours.map(h => (
              <div key={h.days} className="contents">
                <dt className="text-ink-soft">{h.days}</dt>
                <dd>{h.time}</dd>
              </div>
            ))}
          </dl>
          <a href={contactLinks().map} target="_blank" rel="noreferrer" className="btn btn-quiet mt-5">
            عرض الموقع على الخريطة
          </a>
        </>
      )}
    </div>
  );
}

export default function OrderStatus() {
  const { token = "" } = useParams<{ token: string }>();
  const { settings } = useStoreSettings();
  const { formatUsd, formatUsd2 } = useCurrency();
  const fresh = useJustPlaced(token);
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [changing, setChanging] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (token.length < 20) {
      setMissing(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setMissing(false);
    setLoadError(false);
    const unsub = subscribeOrderByToken(
      token,
      next => {
        if (!next) {
          setOrder(null);
          setMissing(true);
        } else {
          setOrder(next);
          setMissing(false);
        }
        setLoading(false);
      },
      err => {
        console.warn("[OrderStatus] subscription error:", err);
        setLoadError(true);
        setLoading(false);
      },
    );
    return unsub;
  }, [token]);

  useEffect(() => {
    document.title = order ? `${order.orderNumber} · ${settings.storeName || brand.name}` : `طلبك · ${brand.name}`;
  }, [order, settings.storeName]);

  if (missing || (loadError && !order)) {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          <h1 className="font-display text-[38px] font-bold leading-[1.1] md:text-[58px]">
            {missing ? "لم يتم العثور على هذا الطلب." : "تعذّر تحميل الطلب حالياً."}
          </h1>
          <p className="max-w-[40ch] text-[17px] text-ink-soft">تأكد من الرابط، أو راسلنا وسنساعدك فوراً.</p>
          <div className="w-full max-w-[420px]">
            <ContactButtons text={`مرحباً ${brand.shortName}! أواجه مشكلة في فتح صفحة طلبي.`} />
          </div>
          <Link href="/" className="btn btn-ink">
            العودة إلى المعرض
          </Link>
        </section>
      </PageShell>
    );
  }

  if (loading || !order) {
    return (
      <PageShell>
        <div className="pt-16" aria-busy>
          <div className="h-10 w-40 rounded-full bg-ink/6" />
          <div className="mt-6 h-20 w-[min(560px,90%)] rounded-3xl bg-ink/6" />
          <div className="mt-14 h-28 w-full rounded-3xl bg-ink/5" />
        </div>
      </PageShell>
    );
  }

  const status = order.status as OrderStatusType;
  const fulfilment = order.fulfilment as Fulfilment;
  const editable = status === "received";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("تم نسخ رابط الطلب");
    } catch {
      toast(window.location.href);
    }
  };

  return (
    <PageShell
      right={
        <div className="flex items-center gap-2">
          <CurrencyButton />
          <button type="button" onClick={copy} className="btn btn-quiet h-14 !px-5">
            نسخ الرابط
          </button>
        </div>
      }
    >
      <section className="pt-8 md:pt-14">
        <div className="num font-display text-[32px] leading-none text-ink-soft md:text-[38px]" dir="ltr">
          {order.orderNumber}
        </div>
        <h1 className="mt-3 font-display text-[40px] font-bold leading-[1.1] md:text-[66px]">
          {brand.statusHeadlines[status]}
        </h1>
        <p className="mt-4 text-[16px] text-ink-soft">تاريخ الطلب: {stamp(order.createdAt)}</p>
      </section>

      <section className="mt-10 md:mt-14">
        <TagRail order={order} fresh={fresh} />
      </section>

      <div className="mt-14 grid grid-cols-1 gap-12 md:mt-20 md:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] md:gap-14">
        <div className="space-y-12">
          <Delivery order={order} />

          {status !== "cancelled" && (
            <div>
              <h2 className="font-display text-[24px] font-bold md:text-[28px]">{brand.payment.headline}</h2>
              <p className="mt-3 max-w-[46ch] text-[17px] leading-relaxed">{paymentLine(fulfilment)}</p>
              {fulfilment === "ship" && (
                <p className="mt-2 text-[15px] [overflow-wrap:anywhere] text-ink-soft">
                  وسائل التحويل: {brand.payment.venmo}
                </p>
              )}
            </div>
          )}

          {editable && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" className="btn btn-ink" onClick={() => setChanging(true)}>
                تعديل طريقة الاستلام
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setCancelling(true)}>
                إلغاء الطلب
              </button>
            </div>
          )}

          <div>
            <h2 className="font-display text-[24px] font-bold md:text-[28px]">هل لديك سؤال؟</h2>
            <div className="mt-3 max-w-[420px]">
              <ContactButtons text={`مرحباً ${brand.shortName}! بخصوص الطلب رقم ${order.orderNumber}: `} />
            </div>
          </div>
        </div>

        <aside>
          <KraftTag className={cn(status === "cancelled" && "opacity-60")}>
            <ul className="divide-y divide-ink/12">
              {order.items.map((it, i) => (
                <li key={`${it.productId}-${i}`} className="flex items-center gap-4 py-3">
                  <div className="grid h-[76px] w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper/70">
                    {it.imageUrl && <img src={it.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[17px] font-medium">{it.title}</div>
                    <div className="text-[14px] text-ink/70">
                      {it.era} · المقاس {it.tagSize}
                    </div>
                  </div>
                  <div className="num text-[16px] font-semibold">{formatUsd(it.price)}</div>
                </li>
              ))}
            </ul>
            <div className="mt-5 space-y-2">
              <div className="flex items-baseline justify-between text-[16px]">
                <span>المجموع الفرعي</span>
                <span className="num">{formatUsd2(order.subtotal)}</span>
              </div>
              <div className="flex items-baseline justify-between text-[16px]">
                <span>{fulfilment === "ship" ? "التوصيل" : "الاستلام"}</span>
                <span className="num">{order.shippingCost ? formatUsd2(order.shippingCost) : "مجاني"}</span>
              </div>
            </div>
            <div className="my-4 border-t border-dashed border-ink/25" />
            <div className="flex items-baseline justify-between">
              <span className="text-[18px] font-semibold">الإجمالي</span>
              <span className="num font-display text-[32px] font-bold leading-none">{formatUsd2(order.total)}</span>
            </div>
            {order.customerNote && (
              <p className="mt-5 text-[15px] text-ink/75 md:text-[16px]">“{order.customerNote}”</p>
            )}
          </KraftTag>
          <p className="mt-4 text-[15px] [overflow-wrap:anywhere] text-ink-soft" dir="ltr">
            {order.email} · {order.phone}
          </p>
        </aside>
      </div>

      <ChangeDelivery order={order} open={changing} onClose={() => setChanging(false)} />
      <CancelOrder order={order} open={cancelling} onClose={() => setCancelling(false)} />
      <span className="sr-only" aria-live="polite">
        {STATUS_LABEL[status]}
      </span>
    </PageShell>
  );
}
