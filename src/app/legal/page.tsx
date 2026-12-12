import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Lock, ShieldCheck } from "lucide-react";
import { LegalDocumentLayout } from "@/components/LegalDocumentLayout";
import { HOW_IT_WORKS_STEPS, LEGAL_META } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Legal & Trust Center | PayOnDrop",
  description:
    "PayOnDrop escrow protections, Terms & Conditions of Service, and Privacy Policy under Kenyan law.",
};

export default function LegalHubPage() {
  return (
    <LegalDocumentLayout
      activeTab="legal"
      title="PayOnDrop Legal & Trust Center"
      subtitle="Transparent escrow rules, buyer & seller protections, and data privacy commitments for international social commerce."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/terms"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-300"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileText className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-700" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Terms &amp; Conditions of Service
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Covers non-custodial escrow via Kopo Kopo, fee breakdown, 5-digit
            Release PIN finality, doorstep rejections, 24/7 rolling delivery
            &amp; tiered grace net, and seller withdrawals.
          </p>
        </Link>

        <Link
          href="/privacy"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-300"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Lock className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-700" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Global Privacy Policy
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Explains what contact and order data we collect worldwide, SHA-256
            PIN hashing, cross-border infrastructure (Supabase / Kopo Kopo),
            and your global privacy rights (GDPR, CCPA, Kenya DPA 2019).
          </p>
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-emerald-700">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-base font-bold text-slate-900">
            How Escrow Outcomes Work
          </h2>
        </div>
        <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <p className="font-bold text-emerald-900">
              PIN Verified or Window Auto-Release
            </p>
            <p className="mt-1 text-slate-700">
              Seller wallet receives 100% of Item Price + Delivery Fee
              (withdrawable via M-Pesa, Airtel Money, or Card/Bank).
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5">
            <p className="font-bold text-rose-900">Rejected at Gate</p>
            <p className="mt-1 text-slate-700">
              Buyer receives 100% of Item Price strictly back to their original
              payment method; Seller receives Delivery Fee.
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
            <p className="font-bold text-amber-900">
              Order Not Delivered (Grace Expired)
            </p>
            <p className="mt-1 text-slate-700">
              Buyer receives 100% of Item Price + Delivery Fee automatically to
              their original payment method if still undelivered after the
              tiered grace period (2h for 2–6h, 6h for 7–23h, 12h for 24h–1w,
              24h for 1–2w).
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">
          Quick Buyer &amp; Seller Guide
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div key={item.step} className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-bold text-slate-900">{item.step}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {item.body}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Questions or data requests? Contact{" "}
          <a
            href={`mailto:${LEGAL_META.supportEmail}`}
            className="font-semibold text-emerald-700 hover:underline"
          >
            {LEGAL_META.supportEmail}
          </a>
          .
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
