import { getTranslations } from "next-intl/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDhakaMonth, toDhakaTime, parseDhakaDateString, toDhakaDateString } from "@/lib/utils/date";
import { formatCurrency } from "@/lib/utils/currency";

export const dynamic = "force-dynamic";

// IMPORTANT: Monthly report uses CALENDAR month (1st → last day).
// NOT rolling 30 days. This is explicit in the requirements.

export default async function MonthlyReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const { locale } = await params;
  const { date } = await searchParams;
  const t = await getTranslations("reports");

  await requireAuth(locale);

  const targetDate = date ? parseDhakaDateString(date) : new Date();
  // getDhakaMonth computes the calendar month range in Dhaka time → UTC
  const { from, to } = getDhakaMonth(toDhakaTime(targetDate));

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

  // For the month picker, use YYYY-MM format
  const currentMonthStr = toDhakaDateString(targetDate).slice(0, 7);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">{t("monthly")}</h1>

      <form className="mb-6">
        <input
          type="month"
          name="date"
          defaultValue={date?.slice(0, 7) ?? currentMonthStr}
          className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          className="ml-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          {t("selectMonth")}
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-sm text-gray-500">{t("totalRevenue")}</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">
            {formatCurrency(aggregates._sum.total?.toString() ?? "0")}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-sm text-gray-500">{t("totalProfit")}</p>
          <p className="text-2xl font-bold text-green-700 mt-1">
            {formatCurrency(aggregates._sum.totalProfit?.toString() ?? "0")}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <p className="text-sm text-gray-500">{t("transactions")}</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">
            {aggregates._count.id}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="font-semibold">{t("topProducts")}</h2>
        </div>
        {topProducts.length === 0 ? (
          <p className="text-center text-gray-500 py-8">{t("noData")}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-2 text-gray-600">{t("product")}</th>
                <th className="text-right px-4 py-2 text-gray-600">{t("quantitySold")}</th>
                <th className="text-right px-4 py-2 text-gray-600">{t("revenue")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {topProducts.map((p) => (
                <tr key={p.productId}>
                  <td className="px-4 py-2">{p.productNameSnap}</td>
                  <td className="px-4 py-2 text-right">{p._sum.quantity ?? 0}</td>
                  <td className="px-4 py-2 text-right">
                    {formatCurrency(p._sum.lineTotal?.toString() ?? "0")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
