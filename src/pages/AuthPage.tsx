import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  confirmPhoneOtp, sendPasswordReset, sendPhoneOtp, signInWithApple, signInWithFirebaseEmail, signInWithGoogle,
  signOutFirebase, watchFirebaseSession,
} from "@/lib/firebase";
import type { ConfirmationResult } from "firebase/auth";
import { firebaseConfigured } from "@/lib/firebaseConfig";
import { accountStore, hasPendingGuestClaim, store, userStore } from "@/data/store";
import { navigate } from "@/router";
import type { CurrentUser } from "@/types";

export function AuthPage() {
  const [intlPhone, setIntlPhone] = useState("+91");
  const [firebaseCode, setFirebaseCode] = useState("");
  const [firebaseEmail, setFirebaseEmail] = useState("");
  const [firebasePassword, setFirebasePassword] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [phoneConfirm, setPhoneConfirm] = useState<ConfirmationResult | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<CurrentUser | null>(userStore.get());
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [toast, setToast] = useState("");
  const recaptcha = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = userStore.subscribe(() => setCurrent(userStore.get()));
    return () => { unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!current?.id) return;
    if (!localStorage.getItem(`runova.privacy.asked.${current.id}`)) setPrivacyOpen(true);
  }, [current?.id]);

  useEffect(() => watchFirebaseSession((user) => {
    if (!user) { setCurrent(null); return; }
    void accountStore.loginFirebaseUser(user).then(() => { setCurrent(userStore.get()); if (hasPendingGuestClaim()) setClaimOpen(true); });
  }), []);

  const afterOnboarding = () => {
    if (hasPendingGuestClaim()) { setClaimOpen(true); return; }
    navigate("/");
  };
  const finishLogin = (accountId: string) => {
    setCurrent(userStore.get());
    if (!localStorage.getItem(`runova.privacy.asked.${accountId}`)) { setPrivacyOpen(true); return; }
    afterOnboarding();
  };

  const FRIENDLY_ERRORS: Record<string, string> = {
    "auth/invalid-credential": "Email or password is incorrect. If you created it in the older RUNOVA Firebase project, use Create account here or reset your password.",
    "auth/user-not-found": "No account found for this email. Use Create account.",
    "auth/wrong-password": "Wrong password. Use Reset password below.",
    "auth/email-already-in-use": "This email already has an account — use Sign in.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "Network error — check your connection and retry.",
    "auth/operation-not-allowed": "Email sign-in is not enabled in the Firebase Console.",
  };

  const showError = (fallback: string, e: unknown) => {
    const raw = e instanceof Error ? e.message : fallback;
    const code = (e as { code?: string } | null)?.code ?? "";
    if (code.includes("unauthorized-domain") || /domain|authoriz/i.test(raw)) {
      setError(`${raw} — add "${window.location.hostname}" to Firebase → Authentication → Settings → Authorized domains.`);
      return;
    }
    setError(FRIENDLY_ERRORS[code] ?? raw);
  };

  const resetPassword = async () => {
    try {
      setError("");
      if (!firebaseEmail.trim()) { setError("Enter your email first."); return; }
      await sendPasswordReset(firebaseEmail);
      setNotice("Password reset email sent. Check your inbox.");
    } catch (e) { showError("Could not send reset email.", e); }
  };

  const googleSignIn = async () => {
    try {
      setError("");
      const user = await signInWithGoogle();
      finishLogin((await accountStore.loginFirebaseUser(user)).id);
    } catch (e) { showError("Google sign-in failed.", e); }
  };

  const appleSignIn = async () => {
    try {
      setError("");
      const user = await signInWithApple();
      finishLogin((await accountStore.loginFirebaseUser(user)).id);
    } catch (e) { showError("Apple sign-in failed.", e); }
  };

  const firebaseEmailSignIn = async (register: boolean) => {
    try {
      setError("");
      const user = await signInWithFirebaseEmail(firebaseEmail, firebasePassword, register);
      finishLogin((await accountStore.loginFirebaseUser(user)).id);
    } catch (e) { showError("Firebase email sign-in failed.", e); }
  };

  const sendFirebaseOtp = async () => {
    if (!recaptcha.current) return;
    setSendingOtp(true);
    try {
      setError(""); setNotice(""); setPhoneConfirm(null);
      const result = await sendPhoneOtp(intlPhone, recaptcha.current);
      setPhoneConfirm(result);
      setNotice("OTP sent by Firebase. Enter the code below.");
    } catch (e) { showError("Could not send OTP.", e); }
    setSendingOtp(false);
  };

  const verifyFirebaseOtp = async () => {
    if (!phoneConfirm) return;
    try {
      setError("");
      const user = await confirmPhoneOtp(phoneConfirm, firebaseCode);
      finishLogin((await accountStore.loginFirebaseUser(user)).id);
    } catch (e) { showError("OTP verification failed.", e); }
  };

  return (
    <div style={{ maxWidth: 560, margin: "0 auto" }}>
      <div className="card card-pad">
        <div className="card-head">
          <h3 className="card-title">Sign in to RUNOVA</h3>
          <span className={`badge ${firebaseConfigured ? "badge-lime" : ""}`}>{firebaseConfigured ? "Firebase ready" : "Not configured"}</span>
        </div>
        <p className="hint" style={{ marginBottom: 16 }}>
          Continue with Google, Apple, your phone number or email. Your cricket data is stored under the account you use.
        </p>
        {!firebaseConfigured && <p className="error-text">Firebase is not configured. Add the VITE_FIREBASE_* values to .env.local and restart.</p>}
        {current ? (
          <div className="stack">
            <p className="hint">Signed in as <b>{current.name}</b> · <b className="num">{current.phone || current.email || "—"}</b> · <b className="num">{current.signUpNo}</b></p>
            <div className="profile-meta">{current.roles.map((r) => <span className="meta-chip" key={r}>{r}</span>)}</div>
            <button className="btn btn-ghost" onClick={() => { void accountStore.logout().then(() => { void signOutFirebase(); setCurrent(null); navigate("/"); }); }}>Sign out</button>
          </div>
        ) : (
          <>
            <div className="stack" style={{ marginBottom: 14 }}>
              <button className="btn btn-dark" style={{ width: "100%" }} onClick={() => void googleSignIn()} disabled={!firebaseConfigured}>
                <span style={{ fontWeight: 800 }}>G</span> Continue with Google
              </button>
              <button className="btn btn-ghost" style={{ width: "100%" }} onClick={() => void appleSignIn()} disabled={!firebaseConfigured}>
                 Continue with Apple
              </button>
            </div>

            <div className="inline-panel" style={{ marginBottom: 14 }}>
              <div className="card-title">Phone number (OTP)</div>
              <div className="field"><label>Mobile with country code</label><input className="input" value={intlPhone} onChange={(e) => setIntlPhone(e.target.value)} placeholder="+919876543210" /></div>
              <div ref={recaptcha} />
              <button className="btn btn-primary btn-sm" disabled={sendingOtp || !firebaseConfigured} onClick={() => void sendFirebaseOtp()}>
                {sendingOtp ? "Sending / verify reCAPTCHA…" : "Send OTP"}
              </button>
              {phoneConfirm && <div className="field" style={{ marginTop: 10 }}><label>Verification code</label><div style={{ display: "flex", gap: 8 }}><input className="input" inputMode="numeric" value={firebaseCode} onChange={(e) => setFirebaseCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" /><button className="btn btn-primary btn-sm" onClick={() => void verifyFirebaseOtp()}>Verify</button></div></div>}
              <p className="hint">Firebase sends the SMS. Complete the reCAPTCHA check when prompted.</p>
            </div>

            <div className="inline-panel">
              <div className="card-title">Email address</div>
              <div className="field"><label>Email</label><input className="input" type="email" value={firebaseEmail} onChange={(e) => setFirebaseEmail(e.target.value)} placeholder="you@example.com" /></div>
              <div className="field"><label>Password</label><input className="input" type="password" value={firebasePassword} onChange={(e) => setFirebasePassword(e.target.value)} /></div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="btn btn-ghost btn-sm" disabled={!firebaseConfigured} onClick={() => void firebaseEmailSignIn(false)}>Sign in</button>
                <button className="btn btn-ghost btn-sm" disabled={!firebaseConfigured} onClick={() => void firebaseEmailSignIn(true)}>Create account</button>
                <button className="btn btn-ghost btn-sm" disabled={!firebaseConfigured} onClick={() => void resetPassword()}>Reset password</button>
              </div>
            </div>
            {notice && <p className="hint" style={{ marginTop: 10 }}>{notice}</p>}
            {error && <p className="error-text" style={{ marginTop: 10 }}>{error}</p>}
          </>
        )}
      </div>

      {privacyOpen && <div className="modal-backdrop">
        <div className="modal-panel">
          <div className="card-head"><h3 className="card-title">Profile privacy</h3><ShieldCheck size={16} /></div>
          <p className="hint">Choose who can see your cricket profile. This is asked once at sign-in.</p>
          <div className="stack">
            {(["public", "followers", "team"] as const).map((value) => <button key={value} className="btn btn-ghost" onClick={() => {
              const id = userStore.get()?.id;
              if (id) {
                const player = store.getSnapshot().players.find((p) => p.signUpNo === userStore.get()?.signUpNo);
                if (player) store.updatePlayer(player.id, { privacy: value });
                localStorage.setItem(`runova.privacy.asked.${id}`, value);
              }
              setPrivacyOpen(false); afterOnboarding();
            }}>{value === "public" ? "Public — anyone with the link" : value === "followers" ? "Followers only" : "Team only"}</button>)}
          </div>
        </div>
      </div>}

      {toast && <div className="more-toast" style={{ bottom: 24 }}>{toast}</div>}
      {claimOpen && <div className="modal-backdrop">
        <div className="modal-panel">
          <div className="card-head"><h3 className="card-title">Unclaimed matches</h3><span className="badge badge-lime">Guest data</span></div>
          <p className="hint">You scored matches as a guest on this device. Claim them now to save them to this account — nothing is lost either way.</p>
          <div className="stack">
            <button className="btn btn-primary" onClick={() => { const ok = store.claimPendingGuest(); setClaimOpen(false); setToast(ok ? "All guest matches claimed and saved to your profile." : "No guest matches to claim — you're all set."); window.setTimeout(() => { setToast(""); navigate("/"); }, 1400); }}>Claim all</button>
            <button className="btn btn-ghost" onClick={() => { try { localStorage.removeItem("runova.guest.pending"); } catch { /* memory */ } setClaimOpen(false); navigate("/"); }}>Maybe later</button>
          </div>
        </div>
      </div>}
    </div>
  );
}
