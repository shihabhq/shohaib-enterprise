/**
 * Currency formatting utilities for BDT (Bangladeshi Taka).
 *
 * Always uses Western Arabic digits (1, 2, 3) for both locales
 * per the project spec. Currency symbol: ৳
 */

const formatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a number or Decimal-string as ৳ 1,250.00
 * Accepts number | string (Decimal serialized at API boundary)
 */
export function formatCurrency(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "৳ 0.00";
  return `৳ ${formatter.format(num)}`;
}

/**
 * Format without the ৳ symbol — useful when the symbol is rendered separately.
 */
export function formatAmount(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "0.00";
  return formatter.format(num);
}

/**
 * Parse a currency string back to a number.
 * Handles "৳ 1,250.00" or "1,250.00"
 */
export function parseCurrency(value: string): number {
  return parseFloat(value.replace(/[৳,\s]/g, ""));
}
