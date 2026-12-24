import { useSupabaseAuth } from "@/lib/firebase/auth";
import { friendlyErrorMessage } from "@/lib/firebase/errors";
import { updateOwnProfileName } from "@/lib/firebase/services";
import type { UserRole } from "@/lib/firebase/types";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminInput, ROLE_LABELS, RoleBadge, SectionHeader } from "./ui";

const PERMISSION_ROWS: { cap: string; roles: UserRole[] }[] = [
  { cap: "عرض لوحة التحكم والمخزون والطلبات", roles: ["owner", "admin", "manager", "fulfillment", "viewer"] },
  { cap: "تحديث حالة الطلبات وأرقام التتبع", roles: ["owner", "admin", "manager", "fulfillment"] },
  { cap: "إضافة وتعديل وإدارة المنتجات", roles: ["owner", "admin", "manager"] },
  { cap: "تعديل إعدادات المتجر والشحن والعملة", roles: ["owner", "admin"] },
  { cap: "دعوة الأعضاء وإدارة صلاحيات الفريق", roles: ["owner"] },
];

export function ProfileSection({ role }: { role: UserRole }) {
  const { firebaseUser, profile, sendResetEmail, logout, refreshProfile } = useSupabaseAuth();
  const [name, setName] = useState(profile?.name ?? firebaseUser?.displayName ?? "");
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setName(profile?.name ?? firebaseUser?.displayName ?? "");
  }, [profile?.name, firebaseUser?.displayName]);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !name.trim()) return;
    setSaving(true);
    try {
      await updateOwnProfileName(firebaseUser.uid, name.trim());
      await refreshProfile();
      toast.success("تم تحديث الاسم الظاهر.");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر تحديث الاسم الظاهر."));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!firebaseUser?.email) return;
    setResetting(true);
    try {
      await sendResetEmail(firebaseUser.email);
      toast.success(`تم إرسال رابط إعادة تعيين كلمة المرور إلى ${firebaseUser.email}.`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر إرسال رابط إعادة تعيين كلمة المرور."));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <SectionHeader
        title="الحساب والأمان"
        description="إدارة اسمك الظاهر، واستعادة كلمة المرور، ومراجعة صلاحيات دورك في النظام."
      />

      <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[24px] leading-none">بيانات الحساب</h2>
            <p dir="ltr" className="mt-1 inline-block text-[13px] text-ink-soft">{firebaseUser?.email}</p>
          </div>
          <RoleBadge role={role} />
        </div>

        <form onSubmit={e => void handleSaveName(e)} className="flex flex-col gap-3 sm:flex-row">
          <AdminInput
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="الاسم الظاهر"
          />
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="shrink-0 rounded-full bg-ink px-6 py-2.5 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
          >
            {saving ? "جاري الحفظ…" : "حفظ الاسم"}
          </button>
        </form>
      </section>

      <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
        <h2 className="mb-3 font-display text-[22px]">صلاحيات الدور ({ROLE_LABELS[role]})</h2>
        <ul className="divide-y divide-ink/8">
          {PERMISSION_ROWS.map(row => {
            const allowed = row.roles.includes(role);
            return (
              <li key={row.cap} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span className={allowed ? "text-ink" : "text-ink-soft line-through opacity-70"}>{row.cap}</span>
                <span className={`inline-flex items-center gap-1 text-[12px] font-medium ${allowed ? "text-emerald-900" : "text-ink-soft"}`}>
                  {allowed && <ShieldCheck className="size-3.5" />}
                  {allowed ? "مسموح" : "مقيّد"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
        <h2 className="mb-2 font-display text-[22px]">إجراءات الأمان</h2>
        <p className="mb-4 text-[14px] text-ink-soft">
          اطلب رابط إعادة تعيين كلمة المرور عبر Supabase (في حال تفعيل تسجيل الدخول بالبريد وكلمة المرور) أو سجّل الخروج من هذا الجهاز.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handlePasswordReset()}
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-2.5 text-[14px] font-medium text-ink hover:bg-ink/5 disabled:opacity-60"
          >
            <KeyRound className="size-4" />
            {resetting ? "جاري الإرسال…" : "إرسال رابط إعادة تعيين كلمة المرور"}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-full border border-rust/30 bg-rust/8 px-5 py-2.5 text-[14px] font-medium text-rust hover:bg-rust/14"
          >
            <LogOut className="size-4" /> تسجيل الخروج
          </button>
        </div>
      </section>
    </div>
  );
}
