import type { ReactNode } from "react";
import type { PaymentMethod as CheckoutPaymentMethod } from "@/lib/types";

type MethodStatus = "available" | "soon";

interface PaymentMethodOption {
  key: CheckoutPaymentMethod;
  label: string;
  hint: string;
  status: MethodStatus;
}

export function MpesaIcon() {
  return (
    <svg
      viewBox="0 0 42 28"
      className="h-7 w-10 shrink-0"
      aria-hidden="true"
      fill="none"
    >
      <rect width="42" height="28" rx="6" fill="#16A34A" />
      <text
        x="4"
        y="17.8"
        fill="#FFFFFF"
        fontSize="8.5"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
      >
        M
      </text>
      {/* Classic M-Pesa phone silhouette with antenna */}
      <rect x="13" y="6.5" width="7.2" height="14.5" rx="1.4" fill="#A3E635" />
      <rect x="18.2" y="4.5" width="1.6" height="3" rx="0.6" fill="#A3E635" />
      <rect x="14.3" y="9" width="4.6" height="4.5" rx="0.6" fill="#15803D" />
      {/* Signature red swoosh across the phone */}
      <path
        d="M11.8 13.8c2.4.6 5.2-.3 7.5-2-.6 2.1-2.8 3.6-5.3 3.6-.9 0-1.7-.3-2.2-1.6z"
        fill="#DC2626"
      />
      <text
        x="21.4"
        y="17.8"
        fill="#FFFFFF"
        fontSize="7.8"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="-0.3"
      >
        PESA
      </text>
    </svg>
  );
}

export function AirtelMoneyIcon() {
  return (
    <svg
      viewBox="0 0 36 28"
      className="h-7 w-9 shrink-0"
      aria-hidden="true"
      fill="none"
    >
      <rect width="36" height="28" rx="6" fill="#ED1C24" />
      <path
        d="M22.4 5.4c2.8.3 4.3 2.5 3.1 5.4-1.3 3.2-5.4 6-8.8 6.4-2.1.2-3.5-.9-3.1-2.5.4-1.6 2.1-2.8 4.1-2.8 1.5 0 2.5.8 2.2 1.9-.2.8-1 1.4-1.9 1.4-.6 0-1-.3-.9-.8.1-.4.5-.7 1-.7.2 0 .4.1.5.2.3-.4.1-.9-.5-.9-1 0-2 .7-2.2 1.6-.2.9.5 1.5 1.7 1.4 2.3-.3 5.2-2.3 6.1-4.6.8-1.9-.1-3.4-1.9-3.6-2.4-.2-5.6 1.5-7.4 4-.3.4-.9.4-1.2 0-.2-.3-.2-.9.1-1.3 2.1-2.9 6-5.2 9.2-5.1z"
        fill="#FFFFFF"
      />
      <path
        d="M22.2 5.4c3 .2 4.6 2.5 3.3 5.5-1.3 3.2-5.5 6.1-9 6.4-2.2.2-3.6-1-3.1-2.7.5-1.6 2.2-2.8 4.2-2.8 1.4 0 2.3.7 2.1 1.7-.2.7-1 1.3-1.8 1.2 1-.4 1.3-1.3.4-1.7-1-.4-2.4.2-2.7 1.2-.3 1 .4 1.7 1.7 1.5 2.4-.3 5.4-2.4 6.3-4.8.8-2-.1-3.5-2-3.7-2.3-.2-5.3 1.3-7.1 3.5.9-3.1 4.8-5.5 7.7-5.3z"
        fill="#FFFFFF"
      />
      <text
        x="18"
        y="24.2"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="6.4"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
        letterSpacing="-0.2"
      >
        airtel
      </text>
    </svg>
  );
}

export function CardsIcon() {
  return (
    <svg
      viewBox="0 0 36 28"
      className="h-7 w-9 shrink-0"
      aria-hidden="true"
      fill="none"
    >
      <rect width="36" height="28" rx="6" fill="#0F172A" />
      <rect x="3" y="4" width="30" height="4.5" fill="#1E293B" />
      <circle cx="14.5" cy="17.5" r="5" fill="#EB001B" />
      <circle cx="21.5" cy="17.5" r="5" fill="#F79E1B" fillOpacity="0.92" />
      <text
        x="6.5"
        y="9.2"
        fill="#FFFFFF"
        fontSize="4.5"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.4"
      >
        VISA
      </text>
    </svg>
  );
}

const METHOD_ICONS: Record<CheckoutPaymentMethod, () => ReactNode> = {
  mpesa: MpesaIcon,
  airtel_money: AirtelMoneyIcon,
  card: CardsIcon,
};

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    key: "mpesa",
    label: "M-Pesa",
    hint: "STK Push",
    status: "available",
  },
  {
    key: "airtel_money",
    label: "Airtel Money",
    hint: "Mobile money",
    status: "available",
  },
  {
    key: "card",
    label: "Card",
    hint: "Visa / Mastercard",
    status: "available",
  },
];

export function PaymentMethods({
  compact = false,
  selectedMethod = "mpesa",
  onSelectMethod,
}: {
  compact?: boolean;
  selectedMethod?: CheckoutPaymentMethod;
  onSelectMethod?: (method: CheckoutPaymentMethod) => void;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {onSelectMethod ? "Select payment option" : "Payment options"}
      </p>
      <div
        className={`mt-1.5 grid gap-2 ${compact ? "grid-cols-3" : "sm:grid-cols-3"}`}
      >
        {PAYMENT_METHODS.map((method) => {
          const BrandIcon = METHOD_ICONS[method.key];
          const isSelected = onSelectMethod
            ? selectedMethod === method.key
            : method.key === "mpesa";
          const baseClass = `flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
            isSelected
              ? "border-[#00C853] bg-[#090D16] ring-1 ring-[#00C853]/30"
              : "border-neutral-800 bg-[#090D16] hover:border-teal-900"
          }`;

          const inner = (
            <>
              <BrandIcon />
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-white">
                  {method.label}
                </span>
                <span className="block truncate text-[10px] text-slate-400">
                  {method.hint}
                </span>
              </span>
            </>
          );

          if (onSelectMethod) {
            return (
              <button
                key={method.key}
                type="button"
                onClick={() => onSelectMethod(method.key)}
                className={baseClass}
              >
                {inner}
              </button>
            );
          }

          return (
            <div key={method.key} className={baseClass}>
              {inner}
            </div>
          );
        })}
      </div>
    </div>
  );
}
