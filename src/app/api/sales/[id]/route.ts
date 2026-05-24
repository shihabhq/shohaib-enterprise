import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { editSaleStock } from "@/lib/stock";
import { z } from "zod";

export const dynamic = "force-dynamic";

const editSaleItemSchema = z.object({
  productId: z.string(),
  productNameSnap: z.string(),
  quantity: z.number().int().min(1),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  unitCostSnap: z.string().regex(/^\d+(\.\d{1,2})?$/),
});

const editSaleSchema = z.object({
  items: z.array(editSaleItemSchema).min(1),
  discount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional().default("0"),
  customerName: z.string().max(200).optional().nullable(),
  customerPhone: z.string().max(20).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: { items: true },
  });

  if (!sale) return NextResponse.json({ error: "Sale not found" }, { status: 404 });

  return NextResponse.json({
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
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Only OWNER can edit historical sales
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Only owners can edit sales" }, { status: 403 });
  }

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = editSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const { items, discount, customerName, customerPhone, notes } = parsed.data;

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!existing) throw new Error("Sale not found");
      if (existing.isVoided) throw new Error("Cannot edit a voided sale");

      const oldItems = existing.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      }));
      const newItems = items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      }));

      await editSaleStock(tx, oldItems, newItems);

      // Recalculate totals
      let subtotal = 0;
      let totalProfit = 0;

      const saleItems = items.map((item) => {
        const unitPrice = parseFloat(item.unitPrice);
        const unitCost = parseFloat(item.unitCostSnap);
        const lineTotal = unitPrice * item.quantity;
        subtotal += lineTotal;
        totalProfit += (unitPrice - unitCost) * item.quantity;
        return {
          productId: item.productId,
          productNameSnap: item.productNameSnap,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          unitCostSnap: item.unitCostSnap,
          lineTotal: lineTotal.toFixed(2),
          saleId: id,
        };
      });

      const discountAmount = parseFloat(discount);
      const total = Math.max(0, subtotal - discountAmount);

      // Delete old items and create new ones
      await tx.saleItem.deleteMany({ where: { saleId: id } });

      const updated = await tx.sale.update({
        where: { id },
        data: {
          customerName: customerName ?? null,
          customerPhone: customerPhone ?? null,
          subtotal: subtotal.toFixed(2),
          discount: discountAmount.toFixed(2),
          total: total.toFixed(2),
          totalProfit: totalProfit.toFixed(2),
          notes: notes ?? null,
          items: { create: saleItems.map(({ saleId: _s, ...rest }) => rest) },
        },
        include: { items: true },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "SALE_EDIT",
          entityType: "Sale",
          entityId: id,
          before: {
            items: existing.items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              unitPrice: i.unitPrice.toString(),
            })),
            total: existing.total.toString(),
          },
          after: {
            items: items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
            })),
            total: total.toFixed(2),
          },
        },
      });

      return updated;
    });

    return NextResponse.json({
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
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "Sale not found") return NextResponse.json({ error: error.message }, { status: 404 });
      if (error.message.includes("voided")) return NextResponse.json({ error: error.message }, { status: 409 });
      if (error.message.includes("Insufficient stock")) return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
