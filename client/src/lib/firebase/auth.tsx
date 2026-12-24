import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithRedirect,
  signOut,
  setPersistence,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, runTransaction, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { auth, db, emailToInviteKey, isBootstrapOwnerEmail } from "./config";
import { friendlyErrorMessage } from "./errors";
import type { TeamInvite, UserProfile, UserRole } from "./types";

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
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
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function resolveProfile(fbUser: FirebaseUser): Promise<UserProfile | null> {
  const email = fbUser.email?.trim().toLowerCase() ?? "";
  const verified = fbUser.emailVerified;
  const userRef = doc(db, "users", fbUser.uid);

  const existingSnap = await getDoc(userRef);
  if (existingSnap.exists()) {
    const data = existingSnap.data() as UserProfile;
    updateDoc(userRef, { lastLoginAt: serverTimestamp() }).catch(() => undefined);
    return data;
  }

  // Bootstrapped owner accounts (verified email only — enforced in firestore.rules)
  if (verified && isBootstrapOwnerEmail(email)) {
    const displayName = fbUser.displayName?.trim() || email.split("@")[0] || "Owner";
    await setDoc(userRef, {
      uid: fbUser.uid,
      name: displayName.slice(0, 120),
      email,
      role: "owner" as UserRole,
      isActive: true,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    const created = await getDoc(userRef);
    return created.exists() ? (created.data() as UserProfile) : null;
  }

  // Check if the owner pre-issued a pending invite for this verified email
  if (verified && email) {
    const inviteKey = emailToInviteKey(email);
    const inviteRef = doc(db, "team_invites", inviteKey);
    try {
      const claimed = await runTransaction(db, async tx => {
        const inviteSnap = await tx.get(inviteRef);
        if (!inviteSnap.exists()) return null;
        const invite = inviteSnap.data() as TeamInvite;
        if (invite.status !== "pending" || invite.email.toLowerCase() !== email) return null;

        tx.set(userRef, {
          uid: fbUser.uid,
          name: (fbUser.displayName?.trim() || invite.name || email.split("@")[0]).slice(0, 120),
          email,
          role: invite.role,
          isActive: true,
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
        tx.update(inviteRef, {
          status: "accepted",
          updatedAt: serverTimestamp(),
        });
        return true;
      });
      if (claimed) {
        const created = await getDoc(userRef);
        return created.exists() ? (created.data() as UserProfile) : null;
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadForUser = useCallback(async (user: FirebaseUser | null) => {
    setFirebaseUser(user);
    if (!user) {
      setProfile(null);
      setAuthReady(true);
      return;
    }
    try {
      const p = await resolveProfile(user);
      setProfile(p);
    } catch (err) {
      console.warn("[Auth] Failed to resolve staff profile:", err);
      setProfile(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    // Complete Google redirect restoration before exposing the login screen.
    // Explicit local persistence keeps the session available after returning
    // from Google's account chooser, including mobile browsers.
    void (async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        const redirectResult = await getRedirectResult(auth);
        if (!active) return;
        if (redirectResult?.user) {
          await loadForUser(redirectResult.user);
        }
      } catch (err) {
        if (active) {
          const message = friendlyErrorMessage(err, "تعذّر إكمال تسجيل الدخول عبر Google. حاول مرة أخرى.");
          console.error("[Auth] Google redirect completion failed:", err);
          setError(message);
        }
      }

      if (!active) return;
      unsubscribe = onAuthStateChanged(
        auth,
        user => {
          if (active) void loadForUser(user);
        },
        err => {
          if (!active) return;
          console.error("[Auth] Auth state listener failed:", err);
          setError(friendlyErrorMessage(err, "تعذّر استعادة جلسة تسجيل الدخول."));
          setFirebaseUser(null);
          setProfile(null);
          setAuthReady(true);
        },
      );
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [loadForUser]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      // Redirect avoids popup blockers. The result is consumed during provider
      // initialization before the login screen is allowed to render.
      await signInWithRedirect(auth, provider);
    } catch (err) {
      const msg = friendlyErrorMessage(err, "Google sign-in failed.");
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = friendlyErrorMessage(err, "Sign-in failed.");
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(cred.user).catch(() => undefined);
    } catch (err) {
      const msg = friendlyErrorMessage(err, "Could not create account.");
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    setError(null);
    setLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const msg = friendlyErrorMessage(err, "Could not send verification email.");
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadAndRefresh = useCallback(async () => {
    if (!auth.currentUser) return;
    setError(null);
    setLoading(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      await loadForUser(auth.currentUser);
    } catch (err) {
      const msg = friendlyErrorMessage(err, "Could not refresh account status.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [loadForUser]);

  const sendResetEmail = useCallback(async (email: string) => {
    setError(null);
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const msg = friendlyErrorMessage(err, "Could not send password reset email.");
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    await signOut(auth);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadForUser(auth.currentUser);
  }, [loadForUser]);

  const value = useMemo<AuthContextValue>(() => {
    const activeRole = profile?.isActive ? profile.role : null;
    const isBootstrap = Boolean(firebaseUser?.emailVerified && isBootstrapOwnerEmail(firebaseUser.email));
    const needsEmailVerification = Boolean(
      firebaseUser && !firebaseUser.emailVerified && isBootstrapOwnerEmail(firebaseUser.email),
    );
    const role: UserRole | null = isBootstrap ? "owner" : activeRole;
    const isStaff = Boolean(role);
    const isOwner = role === "owner";
    const isAdmin = role === "owner" || role === "admin";
    const canManageCatalog = role === "owner" || role === "admin" || role === "manager";
    const canManageOrders = role === "owner" || role === "admin" || role === "manager" || role === "fulfillment";
    const canManageSettings = role === "owner" || role === "admin";
    const canManageTeam = role === "owner";

    return {
      firebaseUser,
      profile,
      authReady,
      loading,
      error,
      clearError: () => setError(null),
      isStaff,
      isOwner,
      isAdmin,
      needsEmailVerification,
      canManageCatalog,
      canManageOrders,
      canManageSettings,
      canManageTeam,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resendVerificationEmail,
      reloadAndRefresh,
      sendResetEmail,
      logout,
      refreshProfile,
    };
  }, [
    firebaseUser,
    profile,
    authReady,
    loading,
    error,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    reloadAndRefresh,
    sendResetEmail,
    logout,
    refreshProfile,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useFirebaseAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useFirebaseAuth must be used inside FirebaseAuthProvider");
  return ctx;
}
