import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PayOnDropWordmark } from "@/components/PayOnDropLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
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
    <div className="min-h-dvh flex flex-col bg-black text-white">
      <header className="border-b border-neutral-900 bg-black/95">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2">
            <PayOnDropWordmark size="sm" />
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-neutral-700 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#00C853]">
              {LEGAL_META.domain} · {LEGAL_META.jurisdiction} · Updated{" "}
              {LEGAL_META.lastUpdated}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
          </div>

          <nav
            aria-label="Legal documents navigation"
            className="flex rounded-xl border border-neutral-800 bg-[#090D16] p-1 text-xs font-semibold"
          >
            <Link
              href="/legal"
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "legal"
                  ? "bg-[#00C853] text-black font-bold"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Trust Center
            </Link>
            <Link
              href="/terms"
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "terms"
                  ? "bg-[#00C853] text-black font-bold"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Terms of Service
            </Link>
            <Link
              href="/privacy"
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "privacy"
                  ? "bg-[#00C853] text-black font-bold"
                  : "text-slate-400 hover:text-white"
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
              className="rounded-2xl border border-teal-950/60 bg-[#090D16] p-5"
            >
              <h2 className="text-base font-bold text-white">
                {section.title}
              </h2>
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-300">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-3 space-y-2 border-t border-neutral-800 pt-3 text-sm text-slate-300">
                  {section.bullets.map((b, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {b.label && (
                        <strong className="font-semibold text-[#00C853]">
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

      <footer className="border-t border-neutral-900 bg-black py-5 text-center text-xs text-slate-400">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-4 px-4">
          <span>
            &copy; {new Date().getFullYear()} {LEGAL_META.brand} (
            {LEGAL_META.domain})
          </span>
          <Link href="/legal" className="hover:text-white hover:underline">
            Legal &amp; Trust
          </Link>
          <Link href="/terms" className="hover:text-white hover:underline">
            Terms of Service
          </Link>
          <Link href="/privacy" className="hover:text-white hover:underline">
            Privacy Policy
          </Link>
        </div>
      </footer>
    </div>
  );
}
