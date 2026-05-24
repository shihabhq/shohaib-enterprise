import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { generateSku, normalizeSku } from "@/lib/utils/sku";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createProductSchema = z.object({
  name: z.string().min(1).max(200),
  sku: z.string().optional(),
  purchaseCost: z.string().regex(/^\d+(\.\d{1,2})?$/, "Must be a valid decimal"),
  sellingPrice: z.string().regex(/^\d+(\.\d{1,2})?$/, "Must be a valid decimal"),
  stock: z.coerce.number().int().min(0),
  lowStockAlert: z.coerce.number().int().min(0).optional().nullable(),
  category: z.string().optional().nullable(),
  brand: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const limit = Math.min(Number(searchParams.get("limit") ?? 50), 100);

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
              { brand: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    take: limit,
    select: {
      id: true,
      name: true,
      sku: true,
      sellingPrice: true,
      purchaseCost: true,
      stock: true,
      imageUrl: true,
      brand: true,
      category: true,
      lowStockAlert: true,
    },
  });

  // Serialize Decimal to string at the API boundary
  return NextResponse.json(
    products.map((p) => ({
      ...p,
      sellingPrice: p.sellingPrice.toString(),
      purchaseCost: p.purchaseCost.toString(),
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

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const data = parsed.data;

  // Auto-generate SKU if blank
  const sku = data.sku ? normalizeSku(data.sku) : generateSku(data.name);

  // Sanity checks: non-negative prices
  if (parseFloat(data.purchaseCost) < 0 || parseFloat(data.sellingPrice) < 0) {
    return NextResponse.json(
      { error: "Prices must be non-negative" },
      { status: 422 }
    );
  }

  try {
    const product = await prisma.product.create({
      data: {
        name: data.name,
        sku,
        purchaseCost: data.purchaseCost,
        sellingPrice: data.sellingPrice,
        stock: data.stock,
        lowStockAlert: data.lowStockAlert ?? null,
        category: data.category ?? null,
        brand: data.brand ?? null,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
      },
    });

    return NextResponse.json(
      {
        ...product,
        purchaseCost: product.purchaseCost.toString(),
        sellingPrice: product.sellingPrice.toString(),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      error.message.includes("Unique constraint")
    ) {
      return NextResponse.json(
        { error: "A product with this SKU already exists" },
        { status: 409 }
      );
    }
    throw error;
  }
}
