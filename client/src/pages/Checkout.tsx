import {
  AddressFields,
  checkAddress,
  cleanAddress,
  DeliveryChoice,
  emptyAddress,
  Field,
  Input,
  type AddressValues,
  type Errors,
} from "@/components/shop/OrderForm";
import { KraftTag, PageShell } from "@/components/shop/PageShell";
import { CurrencyButton } from "@/components/shop/TopBar";
import { useBag } from "@/lib/bag";
import { useCatalog, useStoreSettings, type CatalogPiece } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import { PiecesUnavailableError, placeOrderAtomic } from "@/lib/firebase/services";
import { paymentLine, shippingCents, type Fulfilment } from "@/lib/orders";
import { brand } from "@shared/brand.config";
import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";

const CONTACT_KEY = "lt-contact-v1";
type Contact = { name: string; email: string; phone: string };

function readContact(): Contact & { fulfilment?: Fulfilment; address?: AddressValues } {
  try {
    return { name: "", email: "", phone: "", ...JSON.parse(localStorage.getItem(CONTACT_KEY) || "{}") };
  } catch {
    return { name: "", email: "", phone: "" };
  }
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={strong ? "text-[18px] font-semibold" : "text-[16px]"}>{label}</span>
      <span className={strong ? "num font-display text-[32px] font-bold leading-none" : "num text-[17px]"}>{value}</span>
    </div>
  );
}

function ItemList({ items, formatCents }: { items: CatalogPiece[]; formatCents: (c: number) => string }) {
  return (
    <ul className="divide-y divide-ink/12">
      {items.map(p => (
        <li key={p.id} className="flex items-center gap-4 py-3">
          <div className="grid h-[76px] w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper/70">
            <img src={p.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px] font-medium">{p.title}</div>
            <div className="text-[14px] text-ink/70">
              {p.era} · المقاس {p.tagSize}
            </div>
          </div>
          <div className="num text-[16px] font-semibold">{formatCents(p.priceCents)}</div>
        </li>
      ))}
    </ul>
  );
}

