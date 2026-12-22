"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { type Session } from "@supabase/supabase-js";
import { LockKeyhole, X } from "lucide-react";
import { getBrowserSupabase } from "@/lib/supabase-browser";

export type AccountMode = "signin" | "signup" | "account";

export function useSignalAccount() {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const client = getBrowserSupabase();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export function AccountDialog({ mode, setMode, session }: {
  mode: AccountMode | null;
  setMode: (mode: AccountMode | null) => void;
  session: Session | null;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));

  useEffect(() => {
    if (!mode) return;
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") setMode(null); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, setMode]);

  function changeMode(next: AccountMode | null) {
    setNotice("");
    setPassword("");
    setMode(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = getBrowserSupabase();
    if (!client || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const result = mode === "signup"
        ? await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: process.env.NEXT_PUBLIC_SITE_URL || window.location.origin } })
        : await client.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      setPassword("");
      if (result.data.session) changeMode(null);
      else setNotice("Check your email to confirm your account, then sign in.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally { setBusy(false); }
  }

  async function signOut() {
    const client = getBrowserSupabase();
    if (!client) return;
    setBusy(true);
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      changeMode(null);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not sign out."); }
    finally { setBusy(false); }
  }

  if (!mode || typeof document === "undefined") return null;
  return createPortal(
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) changeMode(null); }}>
      <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <button className="dialog-close" onClick={() => changeMode(null)} aria-label="Close account dialog"><X size={18} /></button>
        <div className="dialog-symbol"><LockKeyhole size={20} /></div>
        <h2 id="account-title">{mode === "account" && session ? "Your account" : mode === "signup" ? "Create account" : "Sign in"}</h2>
        {mode === "account" && session ? <>
          <p>Signed in as {session.user.email}</p>
          <button className="dialog-primary" onClick={() => void signOut()} disabled={busy}>Sign out</button>
        </> : <>
          <p>{mode === "signup" ? "Create a SignalOps account with your email." : "Sign in to use the live incident copilot."}</p>
          {!configured ? <p className="dialog-notice">Connect Supabase first to enable accounts. The sample dashboard remains available. See SETUP_HI.md for setup.</p> : null}
          <form onSubmit={(event) => void submit(event)}>
            <label>Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>Password<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <button className="dialog-primary" type="submit" disabled={!configured || busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}</button>
          </form>
          <button className="dialog-link" onClick={() => changeMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? "Already have an account? Sign in" : "New here? Create account"}</button>
        </>}
        {notice ? <p className="dialog-notice" role="status">{notice}</p> : null}
      </section>
    </div>, document.body,
  );
}
