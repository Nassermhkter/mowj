import { useStoreSettings } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { isSafeHref, type StoreSettings } from "@/lib/firebase/types";
import { brand, shopAddressLine } from "@shared/brand.config";
import { Instagram, Mail, MapPin, MessageCircle, MessageSquare, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { Drawer } from "./Drawer";

export const contactLinks = (
  text = `مرحباً ${brand.shortName}! لدي استفسار عن إحدى القطع.`,
  settings?: Partial<StoreSettings> | null,
) => {
  const waDigits = (settings?.whatsapp || brand.contact.whatsapp).replace(/[^\d]/g, "");
  const phoneRaw = settings?.contactPhone || brand.contact.phoneE164;
  const email = settings?.contactEmail || brand.contact.email;
  const ig = settings?.instagram || brand.contact.instagram;
  return {
    whatsapp: `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`,
    sms: `sms:${phoneRaw.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`,
    tel: `tel:${phoneRaw.replace(/[^\d+]/g, "")}`,
    mail: `mailto:${email}?subject=${encodeURIComponent(text.slice(0, 80))}`,
    map: `https://maps.google.com/?q=${encodeURIComponent(shopAddressLine())}`,
    instagram: isSafeHref(ig) ? ig : brand.contact.instagram,
    phoneDisplay: settings?.contactPhone || brand.contact.phoneDisplay,
    email,
  };
};

function Row({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  if (!isSafeHref(href)) return null;
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className="flex min-h-14 items-center gap-4 rounded-2xl px-4 text-[18px] transition-colors hover:bg-ink/5"
    >
      <span className="text-ink-soft">{icon}</span>
      {children}
    </a>
  );
}

export function ContactButtons({ text }: { text?: string }) {
  const { settings } = useStoreSettings();
  const l = contactLinks(text, settings);
  return (
    <div className="-mx-4 flex flex-col">
      <Row href={l.whatsapp} icon={<MessageCircle className="size-6" strokeWidth={1.7} />}>
        واتساب
      </Row>
      <Row href={l.sms} icon={<MessageSquare className="size-6" strokeWidth={1.7} />}>
        <span>رسالة <span dir="ltr">{l.phoneDisplay}</span></span>
      </Row>
      <Row href={l.tel} icon={<Phone className="size-6" strokeWidth={1.7} />}>
        <span>اتصال <span dir="ltr">{l.phoneDisplay}</span></span>
      </Row>
      <Row href={l.mail} icon={<Mail className="size-6" strokeWidth={1.7} />}>
        <span dir="ltr">{l.email}</span>
      </Row>
    </div>
  );
}

export function VisitPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings } = useStoreSettings();
  const { currency, setCurrency, yerRate, setYerRate } = useCurrency();
  const s = brand.shop;
  const l = contactLinks(`مرحباً ${settings.storeName || brand.shortName}! لدي استفسار عن إحدى القطع.`, settings);
  return (
    <Drawer open={open} onClose={onClose} label="زيارة المتجر" title="تفضل بزيارة المتجر">
      {settings.storeDescription && (
        <p className="mb-4 text-[16px] leading-relaxed text-ink-soft">{settings.storeDescription}</p>
      )}
      <a
        href={l.map}
        target="_blank"
        rel="noreferrer"
        className="group -mx-4 flex min-h-14 items-start gap-4 rounded-2xl px-4 py-3 hover:bg-ink/5"
      >
        <MapPin className="mt-0.5 size-6 shrink-0 text-ink-soft" strokeWidth={1.7} />
        <span className="text-[18px] leading-snug">
          {s.street}
          <br />
          {s.city}، {s.state}
        </span>
      </a>
      <dl className="mt-4 space-y-2">
        {s.hours.map(h => (
          <div key={h.days} className="flex items-baseline justify-between gap-4 text-[18px]">
            <dt className="text-ink-soft">{h.days}</dt>
            <dd className={h.time === "مغلق" ? "text-ink-soft" : "font-medium"}>{h.time}</dd>
          </div>
        ))}
      </dl>

      <div className="my-6 h-px bg-ink/10" />

      <div className="rounded-2xl border border-ink/12 bg-plaster/60 p-4">
        <div className="text-[15px] font-semibold text-ink">العملة المعروضة</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCurrency("YER")}
            className={`h-11 rounded-xl border text-[15px] font-semibold transition-colors ${
              currency === "YER" ? "border-ink bg-ink text-paper" : "border-ink/15 bg-paper text-ink"
            }`}
          >
            ريال يمني (ر.ي)
          </button>
          <button
            type="button"
            onClick={() => setCurrency("USD")}
            className={`h-11 rounded-xl border text-[15px] font-semibold transition-colors ${
              currency === "USD" ? "border-ink bg-ink text-paper" : "border-ink/15 bg-paper text-ink"
            }`}
          >
            دولار (USD $)
          </button>
        </div>
        {currency === "YER" && (
          <label className="mt-3 flex items-center justify-between gap-3 text-[14px] text-ink-soft">
            <span>سعر الصرف (ر.ي مقابل 1$)</span>
            <input
              type="number"
              min={50}
              max={20000}
              step={5}
              value={yerRate}
              onChange={e => setYerRate(Number(e.target.value) || 530)}
              className="num w-24 rounded-lg border border-ink/15 bg-paper px-2.5 py-1.5 text-center text-[15px] font-semibold text-ink"
            />
          </label>
        )}
      </div>

      <div className="my-6 h-px bg-ink/10" />
      <ContactButtons />
      <div className="-mx-4 mt-1">
        <Row href={l.instagram} icon={<Instagram className="size-6" strokeWidth={1.7} />}>
          إنستغرام
        </Row>
      </div>
    </Drawer>
  );
}
