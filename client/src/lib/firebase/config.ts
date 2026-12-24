import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import appletConfig from "../../../../firebase-applet-config.json";

export const BOOTSTRAP_OWNER_EMAILS = [
  "nassermok7tar@gmail.com",
  "nasser2mokhter@gmail.com",
] as const;

const resolvedAppletConfig =
  (appletConfig as unknown as { default?: typeof appletConfig }).default ?? appletConfig;

const env = import.meta.env;

function cleanEnv(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const isValidApiKey = (v: string) => /^AIza[0-9A-Za-z_-]{25,}$/.test(v);
const isValidDomain = (v: string) => v.includes(".") && !/[\/\s]/.test(v);
const isValidProjectId = (v: string) => /^[a-z][a-z0-9-]{4,}$/.test(v);
const isValidAppId = (v: string) => /^\d+:\d+:(web|ios|android):[a-z0-9]+$/i.test(v);
const isValidSenderId = (v: string) => /^\d{6,}$/.test(v);
const isValidDatabaseId = (v: string) => v === "(default)" || /^[a-z][a-z0-9-]{3,}$/.test(v);

const envApiKey = cleanEnv(env.VITE_FIREBASE_API_KEY);
const envAuthDomain = cleanEnv(env.VITE_FIREBASE_AUTH_DOMAIN);
const envProjectId = cleanEnv(env.VITE_FIREBASE_PROJECT_ID);
const envStorageBucket = cleanEnv(env.VITE_FIREBASE_STORAGE_BUCKET);
const envSenderId = cleanEnv(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
const envAppId = cleanEnv(env.VITE_FIREBASE_APP_ID);
const envDatabaseId = cleanEnv(env.VITE_FIREBASE_DATABASE_ID);

// Only apply VITE_FIREBASE_* overrides when the entire core config is valid,
// preventing stray placeholder values (e.g. a bare numeric project number) from
// breaking Firebase Auth popups or Firestore routing.
const useEnvConfig =
  isValidApiKey(envApiKey) &&
  isValidDomain(envAuthDomain) &&
  isValidProjectId(envProjectId) &&
  isValidAppId(envAppId);

if (!useEnvConfig && (envApiKey || envAuthDomain || envProjectId || envAppId)) {
  console.warn("[Firebase] Ignoring invalid VITE_FIREBASE_* overrides; using firebase-applet-config.json.");
}

export const firebaseConfig = useEnvConfig
  ? {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: isValidDomain(envStorageBucket)
        ? envStorageBucket
        : resolvedAppletConfig.storageBucket,
      messagingSenderId: isValidSenderId(envSenderId)
        ? envSenderId
        : resolvedAppletConfig.messagingSenderId,
      appId: envAppId,
    }
  : {
      apiKey: resolvedAppletConfig.apiKey,
      authDomain: resolvedAppletConfig.authDomain,
      projectId: resolvedAppletConfig.projectId,
      storageBucket: resolvedAppletConfig.storageBucket,
      messagingSenderId: resolvedAppletConfig.messagingSenderId,
      appId: resolvedAppletConfig.appId,
    };

export const firestoreDatabaseId =
  useEnvConfig && isValidDatabaseId(envDatabaseId)
    ? envDatabaseId
    : resolvedAppletConfig.firestoreDatabaseId || "(default)";

export const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db: Firestore = (() => {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 15 },
        ignoreUndefinedProperties: true,
      },
      firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firestoreDatabaseId);
  }
})();

export const auth: Auth = getAuth(app);

export const storage: FirebaseStorage | null = (() => {
  try {
    return firebaseConfig.storageBucket ? getStorage(app) : null;
  } catch {
    return null;
  }
})();

export function isBootstrapOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return (BOOTSTRAP_OWNER_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export function emailToInviteKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
}

let tested = false;
let testing = false;

async function probeServerOnce(): Promise<boolean> {
  await getDocFromServer(doc(db, "test", "connection"));
  return true;
}

export async function testConnection(): Promise<boolean> {
  if (tested) return true;
  if (testing) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => void testConnection(), { once: true });
    }
    return false;
  }

  testing = true;
  try {
    await probeServerOnce();
    tested = true;
    return true;
  } catch (firstError) {
    const firstMsg = firstError instanceof Error ? firstError.message.toLowerCase() : String(firstError).toLowerCase();
    // Retry once after a short delay to allow iframe/WebChannel -> long-polling auto-detection to settle
    if (firstMsg.includes("offline") || firstMsg.includes("unavailable") || firstMsg.includes("network")) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      try {
        await probeServerOnce();
        tested = true;
        return true;
      } catch (retryError) {
        const retryMsg = retryError instanceof Error ? retryError.message : String(retryError);
        console.warn("[Firebase] Firestore temporarily unreachable:", retryMsg);
        return false;
      }
    }
    // Any non-offline error (e.g., permission-denied or not-found) still confirms reachability
    return true;
  } finally {
    testing = false;
  }
}

void testConnection();
