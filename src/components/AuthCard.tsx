"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { normalizeKenyanPhone } from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/config";

interface AuthCardProps {
  portalLabel?: string;
  signInTitle?: string;
  signUpTitle?: string;
  subtitle?: string;
  signInButtonLabel?: string;
  signUpButtonLabel?: string;
  nextPath?: string;
  emailPlaceholder?: string;
}

export function AuthCard({
  portalLabel = "PayOnDrop Account",
  signInTitle = "Sign in to PayOnDrop",
  signUpTitle = "Create PayOnDrop account",
  subtitle = "For individuals, businesses & organizations — create payment links or track purchases with any personal or company email.",
  signInButtonLabel = "Sign In to Dashboard",
  signUpButtonLabel = "Create Account",
  nextPath = "/dashboard",
  emailPlaceholder = "you@company.com or name@gmail.com",
}: AuthCardProps) {
  const router = useRouter();
  const { isConfigured } = getSupabaseEnv();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "facebook" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleOAuth(provider: "google" | "facebook") {
    setError(null);
    setMessage(null);

    if (!isConfigured) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    setOauthLoading(provider);
    try {
      const supabase = createClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setOauthLoading(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to continue with ${provider}.`
      );
      setOauthLoading(null);
    }
  }

  async function handleMagicLink() {
    setError(null);
    setMessage(null);

    if (!isConfigured) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address first to receive a magic link.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (otpError) {
        setError(otpError.message);
        return;
      }
      setMessage("Magic link sent! Check your email and tap the link to sign in.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send magic link."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!isConfigured) {
      setError(
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match. Please confirm your password.");
      return;
    }

    let normalizedPhone: string | null = null;
    if (mode === "signup") {
      if (firstName.trim().length < 2 || lastName.trim().length < 2) {
        setError("Please enter both your first name and last name.");
        return;
      }
      normalizedPhone = normalizeKenyanPhone(phone);
      if (!normalizedPhone) {
        setError(
          "Enter a valid phone number (e.g. 0712345678 or 254712345678)."
        );
        return;
      }
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push(nextPath);
        router.refresh();
      } else {
        const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
            data: {
              full_name: fullName,
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              ...(businessName.trim()
                ? { business_name: businessName.trim() }
                : {}),
              phone: normalizedPhone,
            },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.session) {
          router.push(nextPath);
          router.refresh();
        } else {
          setMessage(
            "Account created! Check your email to confirm your address, then sign in."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to authenticate right now."
      );
    } finally {
      setLoading(false);
    }
  }

  const isBusy = loading || oauthLoading !== null;

  return (
    <div className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00C853]">
        <Lock className="h-3.5 w-3.5" />
        {portalLabel}
      </div>
      <h1 className="mt-1 text-xl font-bold text-white">
        {mode === "signin" ? signInTitle : signUpTitle}
      </h1>
      <p className="mt-1 text-sm text-slate-400">{subtitle}</p>

      {!isConfigured && (
        <div className="mt-4 rounded-xl border border-[#FFB300]/40 bg-[#FFB300]/10 p-3 text-xs text-[#FFB300]">
          <strong>Setup needed:</strong> Copy{" "}
          <code className="font-mono">.env.example</code> to{" "}
          <code className="font-mono">.env.local</code> and add your Supabase
          URL and Anon Key.
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 rounded-xl border border-neutral-800 bg-black p-1">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
            setMessage(null);
          }}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            mode === "signin"
              ? "bg-[#00C853] text-black font-bold"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
            setMessage(null);
          }}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            mode === "signup"
              ? "bg-[#00C853] text-black font-bold"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Sign Up
        </button>
      </div>

      {/* Social OAuth Buttons */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleOAuth("google")}
          className="flex items-center justify-center gap-2 rounded-xl border border-neutral-800 bg-black px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-neutral-700 hover:text-white disabled:opacity-60"
        >
          {oauthLoading === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.04 21.17 7.2 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.03 14.03A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.38-2.03V6.83H1.03A12 12 0 0 0 0 12c0 1.94.46 3.77 1.03 5.17l4-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.77c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.2 0 3.04 2.83 1.03 6.83l4 3.14C6.01 6.96 8.76 4.77 12 4.77Z"
              />
            </svg>
          )}
          Google
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleOAuth("facebook")}
          className="flex items-center justify-center gap-2 rounded-xl border border-neutral-800 bg-black px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-neutral-700 hover:text-white disabled:opacity-60"
        >
          {oauthLoading === "facebook" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#1877F2"
                d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"
              />
            </svg>
          )}
          Facebook
        </button>
      </div>

      <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-slate-500">
        <span className="h-px flex-1 bg-neutral-800" />
        or with email
        <span className="h-px flex-1 bg-neutral-800" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="auth-first-name"
                  className="block text-sm font-medium text-slate-300"
                >
                  First Name
                </label>
                <input
                  id="auth-first-name"
                  type="text"
                  required
                  autoComplete="given-name"
                  placeholder="Jane"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="auth-last-name"
                  className="block text-sm font-medium text-slate-300"
                >
                  Last Name
                </label>
                <input
                  id="auth-last-name"
                  type="text"
                  required
                  autoComplete="family-name"
                  placeholder="Kamau"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="auth-business-name"
                className="block text-sm font-medium text-slate-300"
              >
                Business / Organization Name{" "}
                <span className="text-xs font-normal text-slate-400">
                  (optional)
                </span>
              </label>
              <input
                id="auth-business-name"
                type="text"
                autoComplete="organization"
                placeholder="e.g. Acme Supplies Ltd or Personal"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="block text-sm font-medium text-slate-300"
          >
            Email address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            placeholder={emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
          />
        </div>

        {mode === "signup" && (
          <div>
            <label
              htmlFor="auth-phone"
              className="block text-sm font-medium text-slate-300"
            >
              Phone Number
            </label>
            <input
              id="auth-phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="auth-password"
            className="block text-sm font-medium text-slate-300"
          >
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={6}
            autoComplete={
              mode === "signin" ? "current-password" : "new-password"
            }
            placeholder="Minimum 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
          />
        </div>

        {mode === "signup" && (
          <div>
            <label
              htmlFor="auth-confirm-password"
              className="block text-sm font-medium text-slate-300"
            >
              Confirm password
            </label>
            <input
              id="auth-confirm-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-neutral-800 bg-black px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#00C853] focus:ring-2 focus:ring-[#00C853]/20"
            />
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#FF3B30]/40 bg-[#FF3B30]/10 px-3.5 py-2.5 text-sm text-[#FF3B30]">
            {error}
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 px-3.5 py-2.5 text-sm text-[#00C853]">
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-4 py-3 text-sm font-extrabold text-black shadow-sm transition hover:bg-[#10B981] disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "signin" ? signInButtonLabel : signUpButtonLabel}
        </button>

        {mode === "signin" && (
          <button
            type="button"
            disabled={isBusy}
            onClick={handleMagicLink}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-800 bg-black px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-neutral-700 hover:text-white disabled:opacity-60"
          >
            Email me a magic link instead
          </button>
        )}
      </form>
    </div>
  );
}
