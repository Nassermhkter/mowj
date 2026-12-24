import { useCurrency } from "@/lib/currency";
import type { CategoryId, Product } from "@/lib/firebase/types";
import { brand } from "@shared/brand.config";
import { ArrowLeft, Plus } from "lucide-react";
import { SectionHeader } from "./ui";

const FIXTURE_LABEL_AR: Record<string, string> = {
  rack: "علاّقة ملابس",
  shelves: "أرفف خشبية",
  pegs: "خطافات حائط",
  plinth: "منصة عرض",
};

export function CategoriesSection({
  products,
  canManageCatalog,
  onBrowseCategory,
  onAddInCategory,
}: {
  products: Product[];
  currency: string;
  canManageCatalog: boolean;
  onBrowseCategory: (category: CategoryId) => void;
  onAddInCategory: (category: CategoryId) => void;
}) {
  const { formatUsd } = useCurrency();

  return (
    <div className="space-y-6">
      <SectionHeader
        title="الأقسام"
        description="جدران العرض الأربعة الأصلية في متجر لوس ثريد فينتاج."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {brand.walls.map(wall => {
          const list = products.filter(p => p.category === wall.id);
          const avail = list.filter(p => p.status === "available").length;
          const reserved = list.filter(p => p.status === "reserved").length;
          const sold = list.filter(p => p.status === "sold").length;
          const draft = list.filter(p => p.status === "draft").length;
          const value = list.filter(p => p.status === "available").reduce((s, p) => s + p.price, 0);
          const thumbs = list.slice(0, 4);

          return (
            <div
              key={wall.id}
              className="flex flex-col justify-between rounded-[26px] border border-ink/10 bg-paper p-6 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold text-ink-soft">
                      العرض: {FIXTURE_LABEL_AR[wall.fixture] ?? wall.fixture}
                    </div>
                    <h2 className="mt-1 font-display text-[32px] leading-none text-ink">{wall.label}</h2>
                  </div>
                  <div className="text-left">
                    <div className="num font-display text-[32px] leading-none text-ink">{list.length}</div>
                    <div className="text-[12px] text-ink-soft">قطعة</div>
                  </div>
                </div>

                {thumbs.length > 0 && (
                  <div className="mt-4 grid grid-cols-4 gap-2">
                    {thumbs.map(t => (
                      <div key={t.id} className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-plaster p-1.5">
                        <img src={t.imageUrl} alt="" className="max-h-full max-w-full object-contain" />
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl bg-plaster/70 p-3 text-center">
                  <div>
                    <div className="num text-[18px] font-semibold text-emerald-900">{avail}</div>
                    <div className="text-[11px] text-ink-soft">متاح</div>
                  </div>
                  <div>
                    <div className="num text-[18px] font-semibold text-amber-900">{reserved}</div>
                    <div className="text-[11px] text-ink-soft">محجوز</div>
                  </div>
                  <div>
                    <div className="num text-[18px] font-semibold text-rust">{sold}</div>
                    <div className="text-[11px] text-ink-soft">مباع</div>
                  </div>
                  <div>
                    <div className="num text-[18px] font-semibold text-ink-soft">{draft}</div>
                    <div className="text-[11px] text-ink-soft">مسودة</div>
                  </div>
                </div>

                <p className="mt-3 text-[13px] text-ink-soft">
                  قيمة القطع المتاحة: <span className="num font-semibold text-ink">{formatUsd(value)}</span>
                </p>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onBrowseCategory(wall.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/15 px-4 py-2.5 text-[13px] font-medium text-ink hover:bg-ink/5"
                >
                  عرض القطع <ArrowLeft className="size-3.5" />
                </button>
                {canManageCatalog && (
                  <button
                    type="button"
                    onClick={() => onAddInCategory(wall.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-paper hover:opacity-90"
                  >
                    <Plus className="size-3.5" /> إضافة
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
