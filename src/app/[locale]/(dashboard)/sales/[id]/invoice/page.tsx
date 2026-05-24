import { getTranslations } from "next-intl/server";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { formatCurrency } from "@/lib/utils/currency";
import { formatDhakaDate } from "@/lib/utils/date";
import PrintButton from "@/components/invoice/PrintButton";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const t = await getTranslations("invoice");

  const [sale, settings] = await Promise.all([
    prisma.sale.findUnique({
      where: { id },
      include: { items: true },
    }),
    prisma.shopSettings.findUnique({ where: { id: 1 } }),
  ]);

  if (!sale) notFound();

  const shopName = settings?.shopName ?? "Shohaib Enterprise";

  return (
    <>
      {/* Screen controls — hidden on print */}
      <div className="print:hidden max-w-2xl mx-auto px-4 pt-4 pb-2 flex justify-between items-center gap-3">
        <Link
          href={`/${locale}/history`}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 font-medium transition-colors"
        >
          ← Sales History
        </Link>
        <PrintButton />
      </div>

      {/* Invoice body — centered on screen, full on print */}
      <div className="print:hidden max-w-2xl mx-auto px-4 pb-10">
        <InvoiceDocument sale={sale} settings={settings} shopName={shopName} t={t} />
      </div>

      {/* Print-only version — rendered outside the dashboard shell classes */}
      <div className="hidden print:block">
        <InvoiceDocument sale={sale} settings={settings} shopName={shopName} t={t} />
      </div>
    </>
  );
}

/* ─── Invoice Document ─────────────────────────────────────── */

type SaleWithItems = NonNullable<Awaited<ReturnType<typeof prisma.sale.findUnique<{
  where: { id: string };
  include: { items: true };
}>>>>;
type Settings = Awaited<ReturnType<typeof prisma.shopSettings.findUnique>>;

function InvoiceDocument({
  sale,
  settings,
  shopName,
  t,
}: {
  sale: SaleWithItems;
  settings: Settings;
  shopName: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
}) {
  const subtotal = parseFloat(sale.subtotal.toString());
  const discount = parseFloat(sale.discount.toString());
  const total = parseFloat(sale.total.toString());
  const hasDiscount = discount > 0;

  return (
    <div
      className="
        bg-white rounded-2xl shadow-sm border border-gray-100
        print:shadow-none print:border-0 print:rounded-none
        overflow-hidden
      "
      style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}
    >
      {/* ── Header band ── */}
      <div className="bg-gray-900 text-white px-8 py-7 print:px-6 print:py-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight print:text-xl">{shopName}</h1>
            {settings?.address && (
              <p className="text-gray-400 text-xs mt-1 max-w-xs leading-relaxed">{settings.address}</p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-2">
              {settings?.phone && (
                <p className="text-gray-300 text-xs">{settings.phone}</p>
              )}
              {settings?.email && (
                <p className="text-gray-300 text-xs">{settings.email}</p>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-gray-400 text-xs uppercase tracking-widest font-semibold">Invoice</p>
            <p className="text-white font-bold text-lg mt-0.5 font-mono">{sale.invoiceNumber}</p>
            {sale.isVoided && (
              <span className="inline-block mt-1 px-2 py-0.5 bg-red-500 text-white text-xs font-bold rounded">
                VOIDED
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Meta row ── */}
      <div className="px-8 py-5 print:px-6 print:py-4 border-b border-gray-100 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wide font-semibold mb-1">Date</p>
          <p className="text-sm font-semibold text-gray-900">
            {formatDhakaDate(sale.createdAt, "dd MMM yyyy")}
          </p>
          <p className="text-xs text-gray-400">{formatDhakaDate(sale.createdAt, "hh:mm a")}</p>
        </div>

        {(sale.customerName || sale.customerPhone) ? (
          <div className="text-right">
            <p className="text-xs text-gray-400 uppercase tracking-wide font-semibold mb-1">Bill To</p>
            {sale.customerName && (
              <p className="text-sm font-semibold text-gray-900">{sale.customerName}</p>
            )}
            {sale.customerPhone && (
              <p className="text-xs text-gray-500">{sale.customerPhone}</p>
            )}
          </div>
        ) : (
          <div className="text-right">
            <p className="text-xs text-gray-400 uppercase tracking-wide font-semibold mb-1">Bill To</p>
            <p className="text-sm text-gray-400 italic">Walk-in customer</p>
          </div>
        )}
      </div>

      {/* ── Line items ── */}
      <div className="px-8 print:px-6">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-gray-900">
              <th className="text-left py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">{t("item")}</th>
              <th className="text-right py-3 text-xs font-bold text-gray-500 uppercase tracking-wide w-16">{t("qty")}</th>
              <th className="text-right py-3 text-xs font-bold text-gray-500 uppercase tracking-wide w-28">{t("unitPrice")}</th>
              <th className="text-right py-3 text-xs font-bold text-gray-500 uppercase tracking-wide w-28">{t("lineTotal")}</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item, i) => (
              <tr
                key={item.id}
                className={`border-b border-gray-50 ${i % 2 === 0 ? "" : "bg-gray-50/50"}`}
              >
                <td className="py-3 text-gray-900 font-medium">{item.productNameSnap}</td>
                <td className="py-3 text-right text-gray-600">{item.quantity}</td>
                <td className="py-3 text-right text-gray-600 tabular-nums">
                  {formatCurrency(item.unitPrice.toString())}
                </td>
                <td className="py-3 text-right font-semibold text-gray-900 tabular-nums">
                  {formatCurrency(item.lineTotal.toString())}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Totals ── */}
      <div className="px-8 print:px-6 py-5 flex justify-end">
        <div className="w-56 space-y-1.5 text-sm">
          <div className="flex justify-between text-gray-500">
            <span>{t("subtotal")}</span>
            <span className="tabular-nums">{formatCurrency(subtotal.toFixed(2))}</span>
          </div>
          {hasDiscount && (
            <div className="flex justify-between text-red-500">
              <span>{t("discount")}</span>
              <span className="tabular-nums">− {formatCurrency(discount.toFixed(2))}</span>
            </div>
          )}
          <div className="flex justify-between items-center border-t-2 border-gray-900 pt-2 mt-1">
            <span className="font-black text-gray-900 text-base">{t("grandTotal")}</span>
            <span className="font-black text-gray-900 text-lg tabular-nums">
              {formatCurrency(total.toFixed(2))}
            </span>
          </div>
        </div>
      </div>

      {/* ── Notes ── */}
      {sale.notes && (
        <div className="px-8 print:px-6 pb-4">
          <p className="text-xs text-gray-400 italic border-l-2 border-gray-200 pl-3">{sale.notes}</p>
        </div>
      )}

      {/* ── Signature + footer ── */}
      <div className="px-8 print:px-6 py-8 print:py-6 bg-gray-50 print:bg-transparent border-t border-gray-100">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs text-gray-400 mb-6">Authorised by</p>
            <div className="border-b border-gray-400 w-40" />
            <p className="text-xs text-gray-400 mt-1">Signature</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-6">Received by</p>
            <div className="border-b border-gray-400 w-40" />
            <p className="text-xs text-gray-400 mt-1">{t("signatureLabel")}</p>
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-sm font-semibold text-gray-700">{t("thankYou")}</p>
          <p className="text-xs text-gray-400 mt-0.5">{shopName}</p>
        </div>
      </div>
    </div>
  );
}
