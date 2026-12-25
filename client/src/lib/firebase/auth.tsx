import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../supabase/client";
import type { UserProfile, UserRole } from "./types";

type AuthUser = {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
};
interface AuthContextValue {
  firebaseUser: AuthUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  isStaff: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  needsEmailVerification: boolean;
  canManageCatalog: boolean;
  canManageOrders: boolean;
  canManageSettings: boolean;
  canManageTeam: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAndRefresh: () => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);
const BOOTSTRAP_OWNER_EMAILS = ["nassermok7tar@gmail.com", "nasser2mokhter@gmail.com"];

function mapUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    uid: user.id,
    email: user.email ?? null,
    displayName: (user.user_metadata?.full_name as string | undefined) ?? (user.user_metadata?.name as string | undefined) ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
  };
}
function friendly(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async (authUser: User | null) => {
    setUser(mapUser(authUser));
    if (!authUser) { setProfile(null); setAuthReady(true); return; }
    try {
      const { data, error: profileError } = await supabase
        .from("staff_profiles")
        .select("user_id,display_name,role,is_active,created_at,updated_at")
        .eq("user_id", authUser.id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (data) {
        setProfile({
          uid: data.user_id,
          name: data.display_name || authUser.email?.split("@")[0] || "Staff",
          email: authUser.email || "",
          role: data.role as UserRole,
          isActive: data.is_active,
          createdAt: data.created_at,
          lastLoginAt: data.updated_at,
        });
      } else {
        setProfile(null);
      }
    } catch (e) {
      console.error("[Supabase Auth] profile lookup failed", e);
      setProfile(null);
      setError(friendly(e, "تعذّر تحميل صلاحيات الحساب."));
    } finally { setAuthReady(true); }
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error: e }) => {
      if (!alive) return;
      if (e) setError(e.message);
      void loadProfile(data.session?.user ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) void loadProfile(session?.user ?? null);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [loadProfile]);

  const withLoading = useCallback(async (fn: () => Promise<unknown>, fallback: string) => {
    setError(null); setLoading(true);
    try { await fn(); }
    catch (e) { const message = friendly(e, fallback); setError(message); throw new Error(message); }
    finally { setLoading(false); }
  }, []);

  const signInWithGoogle = useCallback(() => withLoading(async () => {
    const { error: e } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/admin", queryParams: { prompt: "select_account" } },
    });
    if (e) throw e;
  }, "تعذّر تسجيل الدخول عبر Google."), [withLoading]);

  const signInWithEmail = useCallback((email: string, password: string) => withLoading(async () => {
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (e) throw e;
  }, "تعذّر تسجيل الدخول."), [withLoading]);

  const signUpWithEmail = useCallback((email: string, password: string) => withLoading(async () => {
    const { error: e } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + "/admin" } });
    if (e) throw e;
  }, "تعذّر إنشاء الحساب."), [withLoading]);

  const resendVerificationEmail = useCallback(() => withLoading(async () => {
    if (!user?.email) return;
    const { error: e } = await supabase.auth.resend({ type: "signup", email: user.email, options: { emailRedirectTo: window.location.origin + "/admin" } });
    if (e) throw e;
  }, "تعذّر إعادة إرسال رسالة التأكيد."), [user, withLoading]);

  const reloadAndRefresh = useCallback(async () => {
    const { data, error: e } = await supabase.auth.getUser();
    if (e) { setError(e.message); return; }
    await loadProfile(data.user);
  }, [loadProfile]);

  const sendResetEmail = useCallback((email: string) => withLoading(async () => {
    const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/admin" });
    if (e) throw e;
  }, "تعذّر إرسال رابط استعادة كلمة المرور."), [withLoading]);

  const updatePassword = useCallback((password: string) => withLoading(async () => {
    const { error: e } = await supabase.auth.updateUser({ password });
    if (e) throw e;
  }, "تعذّر تحديث كلمة المرور."), [withLoading]);

  const logout = useCallback(async () => {
    const { error: e } = await supabase.auth.signOut();
    if (e) throw e;
    setProfile(null); setUser(null);
  }, []);
  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    await loadProfile(data.user);
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(() => {
    const email = user?.email?.toLowerCase() ?? "";
    const bootstrap = Boolean(user?.emailVerified && BOOTSTRAP_OWNER_EMAILS.includes(email));
    const role = profile?.isActive ? profile.role : (bootstrap ? "owner" : null);
    return {
      firebaseUser: user, profile, authReady, loading, error, clearError: () => setError(null),
      isStaff: Boolean(role), isOwner: role === "owner", isAdmin: role === "owner" || role === "admin",
      needsEmailVerification: Boolean(user && !user.emailVerified && BOOTSTRAP_OWNER_EMAILS.includes(email)),
      canManageCatalog: ["owner","admin","manager"].includes(role ?? ""),
      canManageOrders: ["owner","admin","manager","fulfillment"].includes(role ?? ""),
      canManageSettings: ["owner","admin"].includes(role ?? ""), canManageTeam: role === "owner",
      signInWithGoogle, signInWithEmail, signUpWithEmail, resendVerificationEmail, reloadAndRefresh,
      sendResetEmail, updatePassword, logout, refreshProfile,
    };
  }, [user, profile, authReady, loading, error, signInWithGoogle, signInWithEmail, signUpWithEmail, resendVerificationEmail, reloadAndRefresh, sendResetEmail, updatePassword, logout, refreshProfile]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useFirebaseAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useFirebaseAuth must be used inside FirebaseAuthProvider");
  return value;
}
