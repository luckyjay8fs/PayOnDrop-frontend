import Link from "next/link";
import { PaymentMethods } from "@/components/PaymentMethods";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Smartphone,
  Truck,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-dvh flex flex-col bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              PayOnDrop
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-4 pt-8 pb-10 sm:pt-12">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <Lock className="h-3.5 w-3.5" />
            Built for sellers and businesses on social media
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Stop losing sales to{" "}
            <span className="text-emerald-600">&ldquo;Pay on Delivery&rdquo;</span>{" "}
            trust issues.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
            Generate a PayOnDrop escrow link in 10 seconds, share it with your
            buyer on Instagram, WhatsApp, TikTok, Facebook, X or anywhere you
            sell, and dispatch your order only after funds are locked in
            escrow — using your own choice of delivery.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
            >
              Create Escrow Link
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-base font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              Seller Sign In
            </Link>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Smartphone className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                1. Share Short Link
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Create a <code className="font-mono text-emerald-700">p/8492a</code>{" "}
                link with item price, delivery fee &amp; 0.8% PayOnDrop fee split.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Truck className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                2. Dispatch with Proof
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Once the buyer pays into escrow, dispatch the order with your
                chosen delivery method and contact number.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                3. Instant Release
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Buyer confirms delivery on their phone and your payout is
                released immediately.
              </p>
            </div>
          </div>

          <div className="mt-8">
            <PaymentMethods />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-4 px-4">
          <span>
            PayOnDrop Escrow &middot; Free up to KES 499, then 0.8% fee
          </span>
          <Link href="/legal" className="hover:text-slate-800 hover:underline">
            Legal &amp; Trust
          </Link>
          <Link href="/terms" className="hover:text-slate-800 hover:underline">
            Terms of Service
          </Link>
          <Link href="/privacy" className="hover:text-slate-800 hover:underline">
            Privacy Policy
          </Link>
        </div>
      </footer>
    </div>
  );
}
