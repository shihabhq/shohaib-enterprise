"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Eye, EyeOff, TrendingUp, DollarSign, ShoppingBag, Calendar,
  Package, AlertTriangle, X, CheckCircle2, Receipt,
} from "lucide-react";

interface ProductRow {
  productId: string;
  productNameSnap: string;
  imageUrl: string | null;
  qty: number;
  revenue: string;
  cost: string;
  profit: string;
}

interface SaleRow {
  id: string;
  invoiceNumber: string;
  customerName: string | null;
  total: string;
  isVoided: boolean;
  createdAt: string;
  items: { productNameSnap: string; quantity: number }[];
}

interface ReportContentProps {
  period: "daily" | "weekly" | "monthly";
  dateValue: string;
  rangeLabel: string;
  totalRevenue: string;
  totalProfit: string;
  totalCost: string;
  transactions: number;
  products: ProductRow[];
  sales: SaleRow[];
  locale: string;
  userRole: string;
}

const fmt = (v: string) => {
  const n = parseFloat(v);
  if (isNaN(n)) return "৳ 0.00";
  return `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const HIDDEN = <span className="text-gray-300 tracking-widest select-none">••••</span>;

function VoidButton({ saleId }: { saleId: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "loading">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleVoid() {
    setStep("loading");
    setError(null);
    try {
      const res = await fetch(`/api/sales/${saleId}/void`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to void sale");
        setStep("idle");
        return;
      }
      router.refresh();
    } catch {
      setError("Failed to void sale");
      setStep("idle");
    }
  }

  if (step === "idle") {
    return (
      <button
        onClick={() => setStep("confirm")}
        className="px-2.5 py-1.5 text-xs font-semibold border border-red-200 text-red-500 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
      >
        Void
      </button>
    );
  }

  if (step === "confirm") {
    return (
      <div className="flex items-center gap-1.5 flex-wrap justify-end">
        <span className="flex items-center gap-1 text-xs text-red-600 font-semibold whitespace-nowrap">
          <AlertTriangle size={11} /> Are you sure?
        </span>
        <button
          onClick={handleVoid}
          className="px-2.5 py-1.5 text-xs font-bold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap"
        >
          Yes, void
        </button>
        <button
          onClick={() => { setStep("idle"); setError(null); }}
          className="p-1.5 text-gray-400 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          aria-label="Cancel"
        >
          <X size={12} />
        </button>
        {error && <p className="text-xs text-red-600 w-full text-right">{error}</p>}
      </div>
    );
  }

  // loading
  return (
    <span className="text-xs text-gray-400 animate-pulse">Voiding…</span>
  );
}

export default function ReportContent({
  period,
  dateValue,
  rangeLabel,
  totalRevenue,
  totalProfit,
  totalCost,
  transactions,
  products,
  sales,
  locale: _locale,
  userRole,
}: ReportContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [revealed, setRevealed] = useState(false);

  const tabs = [
    { key: "daily", label: "Daily" },
    { key: "weekly", label: "Weekly" },
    { key: "monthly", label: "Monthly" },
  ] as const;

  function navigate(newPeriod: string, newDate?: string) {
    const params = new URLSearchParams();
    params.set("period", newPeriod);
    if (newDate) params.set("date", newDate);
    router.push(`${pathname}?${params.toString()}`);
  }

  const inputType = period === "monthly" ? "month" : "date";

  const fmtTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <div className="space-y-5">
      {/* Period tabs + date picker row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-gray-100 p-1 rounded-xl">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => navigate(tab.key, dateValue)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                period === tab.key
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm">
          <Calendar size={14} className="text-gray-400" />
          <input
            type={inputType}
            defaultValue={dateValue}
            onChange={(e) => e.target.value && navigate(period, e.target.value)}
            className="text-sm text-gray-700 focus:outline-none bg-transparent"
          />
        </div>

        <span className="text-sm text-gray-400">{rangeLabel}</span>

        <button
          onClick={() => setRevealed((v) => !v)}
          className={`ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
            revealed
              ? "bg-amber-50 border-amber-200 text-amber-700"
              : "bg-gray-50 border-gray-200 text-gray-500 hover:text-gray-800"
          }`}
        >
          {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
          {revealed ? "Hide sensitive" : "Show cost & profit"}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-blue-50 rounded-xl">
              <DollarSign size={14} className="text-blue-600" />
            </div>
            <p className="text-xs text-gray-500 font-medium">Revenue</p>
          </div>
          <p className="text-xl font-bold text-blue-700 tabular-nums">{fmt(totalRevenue)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-gray-50 rounded-xl">
              <ShoppingBag size={14} className="text-gray-500" />
            </div>
            <p className="text-xs text-gray-500 font-medium">Sales</p>
          </div>
          <p className="text-xl font-bold text-gray-800">{transactions}</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-orange-50 rounded-xl">
              <TrendingUp size={14} className="text-orange-500" />
            </div>
            <p className="text-xs text-gray-500 font-medium">Total Cost</p>
          </div>
          {revealed
            ? <p className="text-xl font-bold text-orange-600 tabular-nums">{fmt(totalCost)}</p>
            : <p className="text-xl font-bold">{HIDDEN}</p>}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 bg-green-50 rounded-xl">
              <TrendingUp size={14} className="text-green-600" />
            </div>
            <p className="text-xs text-gray-500 font-medium">Profit</p>
          </div>
          {revealed
            ? <p className="text-xl font-bold text-green-700 tabular-nums">{fmt(totalProfit)}</p>
            : <p className="text-xl font-bold">{HIDDEN}</p>}
        </div>
      </div>

      {/* Product breakdown */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Product Breakdown</h2>
        </div>

        {products.length === 0 ? (
          <div className="text-center text-gray-400 py-16">
            <ShoppingBag size={32} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No sales in this period</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Product</th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Qty</th>
                  {revealed && (
                    <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Cost</th>
                  )}
                  <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Revenue</th>
                  {revealed && (
                    <th className="text-right px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Profit</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {products.map((p) => {
                  const profitNum = parseFloat(p.profit);
                  return (
                    <tr key={p.productId} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.productNameSnap} className="w-9 h-9 rounded-xl object-cover border border-gray-100 shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                              <Package size={14} className="text-gray-400" />
                            </div>
                          )}
                          <span className="font-medium text-gray-900 truncate max-w-[160px]">{p.productNameSnap}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-700">{p.qty}</td>
                      {revealed && (
                        <td className="px-4 py-3 text-right text-orange-600 tabular-nums">{fmt(p.cost)}</td>
                      )}
                      <td className="px-4 py-3 text-right font-semibold text-blue-700 tabular-nums">{fmt(p.revenue)}</td>
                      {revealed && (
                        <td className={`px-5 py-3 text-right font-bold tabular-nums ${profitNum < 0 ? "text-red-600" : "text-green-700"}`}>
                          {fmt(p.profit)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              {revealed && products.length > 1 && (
                <tfoot className="bg-gray-50 border-t border-gray-200">
                  <tr>
                    <td colSpan={2} className="px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Total</td>
                    <td className="px-4 py-3 text-right font-bold text-orange-600 tabular-nums">{fmt(totalCost)}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700 tabular-nums">{fmt(totalRevenue)}</td>
                    <td className="px-5 py-3 text-right font-bold text-green-700 tabular-nums">{fmt(totalProfit)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      {/* Sales transactions */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
          <Receipt size={15} className="text-gray-400" />
          <h2 className="font-semibold text-gray-900">Sales Transactions</h2>
          <span className="ml-auto text-xs text-gray-400">{sales.length} record{sales.length !== 1 ? "s" : ""}</span>
        </div>

        {sales.length === 0 ? (
          <div className="text-center text-gray-400 py-16">
            <Receipt size={32} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No transactions in this period</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Invoice</th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Items</th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Date</th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Total</th>
                  <th className="text-center px-4 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Status</th>
                  {userRole === "OWNER" && (
                    <th className="px-5 py-3" />
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sales.map((s) => (
                  <tr key={s.id} className={`hover:bg-gray-50 transition-colors ${s.isVoided ? "opacity-50" : ""}`}>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-lg">
                        {s.invoiceNumber}
                      </span>
                      {s.customerName && (
                        <p className="text-xs text-gray-400 mt-1">{s.customerName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-0.5">
                        {s.items.map((item, i) => (
                          <p key={i} className="text-xs text-gray-600 truncate max-w-[180px]">
                            {item.productNameSnap}
                            <span className="text-gray-400 ml-1">×{item.quantity}</span>
                          </p>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {fmtTime(s.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-blue-700 tabular-nums">
                      {fmt(s.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {s.isVoided ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-600">
                          Voided
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                          <CheckCircle2 size={10} /> Active
                        </span>
                      )}
                    </td>
                    {userRole === "OWNER" && (
                      <td className="px-5 py-3 text-right">
                        {!s.isVoided && <VoidButton saleId={s.id} />}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
