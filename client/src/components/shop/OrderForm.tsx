import { useStoreSettings } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { type Fulfilment } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { type InputHTMLAttributes, type ReactNode } from "react";

export type AddressValues = { address1: string; address2: string; city: string; state: string; zip: string };
export const emptyAddress: AddressValues = { address1: "", address2: "", city: "", state: "YE", zip: "00967" };
export type Errors = Partial<Record<string, string>>;

/** Client-side address validation mirroring Firestore rules. */
export function checkAddress(a: AddressValues): Errors {
  const e: Errors = {};
  if (!a.address1.trim()) e.address1 = "يرجى إدخال الشارع أو المنطقة";
  if (!a.city.trim()) e.city = "يرجى إدخال المدينة";
  const st = a.state.trim() || "YE";
  if (!/^[A-Za-z]{2}$/.test(st)) e.state = "حرفان لاتينيان مثل YE";
  const zp = a.zip.trim() || "00967";
  if (!/^\d{5}(-\d{4})?$/.test(zp)) e.zip = "5 أرقام مثل 00967";
  return e;
}

export function cleanAddress(a: AddressValues) {
  return {
    address1: a.address1.trim(),
    address2: a.address2.trim() || undefined,
    city: a.city.trim(),
    state: (a.state.trim() || "YE").toUpperCase(),
    zip: a.zip.trim() || "00967",
  };
}

export function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-2 flex items-baseline justify-between gap-3 text-[16px] font-medium md:text-[17px]">
        {label}
        {hint && <span className="font-normal text-ink-soft">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1.5 block text-[15px] font-medium text-rust">{error}</span>}
    </label>
  );
}

export function Input({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={cn("field text-[17px]", invalid && "!border-rust", className)}
    />
  );
}

/** Two big choices: ship it or pick it up (respecting live StoreSettings toggles). */
export function DeliveryChoice({
  value,
  onChange,
  stacked,
}: {
  value: Fulfilment;
  onChange: (v: Fulfilment) => void;
  stacked?: boolean;
}) {
  const { settings } = useStoreSettings();
  const { formatCents } = useCurrency();
  const shipCents = Math.round((Number(settings.shippingPrice) || 0) * 100);
  const allOpts: { id: Fulfilment; label: string; price: number; detail: string; enabled: boolean }[] = [
    {
      id: "ship",
      label: brand.fulfilment.shipping.label,
      price: shipCents,
      detail: brand.fulfilment.shipping.detail,
      enabled: settings.shippingEnabled,
    },
    {
      id: "pickup",
      label: brand.fulfilment.pickup.label,
      price: 0,
      detail: brand.fulfilment.pickup.detail,
      enabled: settings.pickupEnabled,
    },
  ];
  const opts = allOpts.filter(o => o.enabled);

  return (
    <div role="radiogroup" aria-label="طريقة الاستلام" className={cn("grid gap-3", !stacked && opts.length > 1 && "sm:grid-cols-2")}>
      {opts.map(o => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "relative flex min-h-[112px] flex-col items-start rounded-[22px] border p-5 text-right transition-all duration-200",
              on
                ? "border-ink bg-paper shadow-[0_14px_30px_-18px_rgba(30,29,27,.45)]"
                : "border-ink/15 bg-transparent hover:border-ink/35",
            )}
          >
            <span className="flex w-full items-baseline justify-between gap-3">
              <span className="flex items-center gap-3 text-[18px] font-semibold">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-colors",
                    on ? "border-ink" : "border-ink/30",
                  )}
                >
                  <span className={cn("size-2.5 rounded-full bg-ink transition-transform duration-200", on ? "scale-100" : "scale-0")} />
                </span>
                {o.label}
              </span>
              <span className="num text-[17px] font-semibold">
                {o.price ? formatCents(o.price) : "مجاني"}
              </span>
            </span>
            <span className="mt-1.5 pr-[34px] text-[15px] leading-snug text-ink-soft md:text-[16px]">{o.detail}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AddressFields({
  value,
  onChange,
  errors,
}: {
  value: AddressValues;
  onChange: (v: AddressValues) => void;
  errors: Errors;
}) {
  const set = (k: keyof AddressValues) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid grid-cols-6 gap-4">
      <Field label="الشارع / الحي" error={errors.address1} className="col-span-6">
        <Input name="address1" autoComplete="address-line1" placeholder="مثال: شارع حدة، جولة المصباحي" value={value.address1} onChange={set("address1")} invalid={!!errors.address1} />
      </Field>
      <Field label="أقرب معلم / رقم الشقة" hint="اختياري" className="col-span-6">
        <Input name="address2" autoComplete="address-line2" value={value.address2} onChange={set("address2")} />
      </Field>
      <Field label="المدينة / المحافظة" error={errors.city} className="col-span-6 sm:col-span-3">
        <Input name="city" autoComplete="address-level2" placeholder="صنعاء / عدن / تعز..." value={value.city} onChange={set("city")} invalid={!!errors.city} />
      </Field>
      <Field label="رمز الدولة" error={errors.state} className="col-span-2 sm:col-span-1">
        <Input
          name="state"
          autoComplete="address-level1"
          maxLength={2}
          dir="ltr"
          value={value.state}
          onChange={e => onChange({ ...value, state: e.target.value.toUpperCase() })}
          invalid={!!errors.state}
          className="text-center uppercase"
        />
      </Field>
      <Field label="الرمز البريدي" error={errors.zip} className="col-span-4 sm:col-span-2">
        <Input
          name="zip"
          autoComplete="postal-code"
          inputMode="numeric"
          dir="ltr"
          maxLength={10}
          value={value.zip}
          onChange={set("zip")}
          invalid={!!errors.zip}
        />
      </Field>
    </div>
  );
}
