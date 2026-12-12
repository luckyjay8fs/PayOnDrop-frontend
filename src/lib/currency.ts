export interface CurrencyOption {
  code: string;
  label: string;
  symbol: string;
  kesPerUnit: number;
  decimals: number;
}

/**
 * Supported card billing currencies. Internal escrow ledger stays in KES;
 * `kesPerUnit` represents 1 unit of target currency in KES (e.g. 1 USD = 129 KES).
 */
export const SUPPORTED_CARD_CURRENCIES: CurrencyOption[] = [
  { code: "KES", label: "Kenyan Shilling", symbol: "KES", kesPerUnit: 1, decimals: 0 },
  { code: "USD", label: "US Dollar", symbol: "$", kesPerUnit: 129, decimals: 2 },
  { code: "EUR", label: "Euro", symbol: "€", kesPerUnit: 138, decimals: 2 },
  { code: "GBP", label: "British Pound", symbol: "£", kesPerUnit: 163, decimals: 2 },
  { code: "CAD", label: "Canadian Dollar", symbol: "C$", kesPerUnit: 92, decimals: 2 },
  { code: "AUD", label: "Australian Dollar", symbol: "A$", kesPerUnit: 83, decimals: 2 },
  { code: "AED", label: "UAE Dirham", symbol: "AED", kesPerUnit: 35.1, decimals: 2 },
  { code: "ZAR", label: "South African Rand", symbol: "R", kesPerUnit: 7.1, decimals: 2 },
  { code: "UGX", label: "Ugandan Shilling", symbol: "UGX", kesPerUnit: 0.035, decimals: 0 },
  { code: "TZS", label: "Tanzanian Shilling", symbol: "TZS", kesPerUnit: 0.049, decimals: 0 },
  { code: "NGN", label: "Nigerian Naira", symbol: "₦", kesPerUnit: 0.082, decimals: 0 },
];

export function resolveCurrencyOption(code: string | null | undefined): CurrencyOption {
  const upper = (code ?? "KES").trim().toUpperCase();
  return (
    SUPPORTED_CARD_CURRENCIES.find((c) => c.code === upper) ??
    SUPPORTED_CARD_CURRENCIES[0]
  );
}

export function convertKesToCurrency(
  amountKes: number,
  currencyCode: string
): { currency: string; amount: number; fxRate: number } {
  const opt = resolveCurrencyOption(currencyCode);
  if (opt.code === "KES") {
    return { currency: "KES", amount: Math.round(amountKes), fxRate: 1 };
  }
  const factor = Math.pow(10, opt.decimals);
  const converted = Math.round((amountKes / opt.kesPerUnit) * factor) / factor;
  return {
    currency: opt.code,
    amount: converted,
    fxRate: opt.kesPerUnit,
  };
}

export function formatCurrencyAmount(amount: number, currencyCode: string): string {
  const opt = resolveCurrencyOption(currencyCode);
  return `${opt.symbol} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: opt.decimals,
    maximumFractionDigits: opt.decimals,
  })} ${opt.code === "KES" ? "" : opt.code}`.trim();
}
