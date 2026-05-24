"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, AlertTriangle, X } from "lucide-react";

interface VoidSaleButtonProps {
  saleId: string;
  locale: string;
}

export default function VoidSaleButton({ saleId, locale }: VoidSaleButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleVoid() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/sales/${saleId}/void`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to void sale");
        setConfirming(false);
        return;
      }
      router.push(`/${locale}/history`);
      router.refresh();
    } catch {
      setError("Failed to void sale");
    } finally {
      setLoading(false);
    }
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          <AlertTriangle size={14} className="text-red-600 shrink-0" />
          <span className="text-sm text-red-700 font-medium">Void this sale?</span>
        </div>
        <button
          onClick={handleVoid}
          disabled={loading}
          className="px-4 py-2.5 bg-red-600 text-white text-sm font-semibold rounded-xl hover:bg-red-700 disabled:opacity-50 transition-colors"
        >
          {loading ? "Voiding…" : "Yes, void"}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="p-2.5 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-colors"
          aria-label="Cancel"
        >
          <X size={15} />
        </button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="inline-flex items-center gap-2 px-4 py-2.5 border border-red-200 text-red-600 text-sm font-semibold rounded-xl hover:bg-red-50 transition-colors"
    >
      <Trash2 size={15} />
      Void Sale
    </button>
  );
}
