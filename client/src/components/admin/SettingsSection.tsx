import { useCurrency, type SupportedCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import { saveStoreSettings, type Actor } from "@/lib/firebase/services";
import type { StoreSettings } from "@/lib/firebase/types";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminInput, AdminSelect, AdminTextarea, SectionHeader } from "./ui";

export function SettingsSection({
  settings,
  canManageSettings,
  actor,
}: {
  settings: StoreSettings;
  canManageSettings: boolean;
  actor: Actor;
}) {
  const { currency, setCurrency, yerRate, setYerRate } = useCurrency();
  const [form, setForm] = useState({
    storeName: settings.storeName,
    storeDescription: settings.storeDescription,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    whatsapp: settings.whatsapp,
    instagram: settings.instagram,
    shippingPrice: String(settings.shippingPrice),
    pickupEnabled: settings.pickupEnabled,
    shippingEnabled: settings.shippingEnabled,
    currency: settings.currency === "USD" ? "USD" : "YER",
    announcement: settings.announcement,
  });
  const [rateInput, setRateInput] = useState(String(yerRate));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      storeName: settings.storeName,
      storeDescription: settings.storeDescription,
      contactEmail: settings.contactEmail,
      contactPhone: settings.contactPhone,
      whatsapp: settings.whatsapp,
      instagram: settings.instagram,
      shippingPrice: String(settings.shippingPrice),
      pickupEnabled: settings.pickupEnabled,
      shippingEnabled: settings.shippingEnabled,
      currency: settings.currency === "USD" ? "USD" : "YER",
      announcement: settings.announcement,
    });
  }, [settings]);

  useEffect(() => {
    setRateInput(String(yerRate));
  }, [yerRate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageSettings) return;
    setSaving(true);
    try {
      const nextCur: SupportedCurrency = form.currency === "USD" ? "USD" : "YER";
      const parsedRate = Number(rateInput);
      if (Number.isFinite(parsedRate) && parsedRate >= 50 && parsedRate <= 20000) {
        setYerRate(parsedRate);
      }
      setCurrency(nextCur);

      await saveStoreSettings(
        {
          storeName: form.storeName,
          storeDescription: form.storeDescription,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone,
          whatsapp: form.whatsapp,
          instagram: form.instagram,
          shippingPrice: Math.max(0, Number(form.shippingPrice) || 0),
          pickupEnabled: form.pickupEnabled,
          shippingEnabled: form.shippingEnabled,
          currency: nextCur,
          announcement: form.announcement,
        },
        actor,
      );
      toast.success("تم حفظ إعدادات المتجر والعملة ومزامنتها مباشرة.");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذّر حفظ الإعدادات."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="إعدادات المتجر"
        description="تُطبَّق التغييرات فوراً على المتجر والعملة المعروضة ورسوم التوصيل ومعلومات التواصل."
      />

      {!canManageSettings && (
        <div className="rounded-2xl border border-ink/15 bg-paper px-4 py-3 text-[14px] text-ink-soft">
          عرض للقراءة فقط. يقتصر التعديل على المالك والمدير العام.
        </div>
      )}

      <form onSubmit={e => void submit(e)} className="max-w-3xl space-y-6">
        <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
          <h2 className="mb-4 font-display text-[20px] font-bold">الهوية وشريط الإعلان</h2>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">اسم المتجر</label>
              <AdminInput
                disabled={!canManageSettings}
                value={form.storeName}
                onChange={e => setForm({ ...form, storeName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">وصف المتجر</label>
              <AdminTextarea
                rows={3}
                disabled={!canManageSettings}
                value={form.storeDescription}
                onChange={e => setForm({ ...form, storeDescription: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">شريط الإعلان العلوي (اختياري)</label>
              <AdminInput
                disabled={!canManageSettings}
                value={form.announcement}
                onChange={e => setForm({ ...form, announcement: e.target.value })}
                placeholder="مثال: تشكيلة جديدة وصلت اليوم — الأسعار بالريال اليمني!"
              />
              <p className="mt-1 text-[12px] text-ink-soft">اتركه فارغاً لإخفاء الشريط من المتجر.</p>
            </div>
          </div>
        </section>

        <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
          <h2 className="mb-4 font-display text-[20px] font-bold">العملة والتوصيل</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">العملة الافتراضية</label>
              <AdminSelect
                disabled={!canManageSettings}
                value={form.currency}
                onChange={e => {
                  const v = e.target.value === "USD" ? "USD" : "YER";
                  setForm({ ...form, currency: v });
                  setCurrency(v);
                }}
              >
                <option value="YER">الريال اليمني (ر.ي)</option>
                <option value="USD">الدولار الأمريكي (USD $)</option>
              </AdminSelect>
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">سعر الصرف (ر.ي مقابل 1$)</label>
              <AdminInput
                type="number"
                step="5"
                min="50"
                max="20000"
                dir="ltr"
                disabled={!canManageSettings}
                value={rateInput}
                onChange={e => {
                  setRateInput(e.target.value);
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 50 && n <= 20000) setYerRate(n);
                }}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">رسوم التوصيل الثابتة (أساس بالدولار)</label>
              <AdminInput
                type="number"
                step="0.5"
                min="0"
                dir="ltr"
                disabled={!canManageSettings}
                value={form.shippingPrice}
                onChange={e => setForm({ ...form, shippingPrice: e.target.value })}
              />
              {currency === "YER" && (
                <p className="mt-1 text-[12px] text-ink-soft">
                  ≈ {Math.round((Number(form.shippingPrice) || 0) * yerRate).toLocaleString("en-US")} ر.ي
                </p>
              )}
            </div>
          </div>
          <p className="mt-3 text-[12px] text-ink-soft">
            تُحفظ الأسعار الأساسية بالدولار في قاعدة البيانات لضمان دقة الحسابات، وتُعرض وتحوّل تلقائياً إلى الريال اليمني حسب سعر الصرف المحدد أعلاه.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:gap-6">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-[14px] font-medium">
              <input
                type="checkbox"
                disabled={!canManageSettings}
                checked={form.shippingEnabled}
                onChange={e => setForm({ ...form, shippingEnabled: e.target.checked })}
                className="size-4 accent-ink"
              />
              تفعيل التوصيل والشحن
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-[14px] font-medium">
              <input
                type="checkbox"
                disabled={!canManageSettings}
                checked={form.pickupEnabled}
                onChange={e => setForm({ ...form, pickupEnabled: e.target.checked })}
                className="size-4 accent-ink"
              />
              تفعيل الاستلام من المتجر
            </label>
          </div>
        </section>

        <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
          <h2 className="mb-4 font-display text-[20px] font-bold">قنوات التواصل</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">البريد الإلكتروني</label>
              <AdminInput
                type="email"
                dir="ltr"
                disabled={!canManageSettings}
                value={form.contactEmail}
                onChange={e => setForm({ ...form, contactEmail: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">رقم الهاتف</label>
              <AdminInput
                dir="ltr"
                disabled={!canManageSettings}
                value={form.contactPhone}
                onChange={e => setForm({ ...form, contactPhone: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">رقم واتساب (مع رمز الدولة دون +)</label>
              <AdminInput
                dir="ltr"
                disabled={!canManageSettings}
                value={form.whatsapp}
                onChange={e => setForm({ ...form, whatsapp: e.target.value })}
                placeholder="967770000142"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">رابط إنستغرام</label>
              <AdminInput
                dir="ltr"
                disabled={!canManageSettings}
                value={form.instagram}
                onChange={e => setForm({ ...form, instagram: e.target.value })}
                placeholder="https://instagram.com/..."
              />
            </div>
          </div>
        </section>

        {canManageSettings && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-ink px-7 py-3 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "جاري الحفظ…" : "حفظ الإعدادات"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
