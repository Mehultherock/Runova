import type { Auth, ConfirmationResult, User as FirebaseUser, Unsubscribe } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { store, userStore } from "@/data/store";
import type { CurrentUser, UserRole } from "@/types";
import { firebaseConfig, firebaseConfigured } from "@/lib/firebaseConfig";

export { firebaseConfigured } from "@/lib/firebaseConfig";

type AuthSdk = typeof import("firebase/auth");
type FirestoreSdk = typeof import("firebase/firestore");
let authSdk: AuthSdk | null = null;
let authInstance: Auth | null = null;
let initPromise: Promise<{ auth: Auth; db: Firestore; sdk: AuthSdk; fdb: FirestoreSdk }> | null = null;

async function initialize() {
  if (!firebaseConfigured) throw new Error("Firebase is not configured. Add VITE_FIREBASE_* values to .env.local.");
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const [appMod, authMod, dbMod] = await Promise.all([
      import("firebase/app"), import("firebase/auth"), import("firebase/firestore"),
    ]);
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig as Record<string, string>);
    return {
      auth: authMod.getAuth(app), db: dbMod.getFirestore(app),
      sdk: authMod as AuthSdk, fdb: dbMod as FirestoreSdk,
    };
  })().then((result) => {
    authInstance = result.auth; authSdk = result.sdk;
    return result;
  });
  return initPromise;
}

function toCurrentUser(user: FirebaseUser): CurrentUser {
  return {
    id: user.uid,
    name: user.displayName ?? user.email?.split("@")[0] ?? "Player",
    phone: user.phoneNumber ?? undefined,
    email: user.email ?? undefined,
    signUpNo: `RNV-G${user.uid.slice(0, 5).toUpperCase()}`,
    roles: ["Player" as UserRole],
  };
}

export async function saveAccount(account: {
  id: string; name: string; phone: string; email?: string; signUpNo: string; roles: string[]; under18?: boolean;
}): Promise<boolean> {
  if (!firebaseConfigured) return false;
  try {
    const { auth, db, fdb } = await initialize();
    if (!auth.currentUser) return false;
    await fdb.setDoc(fdb.doc(db, "users", account.id), {
      name: account.name, phone: account.phone, email: account.email ?? null,
      signUpNo: account.signUpNo, roles: account.roles, under18: !!account.under18,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    return true;
  } catch { return false; }
}

export async function signInWithGoogle(): Promise<CurrentUser> {
  const { auth, sdk } = await initialize();
  const provider = new sdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const credential = await sdk.signInWithPopup(auth, provider);
  const current = toCurrentUser(credential.user);
  localStorage.setItem("runova.user.v1", JSON.stringify(current));
  // Profile mirroring is optional: a Firestore rules/unavailability error must never block sign-in.
  try {
    const { db, fdb } = await initialize();
    await fdb.setDoc(fdb.doc(db, "users", current.id), {
      name: current.name, email: credential.user.email ?? null,
      signUpNo: current.signUpNo, roles: current.roles, updatedAt: new Date().toISOString(),
    }, { merge: true });
  } catch { /* cloud profile mirror is optional */ }
  return current;
}

export async function signInWithFirebaseEmail(email: string, password: string, register = false): Promise<CurrentUser> {
  const { auth, sdk } = await initialize();
  const credential = register
    ? await sdk.createUserWithEmailAndPassword(auth, email, password)
    : await sdk.signInWithEmailAndPassword(auth, email, password);
  return toCurrentUser(credential.user);
}

export async function currentFirebaseIdToken(): Promise<string | null> {
  if (!firebaseConfigured) return null;
  try {
    const { auth } = await initialize();
    return auth.currentUser ? auth.currentUser.getIdToken() : null;
  } catch { return null; }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { auth, sdk } = await initialize();
  await sdk.sendPasswordResetEmail(auth, email.trim());
}

export async function signInWithApple(): Promise<CurrentUser> {
  const { auth, sdk } = await initialize();
  const provider = new sdk.OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  const credential = await sdk.signInWithPopup(auth, provider);
  return toCurrentUser(credential.user);
}

/** Sends a real Firebase phone OTP. A visible reCAPTCHA container is required by Firebase. */
export async function sendPhoneOtp(phoneE164: string, container: HTMLElement): Promise<ConfirmationResult> {
  if (!/^\+[1-9]\d{7,14}$/.test(phoneE164)) throw new Error("Enter a valid number with country code, e.g. +919876543210.");
  const { auth, sdk } = await initialize();
  const verifier = new (sdk as unknown as {
    RecaptchaVerifier: new (auth: Auth, el: HTMLElement, options: { size: "normal" | "invisible" }) => unknown;
  }).RecaptchaVerifier(auth, container, { size: "normal" });
  return sdk.signInWithPhoneNumber(auth, phoneE164, verifier as never) as Promise<ConfirmationResult>;
}

export async function confirmPhoneOtp(result: ConfirmationResult, code: string): Promise<CurrentUser> {
  const credential = await result.confirm(code.trim());
  return toCurrentUser(credential.user);
}

export async function signOutFirebase() {
  if (authSdk && authInstance) await authSdk.signOut(authInstance);
  userStore.signOut();
}

export function watchFirebaseSession(onUser: (user: CurrentUser | null) => void): () => void {
  if (!firebaseConfigured) return () => undefined;
  let unsub: Unsubscribe | null = null;
  void initialize().then(({ auth, sdk }) => {
    unsub = sdk.onAuthStateChanged(auth, (user) => {
      const current = user ? toCurrentUser(user) : null;
      if (current) localStorage.setItem("runova.user.v1", JSON.stringify(current));
      onUser(current);
    });
  }).catch(() => undefined);
  return () => { unsub?.(); };
}

export async function syncToCloud(): Promise<{ ok: boolean; message: string }> {
  const { auth, db, fdb } = await initialize();
  if (!auth.currentUser) return { ok: false, message: "Sign in with Google first." };
  try {
    await fdb.setDoc(fdb.doc(db, "users", auth.currentUser.uid, "runova", "snapshot"), {
      data: JSON.parse(store.exportData()),
      theme: "dark",
      syncedAt: new Date().toISOString(),
    });
    return { ok: true, message: "Snapshot written to Firestore." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Cloud write failed." };
  }
}

export async function syncFromCloud(): Promise<{ ok: boolean; message: string }> {
  const { auth, db, fdb } = await initialize();
  if (!auth.currentUser) return { ok: false, message: "Sign in with Google first." };
  try {
    const snapshot = await fdb.getDoc(fdb.doc(db, "users", auth.currentUser.uid, "runova", "snapshot"));
    if (!snapshot.exists()) return { ok: false, message: "No cloud snapshot found yet." };
    const raw = snapshot.data().data as string | object;
    localStorage.setItem("runova.data.v4", typeof raw === "string" ? raw : JSON.stringify(raw));
    return { ok: true, message: "Snapshot restored. Reload to apply." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Cloud read failed." };
  }
}
