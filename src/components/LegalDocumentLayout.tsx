import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LEGAL_META, type LegalSection } from "@/lib/legal";

interface LegalDocumentLayoutProps {
  activeTab: "legal" | "terms" | "privacy";
  title: string;
  subtitle: string;
  sections?: LegalSection[];
  children?: React.ReactNode;
}

export function LegalDocumentLayout({
  activeTab,
  title,
  subtitle,
  sections,
  children,
}: LegalDocumentLayoutProps) {
  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              PayOnDrop
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              {LEGAL_META.domain} · {LEGAL_META.jurisdiction} · Updated{" "}
              {LEGAL_META.lastUpdated}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
          </div>

          <nav
            aria-label="Legal documents navigation"
            className="flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold"
          >
            <Link
              href="/legal"
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "legal"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Trust Center
            </Link>
            <Link
              href="/terms"
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "terms"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Terms of Service
            </Link>
            <Link
              href="/privacy"
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "privacy"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Privacy Policy
            </Link>
          </nav>
        </div>

        <div className="space-y-5">
          {sections?.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-base font-bold text-slate-900">
                {section.title}
              </h2>
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-600">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm text-slate-700">
                  {section.bullets.map((b, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {b.label && (
                        <strong className="font-semibold text-slate-900">
                          {b.label}:{" "}
                        </strong>
                      )}
                      {b.text}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {children}
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-4 px-4">
          <span>
            &copy; {new Date().getFullYear()} {LEGAL_META.brand} (
            {LEGAL_META.domain})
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
