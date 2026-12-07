import type { Metadata } from "next";
import { LegalDocumentLayout } from "@/components/LegalDocumentLayout";
import { HOW_IT_WORKS_STEPS, TERMS_SECTIONS } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms & Conditions of Service | PayOnDrop",
  description:
    "PayOnDrop Terms & Conditions of Service, escrow rules, fee schedule, 48-hour delivery safety net, and multi-channel seller withdrawals.",
};

export default function TermsPage() {
  return (
    <LegalDocumentLayout
      activeTab="terms"
      title="Terms & Conditions of Service"
      subtitle="Escrow rules, transparent fee structure, 3-Part Safety Net, original-method buyer refunds, and governing law."
      sections={TERMS_SECTIONS}
    >
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
        <h2 className="text-base font-bold text-slate-900">
          3. How It Works (Buyer &amp; Seller Guide)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-emerald-200 bg-white p-4 shadow-xs"
            >
              <h3 className="text-xs font-bold text-emerald-800">{item.step}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </LegalDocumentLayout>
  );
}
