import { useCurrency } from "@/lib/currency";
import type { Order } from "@/lib/firebase/types";
import { stamp } from "@/lib/format";
import { Mail, MessageCircle, Phone, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AdminInput, EmptyState, OrderStatusBadge, SectionHeader } from "./ui";

interface CustomerRow {
  key: string;
  name: string;
  email: string;
  phone: string;
  orders: Order[];
  totalSpent: number;
  lastOrderAt: number;
}

export function CustomersSection({
  orders,
  onOpenOrder,
}: {
  orders: Order[];
  currency: string;
  onOpenOrder: (order: Order) => void;
}) {
  const { formatUsd2 } = useCurrency();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const customers = useMemo<CustomerRow[]>(() => {
    const map = new Map<string, CustomerRow>();
    for (const o of orders) {
      const key = (o.email || o.phone || o.customerName).trim().toLowerCase();
      const ts = o.createdAt instanceof Date ? o.createdAt.getTime() : o.createdAt instanceof Date ? o.createdAt.getTime() : new Date(o.createdAt).getTime();
      const existing = map.get(key);
      if (existing) {
        existing.orders.push(o);
        if (o.status !== "cancelled") existing.totalSpent += Number(o.total) || 0;
        if (ts > existing.lastOrderAt) {
          existing.lastOrderAt = ts;
          existing.name = o.customerName;
          existing.phone = o.phone;
        }
      } else {
        map.set(key, {
          key,
          name: o.customerName,
          email: o.email,
          phone: o.phone,
          orders: [o],
          totalSpent: o.status !== "cancelled" ? Number(o.total) || 0 : 0,
          lastOrderAt: ts,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent || b.lastOrderAt - a.lastOrderAt);
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(c => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q));
  }, [customers, search]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="العملاء"
        description={`${customers.length} عميل تم تجميعهم تلقائياً من الطلبات الفعلية في المتجر.`}
      />

      <div className="rounded-[22px] border border-ink/10 bg-paper/90 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <AdminInput
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث باسم العميل أو البريد الإلكتروني أو رقم الهاتف…"
            className="pr-10"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="لا يوجد عملاء بعد"
          description="سيظهر العملاء هنا تلقائياً فور إتمام أول طلب من المتجر."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map(c => {
            const open = expanded === c.key;
            return (
              <div key={c.key} className="overflow-hidden rounded-[22px] border border-ink/10 bg-paper">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : c.key)}
                    className="min-w-0 flex-1 text-right"
                  >
                    <div className="truncate text-[16px] font-semibold text-ink">{c.name}</div>
                    <div dir="ltr" className="inline-block max-w-full truncate text-[13px] text-ink-soft">
                      {c.email} · {c.phone}
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right sm:text-left">
                      <div className="num text-[15px] font-semibold text-ink">
                        {formatUsd2(c.totalSpent)}
                      </div>
                      <div className="text-[12px] text-ink-soft">
                        {c.orders.length} {c.orders.length === 1 ? "طلب" : c.orders.length === 2 ? "طلبان" : "طلبات"}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <a
                        href={`https://wa.me/${c.phone.replace(/[^\d]/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        title="واتساب"
                        className="grid size-9 place-items-center rounded-full border border-ink/12 text-ink-soft hover:bg-ink/5 hover:text-ink"
                      >
                        <MessageCircle className="size-4" />
                      </a>
                      <a
                        href={`mailto:${c.email}`}
                        title="بريد إلكتروني"
                        className="grid size-9 place-items-center rounded-full border border-ink/12 text-ink-soft hover:bg-ink/5 hover:text-ink"
                      >
                        <Mail className="size-4" />
                      </a>
                      <a
                        href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}
                        title="اتصال"
                        className="grid size-9 place-items-center rounded-full border border-ink/12 text-ink-soft hover:bg-ink/5 hover:text-ink"
                      >
                        <Phone className="size-4" />
                      </a>
                    </div>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-ink/8 bg-plaster/45 px-4 py-3">
                    <div className="mb-2 text-[11px] font-semibold text-ink-soft">
                      سجل الطلبات
                    </div>
                    <ul className="divide-y divide-ink/8">
                      {c.orders.map(o => (
                        <li key={o.id}>
                          <button
                            type="button"
                            onClick={() => onOpenOrder(o)}
                            className="flex w-full items-center justify-between gap-3 py-2 text-right text-[13px] hover:opacity-80"
                          >
                            <div className="flex items-center gap-2">
                              <span dir="ltr" className="num font-semibold text-ink">{o.orderNumber}</span>
                              <OrderStatusBadge status={o.status} />
                              <span className="text-ink-soft">{stamp(o.createdAt)}</span>
                            </div>
                            <span className="num font-medium text-ink">{formatUsd2(o.total)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
