import { getTranslations } from "next-intl/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils/currency";
import { getDhakaMonth, toDhakaTime } from "@/lib/utils/date";
import { Plus, Search, Package, AlertTriangle, Edit2, Layers, DollarSign, TrendingUp, ShoppingBag } from "lucide-react";
import DeleteProductButton from "@/components/products/DeleteProductButton";

export const dynamic = "force-dynamic";

interface SearchParams {
  q?: string;
  sort?: "name" | "stock" | "updatedAt";
}

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  const { q, sort = "name" } = await searchParams;
  const t = await getTranslations("products");

  await requireAuth(locale);

  // Inventory stats + product list in parallel
  const now = new Date();
  const { from: monthStart, to: monthEnd } = getDhakaMonth(toDhakaTime(now));

  const [products, inventoryAgg, monthlySales] = await Promise.all([
    prisma.product.findMany({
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
      orderBy:
        sort === "stock"
          ? { stock: "asc" }
          : sort === "updatedAt"
          ? { updatedAt: "desc" }
          : { name: "asc" },
    }),
    // Total inventory worth — only when not searching
    !q
      ? prisma.product.findMany({
          where: { isActive: true },
          select: { purchaseCost: true, sellingPrice: true, stock: true },
        })
      : Promise.resolve(null),
    // This month's sales
    !q
      ? prisma.sale.aggregate({
          where: { createdAt: { gte: monthStart, lte: monthEnd }, isVoided: false },
          _sum: { total: true },
          _count: { id: true },
        })
      : Promise.resolve(null),
  ]);

  const allProducts = inventoryAgg ?? [];
  const totalProducts = allProducts.length;
  const inventoryCostWorth = allProducts.reduce(
    (s, p) => s + parseFloat(p.purchaseCost.toString()) * p.stock,
    0
  );
  const inventoryRetailWorth = allProducts.reduce(
    (s, p) => s + parseFloat(p.sellingPrice.toString()) * p.stock,
    0
  );
  const monthlyRevenue = parseFloat(monthlySales?._sum?.total?.toString() ?? "0");
  const monthlyTxns = monthlySales?._count?.id ?? 0;

  const lowStockCount = products.filter(
    (p) => p.lowStockAlert != null && p.stock <= p.lowStockAlert
  ).length;

  const fmt = (n: number) =>
    `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t("title")}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {products.length} products
            {lowStockCount > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-amber-600">
                <AlertTriangle size={11} />
                {lowStockCount} low stock
              </span>
            )}
          </p>
        </div>
        <Link
          href={`/${locale}/products/new`}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus size={16} />
          {t("new")}
        </Link>
      </div>

      {/* Inventory stats — only shown when not filtering */}
      {!q && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="p-2 bg-blue-50 rounded-xl">
                <Layers size={14} className="text-blue-600" />
              </div>
              <p className="text-xs text-gray-500 font-medium">Total Products</p>
            </div>
            <p className="text-2xl font-bold text-gray-900">{totalProducts}</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="p-2 bg-orange-50 rounded-xl">
                <DollarSign size={14} className="text-orange-500" />
              </div>
              <p className="text-xs text-gray-500 font-medium">Stock Cost Value</p>
            </div>
            <p className="text-lg font-bold text-orange-600 tabular-nums leading-tight">{fmt(inventoryCostWorth)}</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="p-2 bg-green-50 rounded-xl">
                <TrendingUp size={14} className="text-green-600" />
              </div>
              <p className="text-xs text-gray-500 font-medium">Stock Retail Value</p>
            </div>
            <p className="text-lg font-bold text-green-700 tabular-nums leading-tight">{fmt(inventoryRetailWorth)}</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="p-2 bg-purple-50 rounded-xl">
                <ShoppingBag size={14} className="text-purple-600" />
              </div>
              <p className="text-xs text-gray-500 font-medium">This Month&apos;s Sales</p>
            </div>
            <p className="text-lg font-bold text-purple-700 tabular-nums leading-tight">{fmt(monthlyRevenue)}</p>
            <p className="text-xs text-gray-400 mt-1">{monthlyTxns} transaction{monthlyTxns !== 1 ? "s" : ""}</p>
          </div>
        </div>
      )}

      {/* Search + Sort */}
      <form className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t("searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
          />
        </div>
        <select
          name="sort"
          defaultValue={sort}
          className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
        >
          <option value="name">Name A–Z</option>
          <option value="stock">Stock ↑</option>
          <option value="updatedAt">Recently updated</option>
        </select>
        <button
          type="submit"
          className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors shadow-sm"
        >
          Search
        </button>
        {q && (
          <Link
            href={`/${locale}/products`}
            className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-500 hover:bg-gray-50 transition-colors shadow-sm"
          >
            Clear
          </Link>
        )}
      </form>

      {products.length === 0 ? (
        <div className="text-center text-gray-400 py-20 bg-white rounded-2xl border border-dashed border-gray-200">
          <Package size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">{t("noProducts")}</p>
          <Link
            href={`/${locale}/products/new`}
            className="inline-flex items-center gap-1 mt-3 text-sm text-blue-600 font-medium hover:underline"
          >
            <Plus size={14} /> Add your first product
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {products.map((p) => {
              const isLow = p.lowStockAlert != null && p.stock <= p.lowStockAlert;
              const isOut = p.stock === 0;
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm flex items-center gap-3"
                >
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-14 h-14 rounded-xl object-cover border border-gray-100 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                      <Package size={20} className="text-gray-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{p.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {p.sku && <p className="text-xs text-gray-400">{p.sku}</p>}
                      {p.brand && <p className="text-xs text-gray-400">· {p.brand}</p>}
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-sm font-bold text-blue-700">
                        {formatCurrency(p.sellingPrice.toString())}
                      </p>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          isOut
                            ? "bg-red-100 text-red-700"
                            : isLow
                            ? "bg-amber-100 text-amber-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {isOut ? t("outOfStock") : isLow ? `Low: ${p.stock}` : `${p.stock} in stock`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/${locale}/products/${p.id}/edit`}
                      className="p-2.5 bg-gray-50 rounded-xl text-gray-500 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      aria-label="Edit"
                    >
                      <Edit2 size={15} />
                    </Link>
                    <DeleteProductButton productId={p.id} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                    {t("name")}
                  </th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                    SKU
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                    {t("costPrice")}
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                    {t("salePrice")}
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                    {t("stock")}
                  </th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {products.map((p) => {
                  const isLow = p.lowStockAlert != null && p.stock <= p.lowStockAlert;
                  const isOut = p.stock === 0;
                  return (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-10 h-10 rounded-xl object-cover border border-gray-100 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                              <Package size={15} className="text-gray-400" />
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-gray-900">{p.name}</p>
                            {p.brand && <p className="text-xs text-gray-400">{p.brand}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                        {p.sku ?? <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">
                        {formatCurrency(p.purchaseCost.toString())}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-700">
                        {formatCurrency(p.sellingPrice.toString())}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isOut
                              ? "bg-red-100 text-red-700"
                              : isLow
                              ? "bg-amber-100 text-amber-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <Link
                            href={`/${locale}/products/${p.id}/edit`}
                            className="inline-flex items-center gap-1 text-sm text-blue-600 font-medium hover:text-blue-800"
                          >
                            <Edit2 size={13} />
                            {t("edit")}
                          </Link>
                          <DeleteProductButton productId={p.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
