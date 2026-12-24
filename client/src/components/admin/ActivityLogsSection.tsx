import type { ActivityEntityType, ActivityLog } from "@/lib/firebase/types";
import { stamp } from "@/lib/format";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AdminInput, AdminSelect, EmptyState, SectionHeader } from "./ui";

export function ActivityLogsSection({ logs }: { logs: ActivityLog[] }) {
  const [search, setSearch] = useState("");
  const [entity, setEntity] = useState<ActivityEntityType | "all">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter(l => {
      if (entity !== "all" && l.entityType !== entity) return false;
      if (q && !`${l.action} ${l.userName} ${l.description} ${l.entityId}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, search, entity]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="سجل النشاط"
        description="سجل تدقيق دائم لجميع تعديلات المنتجات، وتحديثات الطلبات، وتغييرات الإعدادات والفريق."
      />

      <div className="flex flex-col gap-3 rounded-[22px] border border-ink/10 bg-paper/90 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-soft" />
          <AdminInput
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث بالإجراء أو اسم الموظف أو الوصف…"
            className="pr-10"
          />
        </div>
        <AdminSelect value={entity} onChange={e => setEntity(e.target.value as ActivityEntityType | "all")} className="sm:w-[170px]">
          <option value="all">كل الأنواع</option>
          <option value="product">المنتجات</option>
          <option value="order">الطلبات</option>
          <option value="settings">الإعدادات</option>
          <option value="user">الفريق / المستخدمون</option>
          <option value="seed">البيانات التجريبية</option>
          <option value="system">النظام</option>
        </AdminSelect>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="لا يوجد نشاط مسجّل بعد" description="ستظهر التغييرات الإدارية هنا تلقائياً بشكل لحظي." />
      ) : (
        <div className="overflow-hidden rounded-[24px] border border-ink/10 bg-paper">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-right text-[14px]">
              <thead className="border-b border-ink/10 bg-plaster/60 text-[12px] font-semibold text-ink-soft">
                <tr>
                  <th className="px-4 py-3.5">الوقت</th>
                  <th className="px-4 py-3.5">الموظف</th>
                  <th className="px-4 py-3.5">الإجراء</th>
                  <th className="px-4 py-3.5">الوصف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/8">
                {filtered.map(l => (
                  <tr key={l.id} className="hover:bg-plaster/30">
                    <td className="num px-4 py-3 text-[12px] whitespace-nowrap text-ink-soft">{stamp(l.timestamp)}</td>
                    <td className="px-4 py-3 font-medium text-ink">{l.userName}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-ink/12 bg-plaster/80 px-2.5 py-0.5 text-[12px] font-medium text-ink">
                        {l.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{l.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
