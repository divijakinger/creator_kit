"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Cloud, Lock, Mail, Sparkles } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function LoginPage() {
  const router = useRouter();
  const { isCloudMode, signInDemo, signInWithEmail, signUpWithEmail, signInWithGoogle } = useApp();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await signUpWithEmail(email, password, fullName);
        if (res.error) setError(res.error);
        else if (res.needsConfirm) setInfo("Check your email to confirm your account, then sign in.");
        else router.replace("/");
      } else {
        const res = await signInWithEmail(email, password);
        if (res.error) setError(res.error);
        else router.replace("/");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-violet-600 text-2xl font-extrabold text-white shadow-float">
            ₹
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Brand Collab Tracker
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Track deals, auto-generate INR invoices, and never chase a late payment blind.
          </p>
        </div>

        <div className="card p-6 space-y-5">
          {!isCloudMode ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Local Workspace Mode
                </p>
                <p className="mt-1 leading-relaxed opacity-90">
                  Supabase env vars aren&apos;t set yet, so your workspace starts empty and saves locally on this device. Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> &amp; <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your host settings to enable Google/Email login and cloud sync across devices.
                </p>
              </div>
              <button
                onClick={() => {
                  signInDemo();
                  router.replace("/");
                }}
                className="btn-primary w-full text-base"
              >
                Open Creator Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <div className="space-y-2 pt-2 text-xs text-ink-secondary">
                {[
                  "Clean empty workspace ready for your first brand collab",
                  "Real A4 PDF invoice generator with WhatsApp & Share Sheet",
                  "Excel-ready CSV exports & Download All Invoices as ZIP",
                ].map((line) => (
                  <p key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    {line}
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Cloud className="h-4 w-4 shrink-0" />
                Supabase Cloud connected · Private single-user workspace
              </div>

              <button
                type="button"
                onClick={async () => {
                  const res = await signInWithGoogle();
                  if (res.error) setError(res.error);
                }}
                className="btn-secondary w-full"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="relative text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-line" />
                </div>
                <span className="relative bg-surface-raised px-3 text-xs text-ink-muted">
                  or with email
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === "signup" && (
                  <div>
                    <label className="label-base">Your Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      placeholder="Your name"
                      className="input-base"
                    />
                  </div>
                )}
                <div>
                  <label className="label-base">Email</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="you@domain.com"
                      className="input-base pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-base">Password</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="••••••••"
                      className="input-base pl-10"
                    />
                  </div>
                </div>

                {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}
                {info && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">{info}</p>}

                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
                </button>
              </form>

              <p className="text-center text-xs text-ink-secondary">
                {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
                <button
                  onClick={() => {
                    setMode(mode === "signin" ? "signup" : "signin");
                    setError("");
                  }}
                  className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  {mode === "signin" ? "Create account" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
