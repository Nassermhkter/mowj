import { auth } from "./config";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function friendlyErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!err) return fallback;
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.startsWith("unavailable:")) return raw;
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error) {
      if (parsed.error.toLowerCase().includes("missing or insufficient permissions")) {
        return "You do not have permission to perform this action.";
      }
      if (parsed.error.toLowerCase().includes("quota exceeded")) {
        return "Daily database quota exceeded. It resets at midnight Pacific time.";
      }
      return parsed.error;
    }
  } catch {
    // not a JSON-wrapped error
  }
  const lower = raw.toLowerCase();
  if (lower.includes("missing or insufficient permissions") || lower.includes("permission-denied")) {
    return "You do not have permission to perform this action.";
  }
  if (lower.includes("auth/invalid-credential") || lower.includes("auth/wrong-password") || lower.includes("auth/user-not-found")) {
    return "Invalid email or password.";
  }
  if (lower.includes("auth/operation-not-allowed")) {
    return "Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In or enable Email/Password under Authentication → Sign-in method.";
  }
  if (lower.includes("auth/popup-closed-by-user")) {
    return "Sign-in window was closed before completing.";
  }
  if (lower.includes("auth/popup-blocked")) {
    return "Pop-up was blocked by your browser. Please allow pop-ups and try again.";
  }
  if (lower.includes("auth/unauthorized-domain")) {
    return "This domain is not authorized for Google Sign-In in Firebase Console (Authentication → Settings → Authorized domains).";
  }
  if (lower.includes("quota exceeded")) {
    return "Daily database quota exceeded. It resets at midnight Pacific time.";
  }
  return raw || fallback;
}
