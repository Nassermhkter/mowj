import { useFirebaseAuth } from "@/lib/firebase/auth";
import { brand } from "@shared/brand.config";
import { ArrowRight, CheckCircle2, KeyRound, LogOut, MailCheck, ShieldAlert, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { Link } from "wouter";
import { AdminInput } from "./ui";

export function AdminLogin() {
  const {
    firebaseUser,
    profile,
    authReady,
    isStaff,
    needsEmailVerification,
    loading,
    error,
    clearError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    reloadAndRefresh,
    sendResetEmail,
    updatePassword,
    logout,
  } = useFirebaseAuth();

  const [mode, setMode] = useState<"login" | "signup" | "reset" | "new-password">("login");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const activeError = localError || error;

  useEffect(() => {
    const recoveryHash = window.location.hash.includes("type=recovery");
    if (recoveryHash) setMode("new-password");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("new-password");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const onSubmitNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setNotice(null);
    clearError();
    if (password.length < 8) { setLocalError("كلمة المرور يجب أن تكون 8 أحرف على الأقل."); return; }
    if (password !== confirmPassword) { setLocalError("كلمتا المرور غير متطابقتين."); return; }
    try {
      await updatePassword(password);
      setPassword("");
      setConfirmPassword("");
      setMode("login");
      setNotice("تم تحديث كلمة المرور بنجاح. سجّل الدخول بكلمة المرور الجديدة.");
      window.history.replaceState({}, document.title, "/admin");
    } catch { /* handled in auth context */ }
  };

  const onSubmitLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setNotice(null);
    clearError();
    if (!email.trim() || !password) {
      setLocalError("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      return;
    }
    try {
      await signInWithEmail(email, password);
    } catch {
      // handled in auth context
    }
  };

  const onSubmitSignup = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setNotice(null);
    clearError();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (password.length < 6) {
      setLocalError("كلمة المرور يجب أن تكون 6 أحرف على الأقل.");
      return;
    }
    try {
      await signUpWithEmail(email, password);
      setNotice("تم إنشاء الحساب! أرسلنا رابط تفعيل إلى بريدك الإلكتروني. فعّله للدخول إلى لوحة الإدارة إذا كان بريدك مصرّحاً به.");
    } catch {
      // handled in auth context
    }
  };

  const onSubmitReset = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setNotice(null);
    clearError();
    if (!email.trim()) {
      setLocalError("أدخل بريدك الإلكتروني أولاً.");
      return;
    }
    try {
      await sendResetEmail(email);
      setNotice(`تم إرسال رابط إعادة تعيين كلمة المرور إلى ${email.trim()}.`);
    } catch {
      // handled in auth context
    }
  };

  if (!authReady) {
    return (
      <div className="grid min-h-dvh place-items-center bg-plaster text-ink">
        <div className="text-center">
          <div className="mx-auto size-10 animate-spin rounded-full border-2 border-ink/20 border-t-ink" />
          <p className="mt-4 text-[15px] text-ink-soft">جاري التحقق من الجلسة…</p>
        </div>
      </div>
    );
  }

  if (firebaseUser && needsEmailVerification) {
    return (
      <div className="grid min-h-dvh place-items-center bg-plaster px-5 py-10 text-ink">
        <div className="w-full max-w-md rounded-[28px] border border-ink/15 bg-paper p-8 shadow-[0_24px_50px_-30px_rgba(30,29,27,0.45)]">
          <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-amber-800/12 text-amber-900">
            <MailCheck className="size-6" />
          </div>
          <h1 className="font-display text-[28px] font-bold leading-tight">تأكيد بريدك الإلكتروني</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            أنت مسجّل الدخول بالبريد <span className="font-semibold text-ink" dir="ltr">{firebaseUser.email}</span>. افتح رابط التفعيل المرسل إلى بريدك الإلكتروني لإثبات الملكية والدخول إلى لوحة الإدارة.
          </p>
          {activeError && (
            <div role="alert" className="mt-4 rounded-2xl border border-rust/25 bg-rust/10 px-4 py-3 text-[13px] text-[color-mix(in_srgb,var(--rust)_82%,black)]">
              {activeError}
            </div>
          )}
          {notice && (
            <div role="status" className="mt-4 rounded-2xl border border-emerald-900/20 bg-emerald-900/8 px-4 py-3 text-[13px] text-emerald-950">
              {notice}
            </div>
          )}
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => void reloadAndRefresh()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              <CheckCircle2 className="size-4" />
              {loading ? "جاري التحقق…" : "تم التأكيد — متابعة"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setNotice(null);
                void resendVerificationEmail().then(() => setNotice(`تم إعادة إرسال رسالة التأكيد إلى ${firebaseUser.email}.`)).catch(() => undefined);
              }}
              className="w-full rounded-full border border-ink/15 px-5 py-2.5 text-[14px] font-medium text-ink hover:bg-ink/5 disabled:opacity-60"
            >
              إعادة إرسال رسالة التأكيد
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2 text-[13px] font-medium text-ink-soft hover:text-ink"
            >
              <LogOut className="size-4" /> تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (firebaseUser && !isStaff) {
    return (
      <div className="grid min-h-dvh place-items-center bg-plaster px-5 py-10 text-ink">
        <div className="w-full max-w-md rounded-[28px] border border-ink/15 bg-paper p-8 shadow-[0_24px_50px_-30px_rgba(30,29,27,0.45)]">
          <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-rust/12 text-rust">
            <ShieldAlert className="size-6" />
          </div>
          <h1 className="font-display text-[28px] font-bold leading-tight">الوصول مقيّد</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            الحساب <span className="font-semibold text-ink" dir="ltr">{firebaseUser.email}</span>
            {profile && !profile.isActive
              ? " تم تعطيله من قبل مالك المتجر."
              : " لا يملك صلاحية الدخول إلى لوحة إدارة لوس ثريد فينتاج."}
          </p>
          <p className="mt-3 text-[14px] text-ink-soft">
            اطلب من المالك دعوة بريدك من قسم <span className="font-medium text-ink">الفريق والصلاحيات</span>، أو سجّل الدخول بحساب مصرّح به.
          </p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-medium text-paper hover:opacity-90"
            >
              <LogOut className="size-4" /> تسجيل الخروج
            </button>
            <Link
              href="/"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-ink/15 px-5 py-3 text-[14px] font-medium text-ink hover:bg-ink/5"
            >
              <ArrowRight className="size-4" /> المتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-plaster px-5 py-10 text-ink">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-[14px] font-medium text-ink-soft hover:text-ink">
            <ArrowRight className="size-4" /> العودة إلى المعرض
          </Link>
          <span className="font-display text-[16px] font-semibold text-ink-soft">{brand.shortName}</span>
        </div>

        <div className="rounded-[28px] border border-ink/15 bg-paper p-7 shadow-[0_24px_50px_-30px_rgba(30,29,27,0.45)] sm:p-9">
          <div className="mb-5">
            <img src={brand.logo.mark} alt="" className="mb-4 h-10 w-10 object-contain" />
            <h1 className="font-display text-[30px] font-bold leading-[1.15]">
              {mode === "login" ? "دخول الإدارة" : mode === "signup" ? "إنشاء حساب" : mode === "reset" ? "استعادة كلمة المرور" : "تعيين كلمة مرور جديدة"}
            </h1>
            <p className="mt-2 text-[14px] text-ink-soft">
              {mode === "login" ? "سجّل الدخول ببريدك المصرّح به لإدارة المتجر." : mode === "signup" ? "سجّل بريد المالك أو أحد أعضاء الفريق المدعوين." : mode === "reset" ? "سنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور عبر بريدك." : "اختر كلمة مرور جديدة وآمنة لحسابك."}
            </p>
          </div>

          {(mode === "login" || mode === "signup") && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-ink/12 bg-plaster/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setLocalError(null);
                  setNotice(null);
                  clearError();
                }}
                className={`rounded-full py-2 text-[13px] font-medium transition-colors ${
                  mode === "login" ? "bg-paper text-ink shadow-xs" : "text-ink-soft hover:text-ink"
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setLocalError(null);
                  setNotice(null);
                  clearError();
                }}
                className={`rounded-full py-2 text-[13px] font-medium transition-colors ${
                  mode === "signup" ? "bg-paper text-ink shadow-xs" : "text-ink-soft hover:text-ink"
                }`}
              >
                إنشاء حساب
              </button>
            </div>
          )}

          {activeError && (
            <div role="alert" className="mb-5 rounded-2xl border border-rust/25 bg-rust/10 px-4 py-3 text-[13px] leading-snug text-[color-mix(in_srgb,var(--rust)_82%,black)]">
              {activeError}
            </div>
          )}

          {notice && (
            <div role="status" className="mb-5 rounded-2xl border border-emerald-900/20 bg-emerald-900/8 px-4 py-3 text-[13px] leading-snug text-emerald-950">
              {notice}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={e => void onSubmitLogin(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink">البريد الإلكتروني</label>
                <AdminInput
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="you@domain.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[13px] font-medium text-ink">كلمة المرور</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("reset");
                      setLocalError(null);
                      setNotice(null);
                      clearError();
                    }}
                    className="text-[12px] font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                  >
                    نسيت كلمة المرور؟
                  </button>
                </div>
                <AdminInput
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[15px] font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <KeyRound className="size-4" />
                {loading ? "جاري الدخول…" : "دخول بالبريد الإلكتروني"}
              </button>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={e => void onSubmitSignup(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink">البريد المصرّح به</label>
                <AdminInput
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="you@domain.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink">كلمة المرور</label>
                <AdminInput
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  placeholder="6 أحرف على الأقل"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[15px] font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <UserPlus className="size-4" />
                {loading ? "جاري الإنشاء…" : "إنشاء حساب"}
              </button>
            </form>
          )}

          {mode === "new-password" && (
            <form onSubmit={e => void onSubmitNewPassword(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink">كلمة المرور الجديدة</label>
                <AdminInput type="password" dir="ltr" autoComplete="new-password" placeholder="8 أحرف على الأقل" value={password} onChange={e => setPassword(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink">تأكيد كلمة المرور</label>
                <AdminInput type="password" dir="ltr" autoComplete="new-password" placeholder="أعد كتابة كلمة المرور" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
              </div>
              <button type="submit" disabled={loading} className="w-full rounded-full bg-ink px-5 py-3 text-[15px] font-medium text-paper disabled:opacity-60">
                {loading ? "جاري حفظ كلمة المرور…" : "حفظ كلمة المرور الجديدة"}
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={e => void onSubmitReset(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-ink">البريد الإلكتروني</label>
                <AdminInput
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="you@domain.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-ink px-5 py-3 text-[15px] font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {loading ? "جاري الإرسال…" : "إرسال رابط إعادة التعيين"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setLocalError(null);
                  setNotice(null);
                  clearError();
                }}
                className="w-full rounded-full border border-ink/15 px-5 py-2.5 text-[14px] font-medium text-ink hover:bg-ink/5"
              >
                العودة لتسجيل الدخول
              </button>
            </form>
          )}

          {(mode === "login" || mode === "signup") && (
            <>
              <div className="my-5 flex items-center gap-3 text-[12px] text-ink-soft">
                <span className="h-px flex-1 bg-ink/12" />
                <span>أو المتابعة عبر Google</span>
                <span className="h-px flex-1 bg-ink/12" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setLocalError(null);
                  setNotice(null);
                  clearError();
                  void signInWithGoogle().catch(() => undefined);
                }}
                className="flex w-full items-center justify-center gap-3 rounded-full border border-ink/20 bg-paper px-5 py-2.5 text-[14px] font-medium text-ink shadow-xs transition-colors hover:bg-plaster/70 disabled:opacity-60"
              >
                <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden>
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" />
                  <path fill="#FBBC05" d="M5.84 14.09A6.97 6.97 0 0 1 5.48 12c0-.72.13-1.43.36-2.09V7.07H2.18A11.97 11.97 0 0 0 1 12c0 1.94.46 3.77 1.18 4.93l3.66-2.84Z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z" />
                </svg>
                المتابعة عبر Google
              </button>
            </>
          )}

          <p className="mt-6 text-center text-[12px] leading-relaxed text-ink-soft">
            الدخول مقتصر على البريد الإلكتروني المؤكد وقواعد الأمان في Supabase.
          </p>
        </div>
      </div>
    </div>
  );
}
