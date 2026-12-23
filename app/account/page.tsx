"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { deleteAccount, signOut, sync, useAccount } from "@/lib/sync";

export default function AccountPage() {
  const { user } = useAccount();
  if (!supabase) return <p>Accounts aren&apos;t set up in this version.</p>;
  return user ? <Account email={user.email ?? ""} /> : <SignIn />;
}

function SignIn() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const login = { email: email.trim(), password };
    const { data, error } = mode === "in" ? await supabase!.auth.signInWithPassword(login) : await supabase!.auth.signUp(login);
    if (error) {
      setMessage(
        error.code === "invalid_credentials" ? "That email and password don't match." :
        error.code === "user_already_exists" ? "You already have an account. Sign in instead." :
        error.code === "weak_password" ? "Pick a stronger password, at least 8 characters." :
        error.code === "email_not_confirmed" ? "Open the link we emailed you first, then sign in." :
        !navigator.onLine ? "You're offline. Try again when you have a connection." :
        `That didn't work: ${error.message}`);
    } else if (!data.session) {
      setMessage("Check your email and open the link to finish.");
    } else {
      await sync();
      router.push("/");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h1 className="text-2xl font-bold">{mode === "in" ? "Sign in" : "Create an account"}</h1>
      <p>See the same shifts on your phone and computer. Shifts already on this device move to your account.</p>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" required minLength={mode === "up" ? 8 : undefined} className="field"
          autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
        {mode === "up" && <p className="mt-1 text-sm text-neutral-600">At least 8 characters. Save it somewhere safe, we can&apos;t send reset emails yet.</p>}
      </div>
      {message && <p role="alert" className="text-sm font-semibold text-red-800">{message}</p>}
      <button type="submit" className="btn w-full" disabled={busy}>{busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}</button>
      <button type="button" className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMessage(""); }}>
        {mode === "in" ? "I don't have an account yet" : "I already have an account"}
      </button>
    </form>
  );
}

function Account({ email }: { email: string }) {
  const { status } = useAccount();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase!.auth.updateUser({ password });
    setMessage(error ? `That didn't work: ${error.message}` : "Password changed.");
    if (!error) setPassword("");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Account</h1>
      <section className="card">
        <p className="break-words font-semibold">{email}</p>
        <p className="text-sm" role="status">
          {status === "error" ? "Couldn't sync. Your changes are saved on this device and we'll try again." : status === "synced" ? "Everything is synced." : "Syncing…"}
        </p>
        <button type="button" className="link" onClick={() => sync()}>Sync now</button>
      </section>
      <form onSubmit={changePassword} className="card">
        <label className="label" htmlFor="new-password">New password</label>
        <input id="new-password" type="password" required minLength={8} autoComplete="new-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" className="btn-plain mt-3 w-full">Change password</button>
        <p role="status" className="mt-2 text-sm font-semibold">{message}</p>
      </form>
      <section className="card">
        <p className="text-sm">Signing out clears your shifts from this device. They stay in your account.</p>
        <button type="button" className="btn-plain mt-3 w-full" onClick={async () => setUnsaved(!(await signOut()))}>Sign out</button>
        {unsaved && (
          <div className="mt-3">
            <p className="text-sm font-semibold text-red-800">Your latest changes aren&apos;t synced. If you sign out now, you lose them.</p>
            <button type="button" className="link text-red-800" onClick={() => signOut(true)}>Sign out anyway</button>
          </div>
        )}
      </section>
      {deleting ? (
        <section className="card">
          <p className="font-semibold">Delete your account and all your shifts for good?</p>
          <div className="mt-3 flex gap-3">
            <button type="button" className="btn flex-1" onClick={async () => { if (!(await deleteAccount())) setMessage("Couldn't delete your account. Try again."); }}>Delete everything</button>
            <button type="button" className="btn-plain" onClick={() => setDeleting(false)}>Keep it</button>
          </div>
        </section>
      ) : <button type="button" className="link text-red-800" onClick={() => setDeleting(true)}>Delete account</button>}
    </div>
  );
}
