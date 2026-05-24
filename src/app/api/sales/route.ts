import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { createSaleStock } from "@/lib/stock";
import { z } from "zod";

export const dynamic = "force-dynamic";

const saleItemSchema = z.object({
  productId: z.string().cuid(),
  quantity: z.number().int().min(1),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
});

const createSaleSchema = z.object({
  items: z.array(saleItemSchema).min(1),
  discount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  customerName: z.string().max(200).optional().nullable(),
  customerPhone: z.string().max(20).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

/**
 * Generate invoice number inside a transaction.
 * Format: {prefix}-{year}-{6-digit padded counter}
 * Locks the ShopSettings row first to serialize concurrent calls,
 * then queries MAX without FOR UPDATE (not allowed with aggregates).
 */
async function generateInvoiceNumber(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  prefix: string
): Promise<string> {
  // Lock the ShopSettings singleton row to prevent concurrent invoice generation.
  // FOR UPDATE on a single row is valid and serializes this block.
  await tx.$queryRaw`SELECT id FROM "ShopSettings" WHERE id = 1 FOR UPDATE`;

  const year = new Date().getFullYear();
  const pattern = `${prefix}-${year}-%`;

  const result = await tx.$queryRaw<{ max_num: string | null }[]>`
    SELECT MAX(
      CAST(SPLIT_PART("invoiceNumber", '-', 3) AS INTEGER)
    )::text AS max_num
    FROM "Sale"
    WHERE "invoiceNumber" LIKE ${pattern}
  `;

  const maxNum = result[0]?.max_num ? parseInt(result[0].max_num) : 0;
  const nextNum = maxNum + 1;
  const padded = String(nextNum).padStart(6, "0");
  return `${prefix}-${year}-${padded}`;
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(Number(searchParams.get("limit") ?? 20), 100);

  const sales = await prisma.sale.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      items: {
        select: {
          id: true,
          productNameSnap: true,
          quantity: true,
          unitPrice: true,
          lineTotal: true,
        },
      },
    },
  });

  return NextResponse.json(
    sales.map((s) => ({
      ...s,
      subtotal: s.subtotal.toString(),
      discount: s.discount.toString(),
      total: s.total.toString(),
      totalProfit: s.totalProfit.toString(),
      items: s.items.map((i) => ({
        ...i,
        unitPrice: i.unitPrice.toString(),
        lineTotal: i.lineTotal.toString(),
      })),
    }))
  );
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const { items, discount, customerName, customerPhone, notes } = parsed.data;

  try {
    const sale = await prisma.$transaction(async (tx) => {
      // Fetch all products to get current prices and costs
      const products = await tx.product.findMany({
        where: { id: { in: items.map((i) => i.productId) }, isActive: true },
        select: { id: true, name: true, purchaseCost: true, sellingPrice: true },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));

      // Validate all products exist
      for (const item of items) {
        if (!productMap.has(item.productId)) {
          throw new Error(`Product ${item.productId} not found`);
        }
        // Sanity check: unit price must be non-negative
        if (parseFloat(item.unitPrice) < 0) {
          throw new Error(`Invalid price for product ${item.productId}`);
        }
      }

      // Decrement stock (also validates stock >= 0)
      await createSaleStock(
        tx,
        items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
      );

      // Calculate totals
      let subtotal = 0;
      let totalProfit = 0;

      const saleItems = items.map((item) => {
        const product = productMap.get(item.productId)!;
        const unitPrice = parseFloat(item.unitPrice);
        const unitCost = parseFloat(product.purchaseCost.toString());
        const lineTotal = unitPrice * item.quantity;
        const lineProfit = (unitPrice - unitCost) * item.quantity;

        subtotal += lineTotal;
        totalProfit += lineProfit;

        return {
          productId: item.productId,
          productNameSnap: product.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          unitCostSnap: product.purchaseCost.toString(),
          lineTotal: lineTotal.toFixed(2),
        };
      });

      const discountAmount = parseFloat(discount);
      const total = Math.max(0, subtotal - discountAmount);

      // Get shop settings for invoice prefix
      const settings = await tx.shopSettings.findUnique({ where: { id: 1 } });
      const prefix = settings?.invoicePrefix ?? "INV";

      const invoiceNumber = await generateInvoiceNumber(tx, prefix);

      const newSale = await tx.sale.create({
        data: {
          invoiceNumber,
          customerName: customerName ?? null,
          customerPhone: customerPhone ?? null,
          subtotal: subtotal.toFixed(2),
          discount: discountAmount.toFixed(2),
          total: total.toFixed(2),
          totalProfit: totalProfit.toFixed(2),
          notes: notes ?? null,
          createdById: user.id,
          items: {
            create: saleItems,
          },
        },
        include: {
          items: true,
        },
      });

      return newSale;
    });

    return NextResponse.json(
      {
        ...sale,
        subtotal: sale.subtotal.toString(),
        discount: sale.discount.toString(),
        total: sale.total.toString(),
        totalProfit: sale.totalProfit.toString(),
        items: sale.items.map((i) => ({
          ...i,
          unitPrice: i.unitPrice.toString(),
          unitCostSnap: i.unitCostSnap.toString(),
          lineTotal: i.lineTotal.toString(),
        })),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message.includes("Insufficient stock")) {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      if (error.message.includes("not found")) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
    }
    throw error;
  }
}
