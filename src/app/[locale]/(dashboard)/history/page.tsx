import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils/currency";
import { formatDhakaDate } from "@/lib/utils/date";
import { Package, Search } from "lucide-react";

export const dynamic = "force-dynamic";

interface SearchParams {
  q?: string;
  from?: string;
  to?: string;
}

export default async function HistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  const { q, from, to } = await searchParams;

  await requireAuth(locale);

  const sales = await prisma.sale.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { invoiceNumber: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerPhone: { contains: q } },
              { items: { some: { productNameSnap: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {}),
      ...(from ? { createdAt: { gte: new Date(from) } } : {}),
      ...(to ? { createdAt: { lte: new Date(to) } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      invoiceNumber: true,
      customerName: true,
      customerPhone: true,
      total: true,
      isVoided: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          productNameSnap: true,
          quantity: true,
          product: { select: { imageUrl: true } },
        },
        take: 5,
      },
    },
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Sales History</h1>
        <p className="text-sm text-gray-500 mt-1">Browse and manage past transactions</p>
      </div>

      <form className="mb-5 flex gap-2 flex-wrap bg-white border border-gray-200 rounded-xl p-3 shadow-sm">
        <div className="flex items-center gap-2 flex-1 min-w-48 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
          <Search size={14} className="text-gray-400 shrink-0" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search invoice, customer, product..."
            className="bg-transparent text-sm focus:outline-none w-full text-gray-700 placeholder-gray-400"
          />
        </div>
        <input name="from" type="date" defaultValue={from} className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        <input name="to" type="date" defaultValue={to} className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">Filter</button>
        {(q || from || to) && (
          <Link href={`/${locale}/history`} className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">Clear</Link>
        )}
      </form>

      {sales.length === 0 ? (
        <div className="text-center text-gray-400 py-20 bg-white rounded-xl border border-dashed border-gray-200">
          <Package size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No sales found</p>
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {sales.map((sale) => (
              <div key={sale.id} className={`bg-white rounded-xl border shadow-sm p-4 ${sale.isVoided ? "border-red-100 opacity-70" : "border-gray-200"}`}>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-mono text-xs text-gray-500">{sale.invoiceNumber}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{formatDhakaDate(sale.createdAt, "dd MMM yyyy, hh:mm a")}</p>
                    {sale.customerName && <p className="text-sm font-medium text-gray-700 mt-1">{sale.customerName}</p>}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-blue-700">{formatCurrency(sale.total.toString())}</p>
                    <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${sale.isVoided ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                      {sale.isVoided ? "Voided" : "Active"}
                    </span>
                  </div>
                </div>
                <div className="space-y-1.5 mb-3">
                  {sale.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      {item.product?.imageUrl ? (
                        <img src={item.product.imageUrl} alt={item.productNameSnap} className="w-7 h-7 rounded-md object-cover border border-gray-100 shrink-0" />
                      ) : (
                        <div className="w-7 h-7 rounded-md bg-gray-100 flex items-center justify-center shrink-0">
                          <Package size={11} className="text-gray-400" />
                        </div>
                      )}
                      <span className="text-xs text-gray-600 truncate">{item.productNameSnap}<span className="text-gray-400 ml-1">x{item.quantity}</span></span>
                    </div>
                  ))}
                </div>
                <Link href={`/${locale}/sales/${sale.id}`} className="text-sm text-blue-600 font-medium hover:underline">View details</Link>
              </div>
            ))}
          </div>

          <div className="hidden md:block bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-5 py-3 text-gray-500 font-medium">Invoice</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Date</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Customer</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Items</th>
                  <th className="text-right px-4 py-3 text-gray-500 font-medium">Total</th>
                  <th className="text-center px-4 py-3 text-gray-500 font-medium">Status</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sales.map((sale) => (
                  <tr key={sale.id} className={`hover:bg-gray-50 transition-colors ${sale.isVoided ? "opacity-60" : ""}`}>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs text-gray-600 bg-gray-100 px-2 py-0.5 rounded">{sale.invoiceNumber}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {formatDhakaDate(sale.createdAt, "dd MMM yyyy")}
                      <br /><span className="text-gray-400">{formatDhakaDate(sale.createdAt, "hh:mm a")}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {sale.customerName ?? <span className="text-gray-400">—</span>}
                      {sale.customerPhone && <p className="text-xs text-gray-400">{sale.customerPhone}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1.5">
                        {sale.items.map((item) => (
                          <div key={item.id} className="flex items-center gap-2">
                            {item.product?.imageUrl ? (
                              <img src={item.product.imageUrl} alt={item.productNameSnap} className="w-8 h-8 rounded-lg object-cover border border-gray-100 shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                                <Package size={12} className="text-gray-400" />
                              </div>
                            )}
                            <span className="text-xs text-gray-700 max-w-xs truncate">{item.productNameSnap}<span className="text-gray-400 ml-1">x{item.quantity}</span></span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-blue-700">{formatCurrency(sale.total.toString())}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${sale.isVoided ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                        {sale.isVoided ? "Voided" : "Active"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/${locale}/sales/${sale.id}`} className="text-blue-600 hover:text-blue-800 text-sm font-medium">View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 text-xs text-gray-400">
              Showing {sales.length} {sales.length === 50 ? "results (max 50, refine your filter)" : "results"}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
