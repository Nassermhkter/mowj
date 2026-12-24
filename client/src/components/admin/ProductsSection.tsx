import { useCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import {
  deleteProduct,
  duplicateProduct,
  removeDemoCatalog,
  setProductStatus,
  toggleProductFeatured,
  type Actor,
} from "@/lib/firebase/services";
import type { CategoryId, Product, ProductStatus } from "@/lib/firebase/types";
import { measureLabelAr } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Copy,
  Eye,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AdminInput,
  AdminSelect,
  CATEGORY_LABELS,
  ConfirmDialog,
  EmptyState,
  PRODUCT_STATUS_LABELS,
  ProductStatusBadge,
  SectionHeader,
} from "./ui";

export function ProductsSection({
  products,
  initialCategory = "all",
  canManageCatalog,
  actor,
  onAdd,
  onEdit,
}: {
  products: Product[];
  currency: string;
  initialCategory?: CategoryId | "all";
  canManageCatalog: boolean;
  actor: Actor;
  onAdd: (category?: CategoryId) => void;
  onEdit: (product: Product) => void;
}) {
  const { formatUsd } = useCurrency();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">(initialCategory);
  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const [sortBy, setSortBy] = useState<"sort" | "newest" | "price-desc" | "price-asc" | "title">("sort");
  const [preview, setPreview] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [busy, setBusy] = useState(false);

  const demoCount = useMemo(() => products.filter(p => p.isDemo).length, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(p => {
      if (category !== "all" && p.category !== category) return false;
      if (status !== "all" && p.status !== status) return false;
      if (q) {
        const hay = `${p.title} ${p.era} ${p.tagSize} ${p.slug} ${p.description} ${p.condition}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "price-desc") return b.price - a.price;
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "newest") {
        const ta = a.createdAt instanceof Date ? a.createdAt.getTime() : a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
        const tb = b.createdAt instanceof Date ? b.createdAt.getTime() : b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
        return tb - ta;
      }
      return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title);
    });
  }, [products, search, category, status, sortBy]);

  const handleDuplicate = async (p: Product) => {
    try {
      await duplicateProduct(p, actor);
      toast.success(`تم نسخ «${p.title}» كمسودة.`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر نسخ المنتج."));
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await deleteProduct(toDelete, actor);
      toast.success(`تم حذف «${toDelete.title}».`);
      setToDelete(null);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر حذف المنتج."));
    } finally {
      setBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setBusy(true);
    try {
      const removed = await removeDemoCatalog(actor);
      toast.success(`تم حذف ${removed} من المنتجات التجريبية.`);
      setConfirmClearDemo(false);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر حذف المنتجات التجريبية."));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickStatus = async (p: Product, next: ProductStatus) => {
    try {
      await setProductStatus(p, next, actor);
      toast.success(`${p.title} ← ${PRODUCT_STATUS_LABELS[next]}`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "فشل تحديث الحالة."));
    }
  };

  const handleToggleFeatured = async (p: Product) => {
    try {
      await toggleProductFeatured(p, actor);
      toast.success(p.featured ? `تمت إزالة «${p.title}» من المميزة.` : `تم تمييز «${p.title}».`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر تحديث حالة التمييز."));
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="المنتجات"
        description={`عرض ${filtered.length} من أصل ${products.length} قطعة، متزامنة لحظياً مع المتجر.`}
        actions={
          canManageCatalog ? (
            <>
              {demoCount > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearDemo(true)}
                  className="rounded-full border border-rust/30 bg-rust/8 px-4 py-2 text-[13px] font-medium text-[color-mix(in_srgb,var(--rust)_80%,black)] hover:bg-rust/14"
                >
                  حذف التجريبي ({demoCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => onAdd(category === "all" ? undefined : category)}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-paper hover:opacity-90"
              >
                <Plus className="size-4" /> إضافة منتج
              </button>
            </>
          ) : null
        }
      />

      {/* Filter toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-[22px] border border-ink/10 bg-paper/90 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_170px_160px_170px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <AdminInput
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو الحقبة أو المقاس أو الرابط…"
            className="pr-10"
          />
        </div>
        <AdminSelect value={category} onChange={e => setCategory(e.target.value as CategoryId | "all")}>
          <option value="all">كل الأقسام</option>
          <option value="jackets">الجاكيتات</option>
          <option value="knits">الصوفيات</option>
          <option value="hats-bags">القبعات والحقائب</option>
          <option value="boots">الأحذية</option>
        </AdminSelect>
        <AdminSelect value={status} onChange={e => setStatus(e.target.value as ProductStatus | "all")}>
          <option value="all">كل الحالات</option>
          <option value="available">متاح</option>
          <option value="reserved">محجوز</option>
          <option value="sold">مباع</option>
          <option value="draft">مسودة</option>
        </AdminSelect>
        <AdminSelect value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)}>
          <option value="sort">ترتيب المعرض</option>
          <option value="newest">الأحدث أولاً</option>
          <option value="price-desc">السعر: الأعلى للأقل</option>
          <option value="price-asc">السعر: الأقل للأعلى</option>
          <option value="title">الاسم أبجدياً</option>
        </AdminSelect>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="لا توجد قطع مطابقة"
          description={products.length === 0 ? "أضف أول قطعة أو حمّل الكتالوج التجريبي من صفحة النظرة العامة." : "جرّب مسح البحث أو اختيار قسم أو حالة أخرى."}
          action={
            canManageCatalog && products.length === 0 ? (
              <button
                type="button"
                onClick={() => onAdd()}
                className="rounded-full bg-ink px-5 py-2.5 text-[14px] font-medium text-paper hover:opacity-90"
              >
                إضافة أول منتج
              </button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[24px] border border-ink/10 bg-paper">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-right text-[14px]">
              <thead className="border-b border-ink/10 bg-plaster/60 text-[12px] font-semibold text-ink-soft">
                <tr>
                  <th className="px-4 py-3.5">القطعة</th>
                  <th className="px-4 py-3.5">القسم</th>
                  <th className="px-4 py-3.5">السعر</th>
                  <th className="px-4 py-3.5">الحالة</th>
                  <th className="px-4 py-3.5">مميزة</th>
                  <th className="px-4 py-3.5 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/8">
                {filtered.map(p => (
                  <tr key={p.id} className="transition-colors hover:bg-plaster/35">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-plaster">
                          <img src={p.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-ink">{p.title}</span>
                            {p.isDemo && (
                              <span className="rounded-full border border-ink/15 bg-plaster px-2 py-0.5 text-[10px] font-medium text-ink-soft">
                                تجريبي
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[12px] text-ink-soft">
                            {p.era} · مقاس {p.tagSize} · <span dir="ltr" className="inline-block">/{p.slug}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{CATEGORY_LABELS[p.category]}</td>
                    <td className="px-4 py-3">
                      <div className="num font-semibold text-ink">{formatUsd(p.price)}</div>
                      {p.compareAtPrice && p.compareAtPrice > p.price && (
                        <div className="num text-[12px] text-ink-soft line-through">
                          {formatUsd(p.compareAtPrice)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {canManageCatalog ? (
                        <select
                          aria-label={`حالة ${p.title}`}
                          value={p.status}
                          onChange={e => void handleQuickStatus(p, e.target.value as ProductStatus)}
                          className="rounded-full border border-ink/15 bg-paper px-2.5 py-1 text-[12px] font-medium text-ink outline-none focus:border-ink/40"
                        >
                          <option value="available">متاح</option>
                          <option value="reserved">محجوز</option>
                          <option value="sold">مباع</option>
                          <option value="draft">مسودة</option>
                        </select>
                      ) : (
                        <ProductStatusBadge status={p.status} />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={!canManageCatalog}
                        onClick={() => void handleToggleFeatured(p)}
                        title={p.featured ? "إزالة من المميزة" : "تعيين كمميزة"}
                        className={cn(
                          "grid size-9 place-items-center rounded-full transition-colors disabled:opacity-50",
                          p.featured ? "bg-amber-800/12 text-amber-800" : "text-ink-soft/45 hover:bg-ink/5 hover:text-ink",
                        )}
                      >
                        <Star className="size-4" fill={p.featured ? "currentColor" : "none"} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPreview(p)}
                          title="معاينة"
                          className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-ink/6 hover:text-ink"
                        >
                          <Eye className="size-4" />
                        </button>
                        {canManageCatalog && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEdit(p)}
                              title="تعديل"
                              className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-ink/6 hover:text-ink"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDuplicate(p)}
                              title="نسخ كمسودة"
                              className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-ink/6 hover:text-ink"
                            >
                              <Copy className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setToDelete(p)}
                              title="حذف"
                              className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-rust/12 hover:text-rust"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {preview && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-ink/45 p-4 backdrop-blur-[2px]"
          onClick={() => setPreview(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-[28px] border border-ink/15 bg-paper shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-[24px] leading-none">معاينة القطعة</h2>
                <ProductStatusBadge status={preview.status} />
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="grid size-9 place-items-center rounded-full text-ink-soft hover:bg-ink/5"
                aria-label="إغلاق المعاينة"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="grid gap-6 p-6 sm:grid-cols-2">
              <div className="grid aspect-square place-items-center rounded-2xl bg-plaster p-5">
                <img src={preview.imageUrl} alt={preview.title} className="max-h-full max-w-full object-contain" />
              </div>
              <div className="flex flex-col justify-between">
                <div>
                  <div className="text-[12px] font-medium text-ink-soft">
                    {CATEGORY_LABELS[preview.category]} · {preview.era}
                  </div>
                  <h3 className="mt-1 font-display text-[28px] leading-tight">{preview.title}</h3>
                  <div className="mt-3 flex items-baseline gap-2.5">
                    <span className="num font-display text-[32px] leading-none">{formatUsd(preview.price)}</span>
                    {preview.compareAtPrice && preview.compareAtPrice > preview.price && (
                      <span className="num text-[16px] text-ink-soft line-through">
                        {formatUsd(preview.compareAtPrice)}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-[14px] text-ink-soft">
                    مقاس الملصق: <span className="font-medium text-ink">{preview.tagSize}</span>
                  </p>
                  <p className="mt-3 font-display text-[17px] text-ink">{preview.condition}</p>
                  {preview.description && <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{preview.description}</p>}
                  {preview.measurements?.length > 0 && (
                    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-ink/10 pt-3">
                      {preview.measurements.map(m => (
                        <div key={m.label}>
                          <dd className="num font-display text-[22px] leading-none">{m.inches} بوصة</dd>
                          <dt className="text-[11px] text-ink-soft">{measureLabelAr(m.label)}</dt>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
                {canManageCatalog && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = preview;
                      setPreview(null);
                      onEdit(target);
                    }}
                    className="mt-5 w-full rounded-full bg-ink px-5 py-2.5 text-[14px] font-medium text-paper hover:opacity-90"
                  >
                    تعديل هذه القطعة
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`حذف «${toDelete?.title}»؟`}
        description="سيؤدي هذا إلى حذف المنتج نهائياً من قاعدة البيانات. يمكنك تغيير الحالة إلى مباع أو مسودة بدلاً من الحذف للحفاظ على السجل."
        confirmLabel="حذف نهائي"
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />

      <ConfirmDialog
        open={confirmClearDemo}
        title={`حذف جميع المنتجات التجريبية (${demoCount})؟`}
        description="سيتم حذف المنتجات التجريبية فقط، ولن تتأثر أي منتجات أضفتها يدوياً."
        confirmLabel="حذف التجريبي"
        danger
        busy={busy}
        onConfirm={handleClearDemo}
        onCancel={() => setConfirmClearDemo(false)}
      />
    </div>
  );
}
