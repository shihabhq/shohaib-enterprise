"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X, Package, ShoppingCart, User, Phone, FileText, CheckCircle, AlertCircle } from "lucide-react";

interface Product {
  id: string;
  name: string;
  sku: string | null;
  brand: string | null;
  sellingPrice: string;
  purchaseCost: string;
  stock: number;
  imageUrl: string | null;
}

interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: string;
}

interface POSScreenProps {
  locale: string;
}

export default function POSScreen({ locale }: POSScreenProps) {
  const t = useTranslations("sales");
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasInteracted = useRef(false);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        searchRef.current &&
        !searchRef.current.contains(e.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowSearch(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const searchProducts = useCallback(async (q: string) => {
    setSearching(true);
    try {
      const url = q.trim()
        ? `/api/products?q=${encodeURIComponent(q)}&limit=10`
        : `/api/products?limit=10`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setResults(data);
        setShowSearch(true);
      }
    } finally {
      setSearching(false);
    }
  }, []);

  // Debounced search — only after the user has focused the input at least once
  useEffect(() => {
    if (!hasInteracted.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchProducts(query), 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, searchProducts]);

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.findIndex((i) => i.product.id === product.id);
      if (existing >= 0) {
        const updated = [...prev];
        const item = updated[existing];
        if (item.quantity < product.stock) {
          updated[existing] = { ...item, quantity: item.quantity + 1 };
        }
        return updated;
      }
      if (product.stock === 0) return prev;
      return [...prev, { product, quantity: 1, unitPrice: product.sellingPrice }];
    });
    setQuery("");
    setShowSearch(false);
  }

  function removeFromCart(productId: string) {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }

  function updateQuantity(productId: string, qty: number) {
    setCart((prev) =>
      prev.map((i) => {
        if (i.product.id !== productId) return i;
        const capped = Math.min(Math.max(1, qty), i.product.stock);
        return { ...i, quantity: capped };
      })
    );
  }

  function updatePrice(productId: string, price: string) {
    setCart((prev) =>
      prev.map((i) =>
        i.product.id !== productId ? i : { ...i, unitPrice: price }
      )
    );
  }

  const grandTotal = cart.reduce(
    (sum, item) => sum + parseFloat(item.unitPrice || "0") * item.quantity,
    0
  );

  async function completeSale() {
    if (cart.length === 0) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
            unitPrice: parseFloat(i.unitPrice || "0").toFixed(2),
          })),
          discount: "0.00",
          customerName: customerName || null,
          customerPhone: customerPhone || null,
          notes: notes || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? t("saleError"));
        return;
      }

      router.push(`/${locale}/sales/${data.id}/invoice`);
    } catch {
      setError(t("saleError"));
    } finally {
      setSubmitting(false);
    }
  }

  const fmt = (n: number) =>
    `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Left: search + cart */}
      <div className="lg:col-span-2 space-y-4">
        {/* Product search */}
        <div className="relative">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => { hasInteracted.current = true; searchProducts(query); }}
              placeholder={t("searchProduct")}
              className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-2xl shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-all"
              autoComplete="off"
            />
            {searching && (
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2">
                <svg className="animate-spin h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
              </span>
            )}
          </div>

          {showSearch && results.length > 0 && (
            <div
              ref={dropdownRef}
              className="absolute z-20 mt-2 w-full bg-white border border-gray-100 rounded-2xl shadow-xl max-h-72 overflow-y-auto"
            >
              {results.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  disabled={p.stock === 0}
                  className="w-full text-left px-4 py-3 hover:bg-blue-50 flex justify-between items-center border-b border-gray-50 last:border-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors first:rounded-t-2xl last:rounded-b-2xl"
                >
                  <div className="flex items-center gap-3">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="w-9 h-9 rounded-xl object-cover border border-gray-100 shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                        <Package size={14} className="text-gray-400" />
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-sm text-gray-900">{p.name}</p>
                      <p className="text-xs text-gray-400">
                        {p.sku && <span className="mr-2">{p.sku}</span>}
                        {p.brand && <span>{p.brand}</span>}
                        {p.stock === 0 && <span className="text-red-500 ml-1">· Out of stock</span>}
                      </p>
                    </div>
                  </div>
                  <div className="text-right ml-4 shrink-0">
                    <p className="font-bold text-blue-700 text-sm">{fmt(parseFloat(p.sellingPrice))}</p>
                    <p className="text-xs text-gray-400">Stock: {p.stock}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {showSearch && results.length === 0 && !searching && query.trim() && (
            <div className="absolute z-20 mt-2 w-full bg-white border border-gray-100 rounded-2xl shadow-xl px-4 py-4 text-sm text-gray-400 text-center">
              No products found for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>

        {/* Cart */}
        {cart.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-14 text-center text-gray-400 space-y-2">
            <ShoppingCart size={32} className="mx-auto opacity-30" />
            <p className="text-sm">{t("emptyCart")}</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {/* Mobile: stacked cards */}
            <div className="md:hidden divide-y divide-gray-50">
              {cart.map((item) => (
                <div key={item.product.id} className="p-4 space-y-3">
                  {/* Product row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.product.imageUrl ? (
                        <img src={item.product.imageUrl} alt={item.product.name} className="w-9 h-9 rounded-xl object-cover border border-gray-100 shrink-0" />
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                          <Package size={13} className="text-gray-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-gray-900 truncate">{item.product.name}</p>
                        <p className="text-xs text-gray-400">Stock: {item.product.stock}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id)}
                      className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                      aria-label="Remove"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  {/* Inputs row */}
                  <div className="flex items-end gap-3">
                    <div className="w-20 shrink-0">
                      <label className="block text-xs text-gray-400 mb-1">Qty</label>
                      <input
                        type="number"
                        min={1}
                        max={item.product.stock}
                        value={item.quantity}
                        onChange={(e) => updateQuantity(item.product.id, parseInt(e.target.value) || 1)}
                        className="w-full px-2 py-2 border border-gray-200 rounded-xl text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        inputMode="numeric"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-xs text-gray-400 mb-1">Sale Price (৳)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.unitPrice}
                        onChange={(e) => updatePrice(item.product.id, e.target.value)}
                        className="w-full px-3 py-2 border border-blue-300 rounded-xl text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50 font-bold text-blue-800"
                      />
                    </div>
                    <div className="text-right shrink-0 pb-2">
                      <p className="text-xs text-gray-400 mb-0.5">Total</p>
                      <p className="font-bold text-gray-900 text-sm">
                        {fmt(parseFloat(item.unitPrice || "0") * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop: table */}
            <table className="hidden md:table w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide">Product</th>
                  <th className="text-center px-3 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide" style={{width: "90px"}}>Qty</th>
                  <th className="text-center px-3 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide" style={{width: "140px"}}>Sale Price (৳)</th>
                  <th className="text-right px-5 py-3 text-gray-400 font-medium text-xs uppercase tracking-wide" style={{width: "120px"}}>Total</th>
                  <th style={{width: "40px"}} />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {cart.map((item) => (
                  <tr key={item.product.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {item.product.imageUrl ? (
                          <img src={item.product.imageUrl} alt={item.product.name} className="w-9 h-9 rounded-xl object-cover border border-gray-100 shrink-0" />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                            <Package size={13} className="text-gray-400" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-gray-900">{item.product.name}</p>
                          <p className="text-xs text-gray-400">
                            {item.product.sku && <span className="mr-2">{item.product.sku}</span>}
                            <span>Stock: {item.product.stock}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        min={1}
                        max={item.product.stock}
                        value={item.quantity}
                        onChange={(e) => updateQuantity(item.product.id, parseInt(e.target.value) || 1)}
                        className="w-full px-2 py-2 border border-gray-200 rounded-xl text-center text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        inputMode="numeric"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.unitPrice}
                        onChange={(e) => updatePrice(item.product.id, e.target.value)}
                        className="w-full px-3 py-2 border border-blue-300 rounded-xl text-right text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-blue-50 font-bold text-blue-800"
                      />
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-gray-900 tabular-nums">
                      {fmt(parseFloat(item.unitPrice || "0") * item.quantity)}
                    </td>
                    <td className="px-2 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors mx-auto block"
                        aria-label="Remove"
                      >
                        <X size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Right: summary + checkout */}
      <div className="space-y-4">
        {/* Customer info */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
          <h2 className="font-semibold text-sm text-gray-700">Customer (optional)</h2>
          <div>
            <label className="flex items-center gap-1.5 text-xs text-gray-500 font-medium mb-1.5">
              <User size={11} /> {t("customerName")}
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 focus:bg-white transition-all"
              placeholder="Customer name"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs text-gray-500 font-medium mb-1.5">
              <Phone size={11} /> {t("customerPhone")}
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 focus:bg-white transition-all"
              placeholder="+880 ..."
              inputMode="tel"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs text-gray-500 font-medium mb-1.5">
              <FileText size={11} /> {t("notes")}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 focus:bg-white transition-all resize-none"
              placeholder="Optional note…"
            />
          </div>
        </div>

        {/* Order summary */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
          <h2 className="font-semibold text-sm text-gray-700">Order Summary</h2>

          <div className="space-y-2 text-sm">
            {cart.map((item) => (
              <div key={item.product.id} className="flex justify-between text-gray-600">
                <span className="truncate max-w-[140px]">{item.product.name} ×{item.quantity}</span>
                <span className="font-medium shrink-0 ml-2">
                  {fmt(parseFloat(item.unitPrice || "0") * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {cart.length > 0 && (
            <div className="flex justify-between border-t border-gray-100 pt-3">
              <span className="font-bold text-gray-900">{t("grandTotal")}</span>
              <span className="font-bold text-blue-700 text-xl tabular-nums">
                {fmt(grandTotal)}
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2.5 rounded-xl">
            <AlertCircle size={14} className="shrink-0" />
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={completeSale}
          disabled={cart.length === 0 || submitting}
          className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-base flex items-center justify-center gap-2 shadow-sm"
        >
          {submitting ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              {t("completing")}
            </>
          ) : (
            <>
              <CheckCircle size={18} />
              {t("completeSale")}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
