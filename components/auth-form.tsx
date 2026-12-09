"use client";
import { useState, type FormEvent } from "react";
import { SiteThemeButton } from "./site-theme-button";
import { LoginBuddy } from "./login-buddy";
import { resolveMascotMode, type FocusTarget, type AuthStatus } from "@/lib/login-buddy";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MetaMark } from "./meta-mark";
export default function AuthForm({
  initial,
  available,
  google,
  expired,
}: {
  initial?: string;
  available: boolean;
  google: boolean;
  expired: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState(
    initial === "signup" || initial === "password" ? initial : "signin",
  );
  const [message, setMessage] = useState(
    expired ? "This link expired. Request a fresh link and try again." : "",
  );
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<FocusTarget>(null);
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState<AuthStatus>("idle");
  function resetBuddy() { setFocus(null); setVisible(false); setStatus("idle"); }
  async function send(action: string, form?: FormData) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          email: form?.get("email") || (action === "resend" ? email.trim() : undefined),
          password: form?.get("password") || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setStatus("success");
      if (data.url) {
        location.href = data.url;
        return;
      }
      if (data.signedIn || action === "password") {
        router.push("/workspace");
        return;
      }
      setMessage(
        action === "reset"
          ? "If the address is registered, check your email for the reset link."
          : "If verification is pending, check your inbox and spam folder for the MetaNotes email.",
      );
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(mode, new FormData(event.currentTarget));
  }
  const title = {
    signup: "Create your account",
    signin: "Sign in to MetaNotes",
    reset: "Reset your password",
    password: "Choose a new password",
  }[mode];
  const fields = (
    <>
      {!available && (
        <p className="muted">
          Account setup requires a configured Supabase project. You can
          explore the interactive demo now.
        </p>
      )}
      <form onInput={() => setStatus("idle")} onInvalid={() => setStatus("error")} onSubmit={submit} className="form-stack">
        {mode !== "password" && (
          <label>
            Email address
            <input
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email" onFocus={() => setFocus("email")} onBlur={() => setFocus(null)}
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>
        )}
        {mode !== "reset" && (
          <label>
            Password
            <input
              name="password"
              type={visible ? "text" : "password"} onFocus={() => setFocus("password")} onBlur={() => setFocus(null)}
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              minLength={8}
              required
            />
          </label>
        )}
        {mode !== "reset" && <button className="auth-reveal" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Hide password" : "Show password"}</button>}
        <button className="button primary" disabled={!available || busy}>
          {busy
            ? "Working…"
            : mode === "signin"
              ? "Sign in"
              : mode === "signup"
                ? "Create account"
                : mode === "reset"
                  ? "Send reset link"
                  : "Save password"}
        </button>
      </form>
      {message && <p role="status">{message}</p>}
    </>
  );

  return (
    <div className="auth-page">
      <div className="auth-spread" data-form={mode}>
        <aside className="auth-leaf" aria-hidden="true">
          <div className="auth-cover"><span>Field<br/><i>notes</i></span></div>
          <div className="auth-cover auth-verso"><span>Field<br/><i>notes</i></span></div>
        </aside>
      <section className="panel auth-card">
        <SiteThemeButton />
        <Link className="brand" href="/welcome">
          <span className="brand-mark">
            <MetaMark size={20} />
          </span>
          MetaNotes
        </Link>
        <div className="auth-buddy"><LoginBuddy mode={visible ? "passwordVisible" : resolveMascotMode(busy ? "submitting" : status, focus, false)} /></div>
        <h1>{title}</h1>
        {fields}
        {available && google && mode === "signin" && (
          <button
            className="button"
            onClick={() => void send("google")}
            disabled={busy}
          >
            Continue with Google
          </button>
        )}
        <div className="auth-links">
          {(mode === "signup" || mode === "signin") && (
            <button type="button" disabled={busy || !email.trim()} onClick={() => void send("resend")}>
              Resend verification email
            </button>
          )}
          <button
            onClick={() => {
              resetBuddy();
              setMode(mode === "signin" ? "signup" : "signin");
              setMessage("");
            }}
          >
            {mode === "signin" ? "Create an account" : "Back to sign in"}
          </button>
          {mode === "signin" && (
            <button
              onClick={() => {
                resetBuddy();
              setMode("reset");
                setMessage("");
              }}
            >
              Forgot password?
            </button>
          )}
          <Link href="/demo">Open interactive demo</Link>
        </div>
      </section>
      </div>
    </div>
  );
}
