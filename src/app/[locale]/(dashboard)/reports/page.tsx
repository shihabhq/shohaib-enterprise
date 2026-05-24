import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  getDhakaDay,
  getDhakaWeek,
  getDhakaMonth,
  toDhakaTime,
  parseDhakaDateString,
  toDhakaDateString,
  formatDhakaDate,
} from "@/lib/utils/date";
import ReportContent from "@/components/reports/ReportContent";

type DecimalLike = { toString(): string } | null;

export const dynamic = "force-dynamic";

type Period = "daily" | "weekly" | "monthly";

interface ProductRow {
  productId: string;
  productNameSnap: string;
  imageUrl: string | null;
  qty: bigint;
  revenue: DecimalLike;
  cost: DecimalLike;
  profit: DecimalLike;
}

function getRange(period: Period, date: Date): { from: Date; to: Date; label: string } {
  const dhakaDate = toDhakaTime(date);
  if (period === "daily") {
    const { from, to } = getDhakaDay(dhakaDate);
    return { from, to, label: formatDhakaDate(date, "dd MMM yyyy") };
  }
  if (period === "weekly") {
    const { from, to } = getDhakaWeek(dhakaDate);
    return {
      from,
      to,
      label: `${formatDhakaDate(from, "dd MMM")} – ${formatDhakaDate(to, "dd MMM yyyy")}`,
    };
  }
  const { from, to } = getDhakaMonth(dhakaDate);
  return { from, to, label: formatDhakaDate(date, "MMMM yyyy") };
}

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ period?: string; date?: string }>;
}) {
  const { locale } = await params;
  const { period: rawPeriod, date: rawDate } = await searchParams;

  const user = await requireAuth(locale);

  const period: Period =
    rawPeriod === "weekly" || rawPeriod === "monthly" ? rawPeriod : "daily";

  let targetDate: Date;
  if (rawDate) {
    const dateStr = period === "monthly" && rawDate.length === 7 ? `${rawDate}-01` : rawDate;
    targetDate = parseDhakaDateString(dateStr);
  } else {
    targetDate = new Date();
  }

  const { from, to, label } = getRange(period, targetDate);

  const [aggregates, products, sales] = await Promise.all([
    prisma.sale.aggregate({
      where: { createdAt: { gte: from, lte: to }, isVoided: false },
      _sum: { total: true, totalProfit: true },
      _count: { id: true },
    }),
    prisma.$queryRaw<ProductRow[]>`
      SELECT
        si."productId",
        si."productNameSnap",
        p."imageUrl",
        SUM(si.quantity)::int                                  AS qty,
        SUM(si."lineTotal")                                    AS revenue,
        SUM(si."unitCostSnap" * si.quantity)                   AS cost,
        SUM(si."lineTotal" - si."unitCostSnap" * si.quantity)  AS profit
      FROM "SaleItem" si
      LEFT JOIN "Product" p ON p.id = si."productId"
      INNER JOIN "Sale" s ON s.id = si."saleId"
      WHERE s."createdAt" >= ${from}
        AND s."createdAt" <= ${to}
        AND s."isVoided" = false
      GROUP BY si."productId", si."productNameSnap", p."imageUrl"
      ORDER BY qty DESC
      LIMIT 20
    `,
    prisma.sale.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        invoiceNumber: true,
        customerName: true,
        total: true,
        isVoided: true,
        createdAt: true,
        items: { select: { productNameSnap: true, quantity: true }, take: 3 },
      },
    }),
  ]);

  const totalCost = products.reduce(
    (sum, p) => sum + parseFloat(p.cost?.toString() ?? "0"),
    0
  );

  const dateValue =
    period === "monthly"
      ? toDhakaDateString(targetDate).slice(0, 7)
      : toDhakaDateString(targetDate);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="text-sm text-gray-500 mt-1">Sales performance overview</p>
      </div>

      <ReportContent
        period={period}
        dateValue={dateValue}
        rangeLabel={label}
        totalRevenue={aggregates._sum.total?.toString() ?? "0"}
        totalProfit={aggregates._sum.totalProfit?.toString() ?? "0"}
        totalCost={totalCost.toFixed(2)}
        transactions={aggregates._count.id}
        products={products.map((p) => ({
          productId: p.productId,
          productNameSnap: p.productNameSnap,
          imageUrl: p.imageUrl,
          qty: Number(p.qty),
          revenue: p.revenue?.toString() ?? "0",
          cost: p.cost?.toString() ?? "0",
          profit: p.profit?.toString() ?? "0",
        }))}
        sales={sales.map((s) => ({
          id: s.id,
          invoiceNumber: s.invoiceNumber,
          customerName: s.customerName,
          total: s.total.toString(),
          isVoided: s.isVoided,
          createdAt: s.createdAt.toISOString(),
          items: s.items,
        }))}
        locale={locale}
        userRole={user.role}
      />
    </div>
  );
}
