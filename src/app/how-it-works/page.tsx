import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { HowItWorksFlow } from "@/components/HowItWorksFlow";
import { PayOnDropLogo } from "@/components/PayOnDropLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black text-white pb-24">
      <header className="sticky top-0 z-30 border-b border-neutral-900 bg-black/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="shrink-0">
            <PayOnDropLogo size="sm" />
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-neutral-800 bg-[#090D16] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#00C853] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-8">
        <HowItWorksFlow />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-900 bg-black/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto max-w-md">
          <Link
            href="/login"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#00C853] px-5 py-3.5 text-sm font-extrabold text-black shadow-[0_0_24px_rgba(0,200,83,0.3)] transition hover:bg-[#10B981] active:scale-[0.99]"
          >
            Create Free Protection Link
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
