import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { normalizeSku } from "@/lib/utils/sku";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateProductSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  sku: z.string().optional().nullable(),
  purchaseCost: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  sellingPrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  stock: z.coerce.number().int().min(0).optional(),
  lowStockAlert: z.coerce.number().int().min(0).optional().nullable(),
  category: z.string().optional().nullable(),
  brand: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const data = parsed.data;

  if (
    (data.purchaseCost && parseFloat(data.purchaseCost) < 0) ||
    (data.sellingPrice && parseFloat(data.sellingPrice) < 0)
  ) {
    return NextResponse.json({ error: "Prices must be non-negative" }, { status: 422 });
  }

  try {
    const product = await prisma.product.update({
      where: { id, isActive: true },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.sku !== undefined && { sku: data.sku ? normalizeSku(data.sku) : null }),
        ...(data.purchaseCost !== undefined && { purchaseCost: data.purchaseCost }),
        ...(data.sellingPrice !== undefined && { sellingPrice: data.sellingPrice }),
        ...(data.stock !== undefined && { stock: data.stock }),
        ...(data.lowStockAlert !== undefined && { lowStockAlert: data.lowStockAlert }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.brand !== undefined && { brand: data.brand }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
      },
    });

    return NextResponse.json({
      ...product,
      purchaseCost: product.purchaseCost.toString(),
      sellingPrice: product.sellingPrice.toString(),
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message.includes("Record to update not found")) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return NextResponse.json({ error: "A product with this SKU already exists" }, { status: 409 });
    }
    throw error;
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  // Soft-delete: set isActive = false. Never hard-delete a product with sales history.
  try {
    await prisma.product.update({
      where: { id, isActive: true },
      data: { isActive: false },
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
}
