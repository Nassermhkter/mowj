import { useCurrency } from "@/lib/currency";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import { setProductStatus, type Actor } from "@/lib/firebase/services";
import type { CategoryId, Product, ProductStatus } from "@/lib/firebase/types";
import { stamp } from "@/lib/format";
import { Search } from "lucide-react";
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

export function InventorySection({
  products,
  canManageCatalog,
  actor,
}: {
  products: Product[];
  currency: string;
  canManageCatalog: boolean;
  actor: Actor;
}) {
  const { formatUsd } = useCurrency();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const [pending, setPending] = useState<{ product: Product; nextStatus: ProductStatus } | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(p => {
      if (category !== "all" && p.category !== category) return false;
      if (status !== "all" && p.status !== status) return false;
      if (q && !`${p.title} ${p.era} ${p.tagSize} ${p.slug}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, category, status]);

  const counts = useMemo(
    () => ({
      available: products.filter(p => p.status === "available").length,
      reserved: products.filter(p => p.status === "reserved").length,
      sold: products.filter(p => p.status === "sold").length,
      draft: products.filter(p => p.status === "draft").length,
    }),
    [products],
  );

  const confirmChange = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await setProductStatus(pending.product, pending.nextStatus, actor);
      toast.success(`تم تغيير حالة «${pending.product.title}» إلى ${PRODUCT_STATUS_LABELS[pending.nextStatus]}.`);
      setPending(null);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر تحديث حالة المخزون."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="المخزون"
        description="إدارة قطع الفينتاج الفريدة (قطعة واحدة لكل نوع). تغيير حالة قطعة محجوزة أو مباعة يتطلب تأكيداً."
      />

      {/* Quick counts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["available", "متاح", counts.available],
            ["reserved", "محجوز", counts.reserved],
            ["sold", "مباع", counts.sold],
            ["draft", "مسودة", counts.draft],
          ] as const
        ).map(([k, label, count]) => (
          <button
            key={k}
            type="button"
            onClick={() => setStatus(status === k ? "all" : k)}
            className={`rounded-2xl border p-4 text-right transition-colors ${
              status === k ? "border-ink bg-paper shadow-xs" : "border-ink/10 bg-paper/75 hover:border-ink/25"
            }`}
          >
            <div className="text-[12px] font-medium text-ink-soft">{label}</div>
            <div className="num mt-1 font-display text-[30px] leading-none text-ink">{count}</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[22px] border border-ink/10 bg-paper/90 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <AdminInput
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="تصفية المخزون بالاسم أو الحقبة أو المقاس…"
            className="pr-10"
          />
        </div>
        <AdminSelect value={category} onChange={e => setCategory(e.target.value as CategoryId | "all")} className="sm:w-[170px]">
          <option value="all">كل الأقسام</option>
          <option value="jackets">الجاكيتات</option>
          <option value="knits">الصوفيات</option>
          <option value="hats-bags">القبعات والحقائب</option>
          <option value="boots">الأحذية</option>
        </AdminSelect>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="لا توجد عناصر مخزون" description="عدّل الفلاتر أو أضف منتجات لملء المخزون." />
      ) : (
        <div className="overflow-hidden rounded-[24px] border border-ink/10 bg-paper">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-[14px]">
              <thead className="border-b border-ink/10 bg-plaster/60 text-[12px] font-semibold text-ink-soft">
                <tr>
                  <th className="px-4 py-3.5">المنتج</th>
                  <th className="px-4 py-3.5">القسم</th>
                  <th className="px-4 py-3.5">السعر</th>
                  <th className="px-4 py-3.5">الكمية</th>
                  <th className="px-4 py-3.5">آخر تحديث</th>
                  <th className="px-4 py-3.5 text-left">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/8">
                {filtered.map(p => (
                  <tr key={p.id} className="hover:bg-plaster/35">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-plaster">
                          <img src={p.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-ink">{p.title}</div>
                          <div className="text-[12px] text-ink-soft">{p.era} · مقاس {p.tagSize}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{CATEGORY_LABELS[p.category]}</td>
                    <td className="num px-4 py-3 font-medium text-ink">{formatUsd(p.price)}</td>
                    <td className="num px-4 py-3 text-ink-soft">{p.stock}</td>
                    <td className="num px-4 py-3 text-[12px] text-ink-soft">{stamp(p.updatedAt)}</td>
                    <td className="px-4 py-3 text-left">
                      {canManageCatalog ? (
                        <select
                          aria-label={`حالة مخزون ${p.title}`}
                          value={p.status}
                          onChange={e => {
                            const nextStatus = e.target.value as ProductStatus;
                            if (nextStatus === p.status) return;
                            setPending({ product: p, nextStatus });
                          }}
                          className="rounded-full border border-ink/15 bg-paper px-3 py-1 text-[12px] font-medium text-ink outline-none focus:border-ink/40"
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        title="تأكيد تغيير حالة المخزون"
        description={
          pending
            ? `تغيير حالة «${pending.product.title}» من ${PRODUCT_STATUS_LABELS[pending.product.status]} إلى ${PRODUCT_STATUS_LABELS[pending.nextStatus]}؟${
                pending.product.status === "reserved"
                  ? " ملاحظة: قد تكون هذه القطعة مرتبطة بطلب مفتوح."
                  : ""
              }`
            : ""
        }
        confirmLabel="تحديث الحالة"
        danger={pending?.nextStatus === "sold"}
        busy={busy}
        onConfirm={confirmChange}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
