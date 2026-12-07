import { CreditCard, Smartphone } from "lucide-react";

type MethodStatus = "available" | "soon";

interface PaymentMethod {
  key: string;
  label: string;
  hint: string;
  status: MethodStatus;
  icon: "mobile" | "card";
  accent: string;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    key: "mpesa",
    label: "M-Pesa",
    hint: "STK Push",
    status: "available",
    icon: "mobile",
    accent: "bg-emerald-50 text-emerald-700",
  },
  {
    key: "airtel",
    label: "Airtel Money",
    hint: "Mobile money",
    status: "soon",
    icon: "mobile",
    accent: "bg-rose-50 text-rose-700",
  },
  {
    key: "card",
    label: "Card",
    hint: "Visa / Mastercard",
    status: "soon",
    icon: "card",
    accent: "bg-sky-50 text-sky-700",
  },
];

export function PaymentMethods({ compact = false }: { compact?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        Payment options
      </p>
      <div
        className={`mt-1.5 grid gap-2 ${compact ? "grid-cols-3" : "sm:grid-cols-3"}`}
      >
        {PAYMENT_METHODS.map((method) => {
          const Icon = method.icon === "card" ? CreditCard : Smartphone;
          const available = method.status === "available";
          return (
            <div
              key={method.key}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${
                available
                  ? "border-emerald-300 bg-white ring-1 ring-emerald-200"
                  : "border-slate-200 bg-slate-50 opacity-70"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${method.accent}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900">
                  {method.label}
                </span>
                <span className="block truncate text-[10px] text-slate-500">
                  {available ? method.hint : "Coming soon"}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
