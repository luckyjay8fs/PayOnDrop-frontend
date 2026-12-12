"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { PayOnDropWordmark } from "@/components/PayOnDropLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

function LoginContent() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  return <AuthCard nextPath={nextPath} />;
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center bg-black px-4 py-8 text-white">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center">
            <PayOnDropWordmark size="lg" subtitle />
          </Link>
          <ThemeToggle />
        </div>

        <Suspense fallback={<AuthCard />}>
          <LoginContent />
        </Suspense>

        <p className="mt-4 text-center text-xs text-slate-400">
          By continuing, you agree to PayOnDrop&apos;s{" "}
          <Link
            href="/terms"
            className="font-semibold text-[#00C853] hover:underline"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="font-semibold text-[#00C853] hover:underline"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
