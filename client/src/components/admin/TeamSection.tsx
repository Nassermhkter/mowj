import { friendlyErrorMessage } from "@/lib/firebase/errors";
import {
  deleteStaffUser,
  inviteTeamMember,
  revokeInvite,
  toggleUserActive,
  updateUserRole,
  type Actor,
} from "@/lib/firebase/services";
import type { TeamInvite, UserProfile, UserRole } from "@/lib/firebase/types";
import { stamp } from "@/lib/format";
import { Shield, Trash2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  AdminInput,
  AdminSelect,
  ConfirmDialog,
  ROLE_LABELS,
  RoleBadge,
  SectionHeader,
} from "./ui";

const INVITE_STATUS_AR: Record<string, string> = {
  pending: "قيد الانتظار",
  accepted: "مقبولة",
  revoked: "ملغاة",
};

export function TeamSection({
  users,
  invites,
  currentUid,
  isOwner,
  actor,
}: {
  users: UserProfile[];
  invites: TeamInvite[];
  currentUid: string;
  isOwner: boolean;
  actor: Actor;
}) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<UserRole, "owner">>("manager");
  const [inviting, setInviting] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState(false);

  const onInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      toast.error("أدخل بريداً إلكترونياً صحيحاً.");
      return;
    }
    setInviting(true);
    try {
      await inviteTeamMember(inviteEmail, inviteName, inviteRole, actor);
      toast.success(`تمت دعوة ${inviteEmail.trim()} بدور ${ROLE_LABELS[inviteRole]}. سيحصل على الصلاحية فور أول تسجيل دخول مؤكد.`);
      setInviteEmail("");
      setInviteName("");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر إنشاء الدعوة."));
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (user: UserProfile, role: UserRole) => {
    try {
      await updateUserRole(user, role, actor);
      toast.success(`تم تحديث دور ${user.email} إلى ${ROLE_LABELS[role]}.`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر تغيير الدور."));
    }
  };

  const handleToggleActive = async (user: UserProfile) => {
    try {
      await toggleUserActive(user, !user.isActive, actor);
      toast.success(`${user.email}: ${user.isActive ? "تم تعطيل الحساب" : "تم إعادة التفعيل"}.`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر تحديث الحالة."));
    }
  };

  const handleRevoke = async (inv: TeamInvite) => {
    try {
      await revokeInvite(inv, actor);
      toast.success(`تم إلغاء دعوة ${inv.email}.`);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر إلغاء الدعوة."));
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await deleteStaffUser(removeTarget, actor);
      toast.success(`تمت إزالة ${removeTarget.email} من الفريق.`);
      setRemoveTarget(null);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "تعذر إزالة العضو."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="الفريق والصلاحيات"
        description="تحكم كامل خاص بالمالك ومحمي بقواعد أمان Firestore. التسجيل العام لا يمنح صلاحيات إدارية أبداً."
      />

      {!isOwner && (
        <div className="flex items-start gap-3 rounded-2xl border border-ink/15 bg-paper px-5 py-4 text-[14px] text-ink-soft">
          <Shield className="mt-0.5 size-5 shrink-0 text-ink" />
          <p>
            فقط <span className="font-semibold text-ink">مالك المتجر</span> يمكنه دعوة الأعضاء أو تعديل الأدوار أو تعطيل الحسابات.
          </p>
        </div>
      )}

      {isOwner && (
        <form onSubmit={e => void onInvite(e)} className="rounded-[24px] border border-ink/10 bg-paper p-5 sm:p-6">
          <h2 className="mb-1 font-display text-[22px]">دعوة عضو جديد</h2>
          <p className="mb-4 text-[13px] text-ink-soft">
            خصّص دوراً لبريد إلكتروني موثق. عند تسجيل دخوله في <span dir="ltr" className="inline-block font-medium text-ink">/admin</span> سيتم إنشاء ملفه تلقائياً بنفس الصلاحية.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_180px_150px_auto]">
            <AdminInput
              dir="ltr"
              type="email"
              placeholder="staff@example.com"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              required
            />
            <AdminInput
              placeholder="الاسم الظاهر"
              value={inviteName}
              onChange={e => setInviteName(e.target.value)}
            />
            <AdminSelect value={inviteRole} onChange={e => setInviteRole(e.target.value as Exclude<UserRole, "owner">)}>
              <option value="admin">مدير</option>
              <option value="manager">مشرف كتالوج</option>
              <option value="fulfillment">تجهيز طلبات</option>
              <option value="viewer">مشاهد</option>
            </AdminSelect>
            <button
              type="submit"
              disabled={inviting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink px-5 py-2.5 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              <UserPlus className="size-4" />
              {inviting ? "جاري الحفظ…" : "دعوة"}
            </button>
          </div>
        </form>
      )}

      {/* Active staff table */}
      <div className="overflow-hidden rounded-[24px] border border-ink/10 bg-paper">
        <div className="border-b border-ink/10 px-5 py-3.5 text-[13px] font-semibold text-ink">
          حسابات الفريق ({users.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-right text-[14px]">
            <thead className="border-b border-ink/10 bg-plaster/55 text-[12px] font-semibold text-ink-soft">
              <tr>
                <th className="px-4 py-3">العضو</th>
                <th className="px-4 py-3">الدور</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3">آخر دخول</th>
                {isOwner && <th className="px-4 py-3 text-left">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/8">
              {users.map(u => {
                const self = u.uid === currentUid;
                return (
                  <tr key={u.uid}>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-ink">
                        {u.name} {self && <span className="text-[12px] text-ink-soft">(أنت)</span>}
                      </div>
                      <div dir="ltr" className="inline-block text-[12px] text-ink-soft">{u.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      {isOwner && !self ? (
                        <select
                          aria-label={`دور ${u.email}`}
                          value={u.role}
                          onChange={e => void handleRoleChange(u, e.target.value as UserRole)}
                          className="rounded-full border border-ink/15 bg-paper px-3 py-1 text-[12px] font-medium outline-none focus:border-ink/40"
                        >
                          <option value="owner">مالك</option>
                          <option value="admin">مدير</option>
                          <option value="manager">مشرف كتالوج</option>
                          <option value="fulfillment">تجهيز طلبات</option>
                          <option value="viewer">مشاهد</option>
                        </select>
                      ) : (
                        <RoleBadge role={u.role} />
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${
                          u.isActive
                            ? "border-emerald-900/20 bg-emerald-900/10 text-emerald-900"
                            : "border-rust/25 bg-rust/10 text-rust"
                        }`}
                      >
                        {u.isActive ? "نشط" : "معطّل"}
                      </span>
                    </td>
                    <td className="num px-4 py-3.5 text-[12px] text-ink-soft">{stamp(u.lastLoginAt)}</td>
                    {isOwner && (
                      <td className="px-4 py-3.5 text-left">
                        {!self && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(u)}
                              className="rounded-full border border-ink/15 px-3 py-1 text-[12px] font-medium hover:bg-ink/5"
                            >
                              {u.isActive ? "تعطيل" : "تفعيل"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemoveTarget(u)}
                              title="إزالة العضو"
                              className="grid size-8 place-items-center rounded-full text-ink-soft hover:bg-rust/12 hover:text-rust"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending / past invites */}
      {isOwner && invites.length > 0 && (
        <div className="overflow-hidden rounded-[24px] border border-ink/10 bg-paper">
          <div className="border-b border-ink/10 px-5 py-3.5 text-[13px] font-semibold text-ink">
            الدعوات ({invites.length})
          </div>
          <ul className="divide-y divide-ink/8">
            {invites.map(inv => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-[14px]">
                <div>
                  <div className="font-medium text-ink">
                    {inv.name} <span dir="ltr" className="inline-block text-ink-soft">· {inv.email}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[12px] text-ink-soft">
                    <RoleBadge role={inv.role} />
                    <span>{INVITE_STATUS_AR[inv.status] ?? inv.status}</span>
                  </div>
                </div>
                {inv.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => void handleRevoke(inv)}
                    className="rounded-full border border-rust/30 px-3 py-1 text-[12px] font-medium text-rust hover:bg-rust/10"
                  >
                    إلغاء الدعوة
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`إزالة ${removeTarget?.email}؟`}
        description="سيفقد هذا العضو فوراً صلاحية الوصول إلى لوحة الإدارة وبيانات المتجر."
        confirmLabel="إزالة العضو"
        danger
        busy={busy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