export default function Checkout() {
  const bag = useBag();
  const { byId, isLoading, isError } = useCatalog();
  const { settings } = useStoreSettings();
  const { formatCents, formatCents2 } = useCurrency();
  const [, go] = useLocation();
  const saved = useMemo(readContact, []);
  const [how, setHow] = useState<Fulfilment>(() => {
    const preferred = saved.fulfilment ?? "ship";
    if (preferred === "ship" && !settings.shippingEnabled && settings.pickupEnabled) return "pickup";
    if (preferred === "pickup" && !settings.pickupEnabled && settings.shippingEnabled) return "ship";
    return preferred;
  });
  const [contact, setContact] = useState<Contact>({ name: saved.name, email: saved.email, phone: saved.phone });
  const [addr, setAddr] = useState<AddressValues>(saved.address ?? emptyAddress);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    document.title = `إتمام الطلب · ${settings.storeName || brand.name}`;
  }, [settings.storeName]);

  useEffect(() => {
    if (how === "ship" && !settings.shippingEnabled && settings.pickupEnabled) setHow("pickup");
    if (how === "pickup" && !settings.pickupEnabled && settings.shippingEnabled) setHow("ship");
  }, [how, settings.shippingEnabled, settings.pickupEnabled]);

  const inBag = bag.ids.map(id => byId.get(id)).filter((p): p is CatalogPiece => !!p);
  const ready = inBag.filter(p => p.status === "available");
  const gone = inBag.filter(p => p.status !== "available");
  const goneKey = gone.map(p => p.id).join(",");

  useEffect(() => {
    if (isLoading || !gone.length) return;
    setNotice(
      gone.length === 1
        ? `القطعة "${gone[0].title}" تم حجزها من عميل آخر، لذا أُزيلت من حقيبتك.`
        : `${gone.length} قطع تم حجزها من عملاء آخرين، لذا أُزيلت من حقيبتك.`,
    );
    bag.removeMany(gone.map(p => p.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, goneKey]);

  const subtotal = ready.reduce((s, p) => s + p.priceCents, 0);
  const ship = shippingCents(how, settings);
  const total = subtotal + ship;
  const bothDisabled = !settings.shippingEnabled && !settings.pickupEnabled;

  const validate = (): Errors => {
    const e: Errors = {};
    if (contact.name.trim().length < 2) e.name = "يرجى إدخال اسمك الكامل";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) e.email = "يرجى إدخال بريد إلكتروني صحيح";
    if (contact.phone.replace(/\D/g, "").length < 7) e.phone = "يرجى إدخال رقم هاتف للتواصل";
    if (how === "ship") Object.assign(e, checkAddress(addr));
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!ready.length || submitting || bothDisabled) return;
    const e = validate();
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    try {
      localStorage.setItem(CONTACT_KEY, JSON.stringify({ ...contact, fulfilment: how, address: addr }));
    } catch {
      /* private mode */
    }

    setSubmitting(true);
    setNotice(null);
    try {
      const cleaned = how === "ship" ? cleanAddress(addr) : null;
      const r = await placeOrderAtomic({
        productIds: ready.map(p => p.id),
        fulfilment: how,
        customerName: contact.name.trim(),
        email: contact.email.trim(),
        phone: contact.phone.trim(),
        shippingAddress: cleaned
          ? {
              address1: cleaned.address1,
              address2: cleaned.address2 ?? null,
              city: cleaned.city,
              state: cleaned.state,
              zip: cleaned.zip,
            }
          : null,
        customerNote: note.trim() || undefined,
      });

      bag.clear();
      try {
        sessionStorage.setItem("lt-just-placed", r.token);
      } catch {
        /* ignore */
      }
      go(`/r/${r.token}`);
    } catch (err) {
      if (err instanceof PiecesUnavailableError) {
        const names = err.pieceIds.map(id => byId.get(id)?.title).filter(Boolean);
        bag.removeMany(err.pieceIds);
        setNotice(
          names.length === 1
            ? `تم حجز "${names[0]}" للتو من عميل آخر وأُزيلت من حقيبتك. بقية القطع لا تزال متاحة.`
            : "تم حجز بعض القطع للتو وأُزيلت من حقيبتك. بقية القطع لا تزال متاحة.",
        );
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setNotice(friendlyErrorMessage(err, "تعذّر إرسال الطلب. حاول مجدداً أو تواصل معنا عبر واتساب وسنحجز لك القطعة."));
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const placeButton = (
    <button
      type="submit"
      form="checkout"
      className="btn btn-ink w-full text-[17px]"
      disabled={!ready.length || submitting || bothDisabled}
    >
      {submitting ? "جاري تأكيد الطلب…" : `تأكيد الطلب · ${formatCents2(total)}`}
    </button>
  );

  const summary = (
    <>
      <Line label="المجموع الفرعي" value={formatCents2(subtotal)} />
      <div className="mt-2">
        <Line label={how === "ship" ? "التوصيل" : "الاستلام"} value={ship ? formatCents2(ship) : "مجاني"} />
      </div>
      <div className="my-4 border-t border-dashed border-ink/25" />
      <Line label="الإجمالي" value={formatCents2(total)} strong />
      <div className="mt-5 text-[15px] leading-relaxed md:text-[16px]">
        <p className="font-semibold">{brand.payment.headline}</p>
        <p className="text-ink/75">{paymentLine(how)}</p>
      </div>
    </>
  );

  if (!isLoading && !isError && !ready.length) {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          {notice && (
            <p className="max-w-[38ch] rounded-2xl bg-rust/10 px-5 py-4 text-[17px] text-[color-mix(in_srgb,var(--rust)_80%,black)]">
              {notice}
            </p>
          )}
          <h1 className="font-display text-[42px] font-bold leading-[1.1] md:text-[64px]">حقيبتك فارغة.</h1>
          <Link href="/" className="btn btn-ink">
            العودة إلى المعرض
          </Link>
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell
      right={
        <div className="flex items-center gap-2">
          <CurrencyButton />
          <Link href="/" className="btn btn-quiet h-14 !px-5">
            <ArrowRight className="size-5" strokeWidth={1.8} />
            <span className="hidden sm:inline">مواصلة التصفح</span>
          </Link>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-10 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] md:gap-14 md:pt-12">
        <div>
          <h1 className="font-display text-[40px] font-bold leading-[1.1] md:text-[62px]">خطوة واحدة لإتمام طلبك.</h1>
          {notice && (
            <p
              role="status"
              className="mt-6 max-w-[46ch] rounded-2xl bg-rust/10 px-5 py-4 text-[17px] text-[color-mix(in_srgb,var(--rust)_80%,black)]"
            >
              {notice}
            </p>
          )}
          {bothDisabled && (
            <p className="mt-6 max-w-[46ch] rounded-2xl border border-ink/20 bg-paper px-5 py-4 text-[16px] text-ink-soft">
              استقبال الطلبات متوقف مؤقتاً. تواصل معنا مباشرة لحجز قطعك.
            </p>
          )}

          <div className="mt-8 md:hidden">
            <KraftTag>
              <ItemList items={ready} formatCents={formatCents} />
            </KraftTag>
          </div>

          <form id="checkout" ref={formRef} onSubmit={submit} noValidate className="mt-10 space-y-12 md:mt-12">
            <section>
              <h2 className="mb-4 font-display text-[24px] font-bold md:text-[28px]">كيف تود استلام طلبك؟</h2>
              <DeliveryChoice value={how} onChange={setHow} />
            </section>

            <section>
              <h2 className="mb-4 font-display text-[24px] font-bold md:text-[28px]">بيانات العميل</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="الاسم الكامل" error={errors.name} className="sm:col-span-2">
                  <Input
                    name="name"
                    autoComplete="name"
                    value={contact.name}
                    onChange={e => setContact({ ...contact, name: e.target.value })}
                    invalid={!!errors.name}
                  />
                </Field>
                <Field label="البريد الإلكتروني" error={errors.email}>
                  <Input
                    name="email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    inputMode="email"
                    value={contact.email}
                    onChange={e => setContact({ ...contact, email: e.target.value })}
                    invalid={!!errors.email}
                  />
                </Field>
                <Field label="رقم الهاتف / واتساب" error={errors.phone}>
                  <Input
                    name="phone"
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="+967 770 000 000"
                    value={contact.phone}
                    onChange={e => setContact({ ...contact, phone: e.target.value })}
                    invalid={!!errors.phone}
                  />
                </Field>
              </div>
            </section>

            {how === "ship" && (
              <section>
                <h2 className="mb-4 font-display text-[24px] font-bold md:text-[28px]">عنوان التوصيل</h2>
                <AddressFields value={addr} onChange={setAddr} errors={errors} />
              </section>
            )}

            <section>
              <Field label="ملاحظات إضافية؟" hint="اختياري">
                <textarea
                  name="note"
                  maxLength={400}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  className="field text-[16px]"
                  placeholder="تغليف هدية، موعد استلام مناسب، أو أي استفسار…"
                />
              </Field>
            </section>
          </form>

          <div className="mt-10 md:hidden">
            {summary}
            <div className="mt-6">{placeButton}</div>
          </div>
        </div>

        <aside className="hidden md:block">
          <div className="sticky top-6">
            <KraftTag>
              <ItemList items={ready} formatCents={formatCents} />
              <div className="mt-5">{summary}</div>
              <div className="mt-6">{placeButton}</div>
            </KraftTag>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
