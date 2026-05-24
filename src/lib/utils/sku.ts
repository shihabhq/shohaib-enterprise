/**
 * SKU generation utilities.
 * Auto-generates a SKU if the user leaves the field blank.
 */

/**
 * Generate a SKU from a product name.
 * Format: first 3 letters of name (uppercase) + random 4-digit number
 * Example: "Samsung Galaxy" → "SAM4721"
 */
export function generateSku(productName: string): string {
  const prefix = productName
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, "X");

  const suffix = Math.floor(1000 + Math.random() * 9000).toString();
  return `${prefix}${suffix}`;
}

/**
 * Validate that a SKU contains only alphanumeric characters and hyphens.
 */
export function isValidSku(sku: string): boolean {
  return /^[A-Z0-9-]{3,20}$/i.test(sku);
}

/**
 * Normalize a SKU to uppercase.
 */
export function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase();
}
