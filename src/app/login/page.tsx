"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { PayOnDropWordmark } from "@/components/PayOnDropLogo";

function LoginContent() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  return <AuthCard nextPath={nextPath} />;
}

export default function LoginPage() {
  return (
    <div className="min-h-dvh flex flex-col justify-center bg-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 flex items-center justify-center"
        >
          <PayOnDropWordmark size="lg" subtitle />
        </Link>

        <Suspense fallback={<AuthCard />}>
          <LoginContent />
        </Suspense>

        <p className="mt-4 text-center text-xs text-slate-500">
          By continuing, you agree to PayOnDrop&apos;s{" "}
          <Link
            href="/terms"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
