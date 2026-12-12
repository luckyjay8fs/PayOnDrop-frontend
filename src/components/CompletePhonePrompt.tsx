"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Phone, ShieldCheck } from "lucide-react";
import { normalizeKenyanPhone } from "@/lib/escrow";
import { createClient } from "@/lib/supabase/client";

interface CompletePhonePromptProps {
  title?: string;
  subtitle?: string;
  buttonLabel?: string;
}

export function CompletePhonePrompt({
  title = "Complete your account details",
  subtitle = "Your full name and phone number are required for escrow fund isolation, SMS Release PINs, and order delivery.",
  buttonLabel = "Save & Continue",
}: CompletePhonePromptProps) {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setError("Please enter both your first name and last name.");
      return;
    }

    const normalized = normalizeKenyanPhone(phone);
    if (!normalized) {
      setError(
        "Enter a valid phone number (e.g. 0712345678 or 254712345678)."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone: normalized,
        },
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save phone number."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
        <ShieldCheck className="h-3.5 w-3.5" />
        One-Time Verification
      </div>
      <h1 className="mt-1 text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-1 text-sm text-slate-600">{subtitle}</p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="complete-first-name"
              className="block text-sm font-medium text-slate-700"
            >
              First Name
            </label>
            <input
              id="complete-first-name"
              type="text"
              required
              autoComplete="given-name"
              placeholder="Jane"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <div>
            <label
              htmlFor="complete-last-name"
              className="block text-sm font-medium text-slate-700"
            >
              Last Name
            </label>
            <input
              id="complete-last-name"
              type="text"
              required
              autoComplete="family-name"
              placeholder="Kamau"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="complete-phone"
            className="block text-sm font-medium text-slate-700"
          >
            Phone Number
          </label>
          <div className="relative mt-1.5">
            <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="complete-phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-9 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {buttonLabel}
        </button>
      </form>
    </div>
  );
}
