import { useId } from "react";

export function PayOnDropMark({ className = "h-9 w-9" }: { className?: string }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="50%" stopColor="#059669" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      {/* Continuous drop-pin ribbon */}
      <path
        d="M32 6C19.85 6 10 15.85 10 28c0 12.95 14.4 25.45 20.15 29.85a3.05 3.05 0 0 0 3.7 0C39.6 53.45 54 40.95 54 28 54 15.85 44.15 6 32 6Z"
        fill={`url(#${gradId})`}
      />
      <circle cx="32" cy="27" r="16.5" fill="#FFFFFF" />
      {/* Isometric delivery parcel */}
      <path
        d="M32 15.5 42.5 21v12L32 38.5 21.5 33V21L32 15.5Z"
        stroke="#0F172A"
        strokeWidth="2.3"
        strokeLinejoin="round"
        fill="#ECFDF5"
      />
      <path
        d="M21.5 21 32 26.5 42.5 21M32 26.5v12"
        stroke="#0F172A"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tape accent */}
      <path
        d="M26.8 18.2 37.2 23.7v3.6l-3-1.5v-2.1l-7.4-3.8"
        fill="#059669"
        fillOpacity="0.22"
      />
      {/* Verified checkmark badge */}
      <circle cx="40.5" cy="17.5" r="6.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.8" />
      <path
        d="m37.6 17.6 2 2 3.8-4"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PayOnDropWordmark({
  size = "md",
  subtitle = false,
}: {
  size?: "sm" | "md" | "lg";
  subtitle?: boolean;
}) {
  const markSize =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textSize =
    size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span className="inline-flex items-center gap-2">
      <PayOnDropMark className={markSize} />
      <span className="leading-none">
        <span className={`block font-extrabold tracking-tight ${textSize}`}>
          <span className="text-slate-900">Pay</span>
          <span className="text-emerald-600">OnDrop</span>
        </span>
        {subtitle && (
          <span className="mt-0.5 block text-[9px] font-bold tracking-[0.16em] text-slate-500 uppercase">
            Secure Pay-On-Delivery
          </span>
        )}
      </span>
    </span>
  );
}
