"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const authErrorParam = searchParams.get("error");
  const reasonParam = searchParams.get("reason");

  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [magicSent, setMagicSent] = useState(false);

  const urlError =
    authErrorParam === "unauthorized"
      ? "Your account does not hold an active Newsroom invite."
      : authErrorParam === "auth_callback_failed"
      ? "Invite or magic link expired. Ask a Tier 1 or Tier 3 admin for a fresh link."
      : null;

  const error = submitError ?? urlError;

  const configured = isSupabaseConfigured();

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setSubmitError(data.error ?? "Authentication failed.");
        setLoading(false);
        return;
      }

      window.location.assign("/admin");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Authentication failed.");
      setLoading(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setMagicSent(false);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          // Strictly invite-only: never auto-create uninvited users
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        },
      });

      if (otpErr) {
        setSubmitError(otpErr.message);
      } else {
        setMagicSent(true);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to send link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="news-card p-6 sm:p-8">
        <div
          className="mb-6 border-b pb-4"
          style={{ borderColor: "var(--border-hairline)" }}
        >
          <div
            className="font-mono-meta mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--accent-crimson)" }}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Editorial Desk · Invite-Only</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Newsroom Sign In
          </h1>
          <p
            className="mt-1 text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            Access is restricted to invited Amrita Chennai editors, core heads,
            and club leads.
          </p>
        </div>

        {!configured && (
          <div
            className="mb-5 border p-3.5 text-xs space-y-1.5"
            style={{
              backgroundColor: "var(--status-tonight-bg)",
              borderColor: "var(--status-tonight-border)",
              color: "var(--status-tonight-text)",
            }}
          >
            <p className="font-mono-meta font-semibold uppercase tracking-wider">
              Supabase Not Configured
            </p>
            <p>
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> to <code>.env.local</code>{" "}
              to activate invite-only newsroom authentication.
            </p>
          </div>
        )}

        {/* Mode Toggle */}
        <div
          className="mb-5 grid grid-cols-2 border p-1"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-hairline)",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMode("password");
              setSubmitError(null);
            }}
            className="font-mono-meta py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer"
            style={{
              backgroundColor:
                mode === "password" ? "var(--bg-card)" : "transparent",
              color:
                mode === "password" ? "var(--text-ink)" : "var(--text-muted)",
              border:
                mode === "password"
                  ? "1px solid var(--border-hairline)"
                  : "1px solid transparent",
            }}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("magic");
              setSubmitError(null);
            }}
            className="font-mono-meta py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer"
            style={{
              backgroundColor:
                mode === "magic" ? "var(--bg-card)" : "transparent",
              color:
                mode === "magic" ? "var(--text-ink)" : "var(--text-muted)",
              border:
                mode === "magic"
                  ? "1px solid var(--border-hairline)"
                  : "1px solid transparent",
            }}
          >
            Magic Link
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p>{error}</p>
              {authErrorParam === "unauthorized" && reasonParam && !submitError && (
                <p className="font-mono-meta text-[11px] break-all opacity-90">
                  Reason: <code>{reasonParam}</code>
                </p>
              )}
            </div>
          </div>
        )}

        {magicSent && (
          <div className="mb-4 flex items-start gap-2 border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              One-time sign-in link sent to <strong>{email}</strong>. Check your
              campus inbox.
            </span>
          </div>
        )}

        {mode === "password" ? (
          <form onSubmit={handlePasswordSignIn} className="space-y-4">
            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Invited Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lead@ch.amrita.edu"
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading || !configured}
              className="font-mono-meta flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: "var(--accent-crimson)" }}
            >
              <span>{loading ? "Signing In..." : "Enter Newsroom Desk"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleMagicLink} className="space-y-4">
            <div>
              <label className="font-mono-meta mb-1 block text-[11px] uppercase tracking-wider">
                Invited Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lead@ch.amrita.edu"
                className="w-full border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-hairline)",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading || !configured}
              className="font-mono-meta flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: "var(--accent-crimson)" }}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{loading ? "Sending Link..." : "Send Magic Sign-In Link"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center font-mono-meta text-xs uppercase tracking-wider">
          Loading Newsroom Auth...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}

