import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import {
  getDhakaDay,
  getDhakaWeek,
  getDhakaMonth,
  toDhakaTime,
  parseDhakaDateString,
} from "@/lib/utils/date";

export const dynamic = "force-dynamic";

type ReportType = "daily" | "weekly" | "monthly";

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") ?? "daily") as ReportType;
  const dateStr = searchParams.get("date");

  const targetDate = dateStr ? parseDhakaDateString(dateStr) : new Date();
  const dhakaDate = toDhakaTime(targetDate);

  let from: Date;
  let to: Date;

  if (type === "weekly") {
    ({ from, to } = getDhakaWeek(dhakaDate));
  } else if (type === "monthly") {
    ({ from, to } = getDhakaMonth(dhakaDate));
  } else {
    ({ from, to } = getDhakaDay(dhakaDate));
  }

  const [aggregates, topProducts] = await Promise.all([
    prisma.sale.aggregate({
      where: {
        createdAt: { gte: from, lte: to },
        isVoided: false,
      },
      _sum: { total: true, totalProfit: true },
      _count: { id: true },
    }),
    prisma.saleItem.groupBy({
      by: ["productId", "productNameSnap"],
      where: {
        sale: {
          createdAt: { gte: from, lte: to },
          isVoided: false,
        },
      },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    type,
    from: from.toISOString(),
    to: to.toISOString(),
    totalRevenue: aggregates._sum.total?.toString() ?? "0",
    totalProfit: aggregates._sum.totalProfit?.toString() ?? "0",
    transactionCount: aggregates._count.id,
    topProducts: topProducts.map((p) => ({
      productId: p.productId,
      productName: p.productNameSnap,
      quantitySold: p._sum.quantity ?? 0,
      revenue: p._sum.lineTotal?.toString() ?? "0",
    })),
  });
}
