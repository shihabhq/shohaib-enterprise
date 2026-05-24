import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { voidSaleStock } from "@/lib/stock";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Only owners can void sales" }, { status: 403 });
  }

  const { id } = await params;

  try {
    await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id },
        include: { items: { select: { productId: true, quantity: true } } },
      });

      if (!sale) throw new Error("Sale not found");
      if (sale.isVoided) throw new Error("Sale is already voided");

      await voidSaleStock(
        tx,
        sale.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
      );

      await tx.sale.update({
        where: { id },
        data: { isVoided: true, voidedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "SALE_VOID",
          entityType: "Sale",
          entityId: id,
          before: { isVoided: false },
          after: { isVoided: true },
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "Sale not found") return NextResponse.json({ error: error.message }, { status: 404 });
      if (error.message.includes("already voided")) return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
