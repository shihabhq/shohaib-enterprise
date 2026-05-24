"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, AlertTriangle, X } from "lucide-react";

export default function DeleteProductButton({ productId }: { productId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to delete product");
        setConfirming(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Failed to delete product");
    } finally {
      setLoading(false);
    }
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 flex-wrap justify-end">
        <span className="text-xs text-red-600 font-medium flex items-center gap-1">
          <AlertTriangle size={12} /> Delete?
        </span>
        <button
          onClick={handleDelete}
          disabled={loading}
          className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
        >
          {loading ? "Deleting…" : "Yes"}
        </button>
        <button
          onClick={() => { setConfirming(false); setError(null); }}
          className="p-1.5 border border-gray-200 rounded-lg text-gray-400 hover:bg-gray-50 transition-colors"
          aria-label="Cancel"
        >
          <X size={13} />
        </button>
        {error && <span className="text-xs text-red-600 w-full text-right">{error}</span>}
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="p-2.5 bg-gray-50 rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors shrink-0"
      aria-label="Delete product"
      title="Delete product"
    >
      <Trash2 size={15} />
    </button>
  );
}
