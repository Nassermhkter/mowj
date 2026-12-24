import { useBag } from "@/lib/bag";
import { useCatalog, useStoreSettings } from "@/lib/catalog";
import { useCurrency } from "@/lib/currency";
import { brand } from "@shared/brand.config";
import { useLocation } from "wouter";
import { Drawer } from "./Drawer";
import { StatusTag } from "./PieceDetail";

export function BagDrawer() {
  const bag = useBag();
  const { byId, isLoading } = useCatalog();
  const { settings } = useStoreSettings();
  const { formatCents } = useCurrency();
  const [, go] = useLocation();
  const items = bag.ids.map(id => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
  const ready = items.filter(p => p.status === "available");
  const gone = items.filter(p => p.status !== "available");
  const subtotal = ready.reduce((s, p) => s + p.priceCents, 0);
  const shipCents = Math.round((Number(settings.shippingPrice) || 0) * 100);
  const n = ready.length;

  return (
    <Drawer
      open={bag.open}
      onClose={() => bag.setOpen(false)}
      label="الحقيبة"
      title="حقيبة التسوق"
      footer={
        items.length > 0 ? (
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[18px]">المجموع الفرعي</span>
              <span className="num font-display text-[32px] leading-none">{formatCents(subtotal)}</span>
            </div>
            <p className="mt-2 text-[15px] md:text-[16px] text-ink-soft">
              {settings.shippingEnabled && settings.pickupEnabled
                ? `التوصيل ${formatCents(shipCents)} ثابت، أو الاستلام مجاناً من ${brand.shop.city}.`
                : settings.shippingEnabled
                  ? `التوصيل ${formatCents(shipCents)} ثابت.`
                  : `استلام مجاني من متجرنا في ${brand.shop.city}.`}
            </p>
            <button
              type="button"
              className="btn btn-ink mt-4 w-full"
              disabled={!n}
              onClick={() => {
                bag.setOpen(false);
                go("/checkout");
              }}
            >
              إتمام الطلب {n > 0 && `· ${n} ${n === 1 ? "قطعة" : "قطع"}`}
            </button>
          </div>
        ) : null
      }
    >
      {!items.length && !isLoading && (
        <div className="flex flex-col items-start gap-5 pt-4">
          <p className="font-display text-[22px] text-ink-soft">حقيبتك فارغة حالياً.</p>
          <button type="button" className="btn btn-quiet" onClick={() => bag.setOpen(false)}>
            العودة إلى المعرض
          </button>
        </div>
      )}
      <ul className="divide-y divide-ink/10">
        {[...ready, ...gone].map(p => {
          const out = p.status !== "available";
          return (
            <li key={p.id} className="flex items-center gap-4 py-4">
              <div className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-plaster">
                <img
                  src={p.imageUrl}
                  alt=""
                  className={out ? "h-[88%] w-[88%] object-contain opacity-50 grayscale" : "h-[88%] w-[88%] object-contain"}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[17px] font-medium">{p.title}</div>
                <div className="text-[15px] text-ink-soft">
                  {p.era} · المقاس {p.tagSize}
                </div>
                {out ? (
                  <div className="mt-2 flex items-center gap-3">
                    <StatusTag status={p.status} />
                  </div>
                ) : (
                  <div className="num mt-1 text-[17px] font-semibold">{formatCents(p.priceCents)}</div>
                )}
              </div>
              <button
                type="button"
                className="btn btn-quiet h-12 shrink-0 !px-4 text-[15px]"
                onClick={() => bag.remove(p.id)}
              >
                إزالة
              </button>
            </li>
          );
        })}
      </ul>
      {gone.length > 0 && (
        <p className="mt-2 text-[15px] text-ink-soft">
          {gone.length === 1 ? "إحدى القطع" : "بعض القطع"} تم شراؤها من عميل آخر. كل قطعة فريدة ولا يمكن توفير بديل مطابق لها.
        </p>
      )}
    </Drawer>
  );
}
