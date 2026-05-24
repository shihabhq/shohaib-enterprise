import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { formatCurrency } from "@/lib/utils/currency";
import { formatDhakaDate } from "@/lib/utils/date";
import Link from "next/link";
import VoidSaleButton from "@/components/sales/VoidSaleButton";
import {
  ArrowLeft,
  Printer,
  User,
  Phone,
  Calendar,
  UserCheck,
  Package,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SaleDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const user = await requireAuth(locale);

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: { items: true, createdBy: { select: { fullName: true, email: true } } },
  });

  if (!sale) notFound();

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Back + title */}
      <div className="flex items-center gap-3">
        <Link
          href={`/${locale}/history`}
          className="p-2 rounded-xl bg-white border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-colors shadow-sm"
          aria-label="Back"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-gray-900 font-mono">
            {sale.invoiceNumber}
          </h1>
          {sale.isVoided && (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
              Voided
            </span>
          )}
        </div>
      </div>

      {/* Meta grid */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-start gap-2.5">
            <div className="p-1.5 bg-blue-50 rounded-lg mt-0.5">
              <Calendar size={13} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">Date</p>
              <p className="text-sm font-semibold text-gray-800 mt-0.5">
                {formatDhakaDate(sale.createdAt, "dd MMM yyyy")}
              </p>
              <p className="text-xs text-gray-400">
                {formatDhakaDate(sale.createdAt, "hh:mm a")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="p-1.5 bg-gray-50 rounded-lg mt-0.5">
              <UserCheck size={13} className="text-gray-500" />
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">Created by</p>
              <p className="text-sm font-semibold text-gray-800 mt-0.5">
                {sale.createdBy.fullName ?? sale.createdBy.email}
              </p>
            </div>
          </div>

          {sale.customerName && (
            <div className="flex items-start gap-2.5">
              <div className="p-1.5 bg-purple-50 rounded-lg mt-0.5">
                <User size={13} className="text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium">Customer</p>
                <p className="text-sm font-semibold text-gray-800 mt-0.5">
                  {sale.customerName}
                </p>
              </div>
            </div>
          )}

          {sale.customerPhone && (
            <div className="flex items-start gap-2.5">
              <div className="p-1.5 bg-green-50 rounded-lg mt-0.5">
                <Phone size={13} className="text-green-600" />
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium">Phone</p>
                <p className="text-sm font-semibold text-gray-800 mt-0.5">
                  {sale.customerPhone}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Items table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Items</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                  Product
                </th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                  Qty
                </th>
                <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                  Unit Price
                </th>
                <th className="text-right px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sale.items.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                        <Package size={13} className="text-gray-400" />
                      </div>
                      <span className="font-medium text-gray-900">
                        {item.productNameSnap}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700 font-semibold">
                    {item.quantity}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-600">
                    {formatCurrency(item.unitPrice.toString())}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-blue-700">
                    {formatCurrency(item.lineTotal.toString())}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="px-5 py-4 border-t border-gray-100 bg-gray-50">
          <div className="flex justify-end">
            <div className="w-48 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatCurrency(sale.subtotal.toString())}</span>
              </div>
              {Number(sale.discount) > 0 && (
                <div className="flex justify-between text-red-600">
                  <span>Discount</span>
                  <span>− {formatCurrency(sale.discount.toString())}</span>
                </div>
              )}
              <div className="flex justify-between font-bold border-t border-gray-200 pt-1.5 text-base">
                <span className="text-gray-900">Total</span>
                <span className="text-blue-700">
                  {formatCurrency(sale.total.toString())}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Link
          href={`/${locale}/sales/${id}/invoice`}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Printer size={15} />
          View Invoice
        </Link>
        {!sale.isVoided && user.role === "OWNER" && (
          <VoidSaleButton saleId={id} locale={locale} />
        )}
      </div>
    </div>
  );
}
