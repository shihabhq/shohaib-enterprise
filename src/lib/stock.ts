/**
 * lib/stock.ts — The ONLY module that mutates Product.stock.
 *
 * All stock changes (sale creation, sale edit, sale void) must go through
 * the helpers defined here. Never update Product.stock anywhere else.
 */

import { Prisma } from "../../generated/prisma";

export interface StockItem {
  productId: string;
  quantity: number;
}

/**
 * Decrement stock for each item when creating a new sale.
 * Must be called inside a Prisma interactive transaction.
 * Throws if any product would go below zero.
 */
export async function createSaleStock(
  tx: Prisma.TransactionClient,
  items: StockItem[]
): Promise<void> {
  for (const item of items) {
    // Lock the product row for update to prevent race conditions
    const result = await tx.$queryRaw<{ stock: number }[]>`
      SELECT stock FROM "Product" WHERE id = ${item.productId} FOR UPDATE
    `;

    if (result.length === 0) {
      throw new Error(`Product ${item.productId} not found`);
    }

    const currentStock = result[0].stock;
    const newStock = currentStock - item.quantity;

    if (newStock < 0) {
      throw new Error(
        `Insufficient stock for product ${item.productId}. ` +
          `Available: ${currentStock}, requested: ${item.quantity}`
      );
    }

    await tx.product.update({
      where: { id: item.productId },
      data: { stock: newStock },
    });
  }
}

/**
 * Reverse old stock movements and apply new ones when editing a sale.
 * Must be called inside a Prisma interactive transaction.
 * Throws if any product would go below zero after the adjustment.
 */
export async function editSaleStock(
  tx: Prisma.TransactionClient,
  oldItems: StockItem[],
  newItems: StockItem[]
): Promise<void> {
  // Collect all affected product IDs
  const productIds = new Set([
    ...oldItems.map((i) => i.productId),
    ...newItems.map((i) => i.productId),
  ]);

  // Lock all affected rows upfront to prevent deadlocks
  for (const productId of productIds) {
    await tx.$queryRaw`
      SELECT id FROM "Product" WHERE id = ${productId} FOR UPDATE
    `;
  }

  // Build a net quantity change map: positive = stock increases, negative = decreases
  const netChanges = new Map<string, number>();

  for (const item of oldItems) {
    // Reversing the old sale: add back the old quantities
    netChanges.set(item.productId, (netChanges.get(item.productId) ?? 0) + item.quantity);
  }

  for (const item of newItems) {
    // Applying the new sale: subtract the new quantities
    netChanges.set(item.productId, (netChanges.get(item.productId) ?? 0) - item.quantity);
  }

  // Apply each net change and validate stock doesn't go negative
  for (const [productId, delta] of netChanges) {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });

    if (!product) {
      throw new Error(`Product ${productId} not found`);
    }

    const newStock = product.stock + delta;

    if (newStock < 0) {
      throw new Error(
        `Insufficient stock for product ${productId}. ` +
          `Current: ${product.stock}, net change: ${delta}`
      );
    }

    await tx.product.update({
      where: { id: productId },
      data: { stock: newStock },
    });
  }
}

/**
 * Restore stock for all items when voiding a sale.
 * Must be called inside a Prisma interactive transaction.
 */
export async function voidSaleStock(
  tx: Prisma.TransactionClient,
  items: StockItem[]
): Promise<void> {
  for (const item of items) {
    // Lock the product row
    await tx.$queryRaw`
      SELECT id FROM "Product" WHERE id = ${item.productId} FOR UPDATE
    `;

    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }
}
