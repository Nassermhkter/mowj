import { useCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import {
  createProduct,
  slugify,
  updateProduct,
  uploadProductImage,
  type Actor,
} from "@/lib/firebase/services";
import {
  isSafeImageUrl,
  type CategoryId,
  type ImageKind,
  type MeasurementRow,
  type Product,
  type ProductStatus,
} from "@/lib/firebase/types";
import { moneyUsd } from "@/lib/format";
import { ArrowRight, Plus, Trash2, Upload } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import {
  AdminInput,
  AdminSelect,
  AdminTextarea,
  CATEGORY_LABELS,
  ProductStatusBadge,
  SectionHeader,
} from "./ui";

const LOCAL_ASSET_PRESETS = [
  "/scene/pieces/j-denim-trucker.webp",
  "/scene/pieces/j-black-leather-moto.webp",
  "/scene/pieces/j-olive-m65.webp",
  "/scene/pieces/j-rust-suede-trucker.webp",
  "/scene/pieces/k-cream-aran.webp",
  "/scene/pieces/k-rust-shetland.webp",
  "/scene/pieces/h-tan-cattleman.webp",
  "/scene/pieces/b-saddle-bag.webp",
  "/scene/pieces/s-tan-cowboy.webp",
  "/scene/pieces/s-black-engineer.webp",
];

export function ProductFormSection({
  editing,
  defaultCategory = "jackets",
  actor,
  onSaved,
  onCancel,
}: {
  editing: Product | null;
  defaultCategory?: CategoryId;
  currency: string;
  actor: Actor;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { formatUsd, currency: displayCurrency, yerRate } = useCurrency();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [slug, setSlug] = useState(editing?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(editing));
  const [category, setCategory] = useState<CategoryId>(editing?.category ?? defaultCategory);
  const [era, setEra] = useState(editing?.era ?? "التسعينات");
  const [tagSize, setTagSize] = useState(editing?.tagSize ?? "M");
  const [condition, setCondition] = useState(editing?.condition ?? "حالة فينتاج نظيفة وممتازة.");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [price, setPrice] = useState(editing ? String(editing.price) : "");
  const [compareAtPrice, setCompareAtPrice] = useState(
    editing?.compareAtPrice ? String(editing.compareAtPrice) : "",
  );
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? "/scene/pieces/j-denim-trucker.webp");
  const [imageKind, setImageKind] = useState<ImageKind>(editing?.imageKind ?? "cutout");
  const [gallery, setGallery] = useState<string[]>(editing?.gallery ?? []);
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [status, setStatus] = useState<ProductStatus>(editing?.status ?? "available");
  const [featured, setFeatured] = useState(editing?.featured ?? false);
  const [stock, setStock] = useState(String(editing?.stock ?? 1));
  const [scale, setScale] = useState(String(editing?.scale ?? 1));
  const [hangAt, setHangAt] = useState(String(editing?.hangAt ?? 0));
  const [measurements, setMeasurements] = useState<MeasurementRow[]>(
    editing?.measurements?.length
      ? editing.measurements
      : [
          { label: "العرض (Pit to pit)", inches: 22 },
          { label: "الطول", inches: 26 },
        ],
  );

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched) setSlug(slugify(val));
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setUploadNote(null);
    try {
      const url = await uploadProductImage(file);
      setImageUrl(url);
      if (!gallery.includes(url)) setGallery(prev => [url, ...prev]);
      toast.success("تم رفع الصورة إلى Firebase Storage.");
    } catch (err) {
      const msg = friendlyErrorMessage(err, "الرفع غير متاح حالياً — يمكنك لصق رابط الصورة مباشرة.");
      setUploadNote(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const addGalleryUrl = () => {
    const trimmed = newGalleryUrl.trim();
    if (!isSafeImageUrl(trimmed)) {
      toast.error("أدخل رابط صورة صحيح يبدأ بـ https:// أو مسار محلي /path.");
      return;
    }
    if (!gallery.includes(trimmed)) setGallery(prev => [...prev, trimmed]);
    setNewGalleryUrl("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 2) {
      setFormError("يرجى إدخال اسم المنتج.");
      return;
    }
    const priceNum = Number(price);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError("يرجى إدخال سعر صحيح.");
      return;
    }
    if (!isSafeImageUrl(imageUrl)) {
      setFormError("يجب أن يكون رابط الصورة الرئيسية صالحاً ويبدأ بـ https:// أو http:// أو /مسار-محلي.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        slug: slugify(slug || title),
        description: description.trim(),
        category,
        era: era.trim() || "فينتاج",
        tagSize: tagSize.trim() || "مقاس موحد",
        condition: condition.trim() || "حالة فينتاج جيدة.",
        price: priceNum,
        compareAtPrice: compareAtPrice.trim() ? Number(compareAtPrice) : null,
        imageUrl: imageUrl.trim(),
        imageKind,
        gallery: gallery.filter(u => isSafeImageUrl(u)),
        status,
        featured,
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        scale: Number(scale) || 1,
        hangAt: Number(hangAt) || 0,
        measurements: measurements.filter(m => m.label.trim() && Number.isFinite(Number(m.inches))),
      };

      if (editing) {
        await updateProduct(editing.id, payload, editing, actor);
        toast.success(`تم حفظ التعديلات على «${payload.title}».`);
      } else {
        await createProduct(payload, actor);
        toast.success(`تم نشر «${payload.title}» في المتجر.`);
      }
      onSaved();
    } catch (err) {
      setFormError(friendlyErrorMessage(err, "تعذر حفظ المنتج."));
    } finally {
      setSaving(false);
    }
  };

  const previewPrice = Number(price) || 0;
  const previewCompare = compareAtPrice.trim() ? Number(compareAtPrice) : null;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={editing ? "تعديل منتج" : "إضافة منتج جديد"}
        description={
          editing
            ? `تعديل القطعة ${editing.id} في قاعدة البيانات.`
            : "أضف قطعة فينتاج فريدة مع القياسات وصور المعرض وإعدادات العرض ثلاثي الأبعاد."
        }
        actions={
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-4 py-2 text-[13px] font-medium text-ink hover:bg-ink/5"
          >
            <ArrowRight className="size-4" /> العودة للمنتجات
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form onSubmit={e => void submit(e)} className="space-y-6">
          {formError && (
            <div role="alert" className="rounded-2xl border border-rust/30 bg-rust/10 px-4 py-3 text-[14px] text-[color-mix(in_srgb,var(--rust)_82%,black)]">
              {formError}
            </div>
          )}

          {/* Basic info */}
          <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
            <h2 className="mb-4 font-display text-[22px]">التفاصيل الأساسية</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium">اسم القطعة *</label>
                <AdminInput value={title} onChange={e => handleTitleChange(e.target.value)} placeholder="جاكيت دينم كلاسيكي من الثمانينات" required />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">الرابط المختصر (Slug)</label>
                <AdminInput
                  dir="ltr"
                  value={slug}
                  onChange={e => {
                    setSlugTouched(true);
                    setSlug(slugify(e.target.value));
                  }}
                  placeholder="denim-trucker-jacket"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">القسم *</label>
                <AdminSelect value={category} onChange={e => setCategory(e.target.value as CategoryId)}>
                  <option value="jackets">الجاكيتات</option>
                  <option value="knits">الصوفيات</option>
                  <option value="hats-bags">القبعات والحقائب</option>
                  <option value="boots">الأحذية</option>
                </AdminSelect>
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">الحقبة</label>
                <AdminInput value={era} onChange={e => setEra(e.target.value)} placeholder="الثمانينات" />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">مقاس الملصق</label>
                <AdminInput value={tagSize} onChange={e => setTagSize(e.target.value)} placeholder="L" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium">ملاحظة الحالة</label>
                <AdminInput value={condition} onChange={e => setCondition(e.target.value)} placeholder="تدرج لون خفيف على المرفقين، الأزرار النحاسية متماسكة." />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-medium">الوصف</label>
                <AdminTextarea rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="اكتب قصة القطعة ونوع القماش والمنشأ وملاحظات المقاس…" />
              </div>
            </div>
          </section>

          {/* Pricing & Inventory */}
          <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
            <h2 className="mb-4 font-display text-[22px]">التسعير والحالة</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">السعر الأساسي (USD $) *</label>
                <AdminInput dir="ltr" type="number" step="0.01" min="0" value={price} onChange={e => setPrice(e.target.value)} placeholder="185" required />
                {previewPrice > 0 && (
                  <p className="mt-1 text-[11px] text-ink-soft">
                    يعادل تقريباً:{" "}
                    <span className="num font-semibold text-ink">
                      {moneyUsd(previewPrice, { currency: "YER", yerRate })}
                    </span>
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">السعر قبل الخصم (USD $)</label>
                <AdminInput dir="ltr" type="number" step="0.01" min="0" value={compareAtPrice} onChange={e => setCompareAtPrice(e.target.value)} placeholder="اختياري" />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">الحالة</label>
                <AdminSelect value={status} onChange={e => setStatus(e.target.value as ProductStatus)}>
                  <option value="available">متاح</option>
                  <option value="draft">مسودة</option>
                  <option value="reserved">محجوز</option>
                  <option value="sold">مباع</option>
                </AdminSelect>
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">الكمية (قطعة فريدة)</label>
                <AdminInput dir="ltr" type="number" min="0" max="100" value={stock} onChange={e => setStock(e.target.value)} />
              </div>
            </div>
            <p className="mt-3 text-[12px] text-ink-soft">
              تُحفظ الأسعار الأساسية بالدولار في قاعدة البيانات لضمان التوافق مع قواعد الحماية، وتُعرض تلقائياً بالعملة المختارة ({displayCurrency === "YER" ? `الريال اليمني بسعر صرف ${yerRate} ر.ي/$` : "الدولار الأمريكي"}).
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2.5 text-[14px] font-medium text-ink">
              <input
                type="checkbox"
                checked={featured}
                onChange={e => setFeatured(e.target.checked)}
                className="size-4 rounded border-ink/30 accent-ink"
              />
              تعيين كقطعة مميزة
            </label>
          </section>

          {/* Images */}
          <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
            <h2 className="mb-4 font-display text-[22px]">الصور والعرض ثلاثي الأبعاد</h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium">رابط الصورة الرئيسية *</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <AdminInput dir="ltr" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://… or /scene/pieces/…" />
                  <label className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-ink/15 bg-plaster px-4 py-2.5 text-[13px] font-medium text-ink hover:bg-ink/8">
                    <Upload className="size-4" />
                    {uploading ? "جاري الرفع…" : "رفع صورة"}
                    <input type="file" accept="image/png,image/webp,image/jpeg" onChange={e => void handleUpload(e)} className="hidden" disabled={uploading} />
                  </label>
                </div>
                {uploadNote && (
                  <p className="mt-2 rounded-xl border border-amber-900/20 bg-amber-50 px-3 py-2 text-[12px] text-amber-950">
                    {uploadNote}
                  </p>
                )}
              </div>

              <div>
                <span className="mb-1.5 block text-[12px] font-medium text-ink-soft">اختيار سريع من صور المعرض المحلية</span>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {LOCAL_ASSET_PRESETS.map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setImageUrl(preset)}
                      className={`grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border bg-plaster p-1 ${
                        imageUrl === preset ? "border-ink ring-1 ring-ink/30" : "border-ink/12 hover:border-ink/30"
                      }`}
                    >
                      <img src={preset} alt="" className="max-h-full max-w-full object-contain" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium">نمط الصورة</label>
                  <AdminSelect value={imageKind} onChange={e => setImageKind(e.target.value as ImageKind)}>
                    <option value="cutout">مفرّغة (Cutout)</option>
                    <option value="photo">صورة بإطار كرافت</option>
                  </AdminSelect>
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium">المقياس ثلاثي الأبعاد</label>
                  <AdminInput dir="ltr" type="number" step="0.05" min="0.4" max="2.5" value={scale} onChange={e => setScale(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium">إزاحة التعليق (0–0.9)</label>
                  <AdminInput dir="ltr" type="number" step="0.05" min="0" max="0.9" value={hangAt} onChange={e => setHangAt(e.target.value)} />
                </div>
              </div>

              {/* Gallery URLs */}
              <div className="border-t border-ink/10 pt-4">
                <label className="mb-1.5 block text-[13px] font-medium">صور إضافية للمعرض</label>
                <div className="flex gap-2">
                  <AdminInput
                    dir="ltr"
                    value={newGalleryUrl}
                    onChange={e => setNewGalleryUrl(e.target.value)}
                    placeholder="https://… or /scene/pieces/…"
                    onKeyDown={e => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addGalleryUrl();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={addGalleryUrl}
                    className="shrink-0 rounded-xl border border-ink/15 px-4 py-2.5 text-[13px] font-medium hover:bg-ink/5"
                  >
                    إضافة
                  </button>
                </div>
                {gallery.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {gallery.map((u, idx) => (
                      <div key={`${u}-${idx}`} className="relative flex items-center gap-2 rounded-xl border border-ink/12 bg-plaster/70 p-1.5 pl-2">
                        <img src={u} alt="" className="size-9 rounded-lg object-contain" />
                        <button
                          type="button"
                          onClick={() => setGallery(prev => prev.filter((_, i) => i !== idx))}
                          className="text-ink-soft hover:text-rust"
                          aria-label="حذف الصورة"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Measurements */}
          <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-[22px]">القياسات (بالبوصة)</h2>
              <button
                type="button"
                onClick={() => setMeasurements(prev => [...prev, { label: "", inches: 0 }])}
                className="inline-flex items-center gap-1 rounded-full border border-ink/15 px-3 py-1.5 text-[12px] font-medium hover:bg-ink/5"
              >
                <Plus className="size-3.5" /> إضافة قياس
              </button>
            </div>
            <div className="space-y-2.5">
              {measurements.map((m, idx) => (
                <div key={idx} className="grid grid-cols-[minmax(0,1fr)_110px_40px] gap-2">
                  <AdminInput
                    placeholder="التسمية (مثال: الصدر، الطول)"
                    value={m.label}
                    onChange={e =>
                      setMeasurements(prev => prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)))
                    }
                  />
                  <AdminInput
                    dir="ltr"
                    type="number"
                    step="0.25"
                    min="0"
                    value={m.inches}
                    onChange={e =>
                      setMeasurements(prev =>
                        prev.map((row, i) => (i === idx ? { ...row, inches: Number(e.target.value) } : row)),
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setMeasurements(prev => prev.filter((_, i) => i !== idx))}
                    className="grid place-items-center rounded-xl border border-ink/12 text-ink-soft hover:bg-rust/10 hover:text-rust"
                    aria-label="حذف القياس"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border border-ink/15 bg-paper px-6 py-3 text-[14px] font-medium text-ink hover:bg-ink/5"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-ink px-7 py-3 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "جاري الحفظ…" : editing ? "حفظ التعديلات" : "نشر المنتج"}
            </button>
          </div>
        </form>

        {/* Live Preview Sidebar */}
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-[24px] border border-ink/10 bg-paper p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-ink-soft">معاينة مباشرة</span>
              <ProductStatusBadge status={status} />
            </div>
            <div className="grid aspect-square place-items-center overflow-hidden rounded-2xl bg-plaster p-5">
              {isSafeImageUrl(imageUrl) ? (
                <img src={imageUrl} alt={title || "معاينة"} className="max-h-full max-w-full object-contain drop-shadow-md" />
              ) : (
                <span className="text-[13px] text-ink-soft">أدخل رابط صورة صالحاً</span>
              )}
            </div>
            <div className="mt-4">
              <div className="text-[12px] font-medium text-ink-soft">
                {CATEGORY_LABELS[category]} · {era || "فينتاج"}
              </div>
              <h3 className="mt-0.5 font-display text-[26px] leading-tight text-ink">
                {title || "قطعة فينتاج بدون عنوان"}
              </h3>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="num font-display text-[32px] leading-none text-ink">
                  {formatUsd(previewPrice)}
                </span>
                {previewCompare && previewCompare > previewPrice && (
                  <span className="num text-[15px] text-ink-soft line-through">
                    {formatUsd(previewCompare)}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[13px] text-ink-soft">مقاس {tagSize || "—"}</p>
              <p className="mt-2 font-display text-[16px] text-ink">{condition}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
