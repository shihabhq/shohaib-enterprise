"use client";

import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Camera, AlertCircle, Save, X, Package } from "lucide-react";

const productSchema = z.object({
  name: z.string().min(1, "required"),
  sku: z.string().optional(),
  purchaseCost: z
    .string()
    .min(1, "required")
    .regex(/^\d+(\.\d{1,2})?$/, "Must be a valid number"),
  sellingPrice: z
    .string()
    .min(1, "required")
    .regex(/^\d+(\.\d{1,2})?$/, "Must be a valid number"),
  stock: z.number().int().min(0),
  lowStockAlert: z.string().optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

interface ProductFormProps {
  locale: string;
  initialData?: {
    id: string;
    name: string;
    sku: string | null;
    purchaseCost: string;
    sellingPrice: string;
    stock: number;
    lowStockAlert: number | null;
    category: string | null;
    brand: string | null;
    description: string | null;
    imageUrl: string | null;
  };
}

export default function ProductForm({ locale, initialData }: ProductFormProps) {
  const t = useTranslations("products");
  const router = useRouter();
  const [imageUrl, setImageUrl] = useState<string | null>(initialData?.imageUrl ?? null);
  const [imageUploading, setImageUploading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEdit = !!initialData;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: initialData?.name ?? "",
      sku: initialData?.sku ?? "",
      purchaseCost: initialData?.purchaseCost ?? "",
      sellingPrice: initialData?.sellingPrice ?? "",
      stock: initialData?.stock ?? 0,
      lowStockAlert: initialData?.lowStockAlert != null ? String(initialData.lowStockAlert) : "",
      category: initialData?.category ?? "",
      brand: initialData?.brand ?? "",
      description: initialData?.description ?? "",
    },
  });

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageUploading(true);
    try {
      const { default: imageCompression } = await import("browser-image-compression");
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.3,
        maxWidthOrHeight: 1024,
        useWebWorker: true,
      });

      const webpBlob = await new Promise<Blob>((resolve, reject) => {
        const img = new window.Image();
        const objectUrl = URL.createObjectURL(compressed);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          canvas.getContext("2d")!.drawImage(img, 0, 0);
          canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("WebP conversion failed"))),
            "image/webp",
            0.85
          );
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Image load failed"));
        };
        img.src = objectUrl;
      });

      const baseName = file.name.replace(/\.[^.]+$/, "");
      const signedRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: `${baseName}.webp`, contentType: "image/webp" }),
      });

      if (!signedRes.ok) throw new Error("Failed to get upload URL");

      const { signedUrl, publicUrl } = await signedRes.json();

      await fetch(signedUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: webpBlob,
      });

      setImageUrl(publicUrl);
    } catch {
      setSubmitError("Image upload failed. You can still save without an image.");
    } finally {
      setImageUploading(false);
    }
  }

  async function onSubmit(data: ProductFormData) {
    setSubmitError(null);

    const payload = {
      ...data,
      lowStockAlert: data.lowStockAlert && data.lowStockAlert !== "" ? parseInt(data.lowStockAlert) : null,
      category: data.category || null,
      brand: data.brand || null,
      description: data.description || null,
      sku: data.sku || undefined,
      imageUrl: imageUrl || null,
    };

    const url = isEdit ? `/api/products/${initialData!.id}` : "/api/products";
    const method = isEdit ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setSubmitError(err.error ?? "Something went wrong. Please try again.");
      return;
    }

    router.push(`/${locale}/products`);
    router.refresh();
  }

  const inputClass =
    "w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 focus:bg-white";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1.5";
  const errorClass = "text-xs text-red-600 mt-1.5 flex items-center gap-1";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 max-w-xl">
      {/* Image */}
      <div>
        <label className={labelClass}>{t("image")}</label>
        <p className="text-xs text-gray-400 mb-2">{t("imageHint")}</p>
        <div className="flex items-center gap-4">
          {/* Preview */}
          <div
            className="w-20 h-20 rounded-2xl border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center bg-gray-50 shrink-0 cursor-pointer hover:border-blue-400 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            {imageUrl ? (
              <div className="relative w-full h-full">
                <Image src={imageUrl} alt="Product" fill className="object-cover" />
              </div>
            ) : (
              <Package size={24} className="text-gray-300" />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={imageUploading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors font-medium text-gray-700"
            >
              <Camera size={14} />
              {imageUploading ? "Uploading…" : imageUrl ? "Change image" : "Add image"}
            </button>
            {imageUrl && (
              <button
                type="button"
                onClick={() => setImageUrl(null)}
                className="inline-flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
              >
                <X size={11} /> Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Name */}
      <div>
        <label htmlFor="name" className={labelClass}>
          {t("name")} <span className="text-red-500">*</span>
        </label>
        <input id="name" {...register("name")} className={inputClass} placeholder="e.g. Samsung Galaxy A54" />
        {errors.name && (
          <p className={errorClass}>
            <AlertCircle size={11} /> {t("name")} is required
          </p>
        )}
      </div>

      {/* SKU */}
      <div>
        <label htmlFor="sku" className={labelClass}>
          {t("sku")}
        </label>
        <p className="text-xs text-gray-400 mb-1.5">{t("skuHint")}</p>
        <input
          id="sku"
          {...register("sku")}
          className={`${inputClass} font-mono`}
          placeholder="e.g. SAM-A54-001"
        />
      </div>

      {/* Prices */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="purchaseCost" className={labelClass}>
            {t("purchaseCost")} (৳) <span className="text-red-500">*</span>
          </label>
          <input
            id="purchaseCost"
            {...register("purchaseCost")}
            className={inputClass}
            inputMode="decimal"
            placeholder="0.00"
          />
          {errors.purchaseCost && (
            <p className={errorClass}>
              <AlertCircle size={11} /> {errors.purchaseCost.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="sellingPrice" className={labelClass}>
            {t("sellingPrice")} (৳) <span className="text-red-500">*</span>
          </label>
          <input
            id="sellingPrice"
            {...register("sellingPrice")}
            className={inputClass}
            inputMode="decimal"
            placeholder="0.00"
          />
          {errors.sellingPrice && (
            <p className={errorClass}>
              <AlertCircle size={11} /> {errors.sellingPrice.message}
            </p>
          )}
        </div>
      </div>

      {/* Stock */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="stock" className={labelClass}>
            {t("stock")} <span className="text-red-500">*</span>
          </label>
          <input
            id="stock"
            type="number"
            min={0}
            {...register("stock", { valueAsNumber: true })}
            className={inputClass}
            inputMode="numeric"
          />
          {errors.stock && (
            <p className={errorClass}>
              <AlertCircle size={11} /> {errors.stock.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="lowStockAlert" className={labelClass}>
            {t("lowStockAlert")}
          </label>
          <p className="text-xs text-gray-400 mb-1.5">{t("lowStockAlertHint")}</p>
          <input
            id="lowStockAlert"
            type="number"
            min={0}
            {...register("lowStockAlert")}
            className={inputClass}
            inputMode="numeric"
          />
        </div>
      </div>

      {/* Brand / Category */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="brand" className={labelClass}>
            {t("brand")}
          </label>
          <input id="brand" {...register("brand")} className={inputClass} placeholder="e.g. Samsung" />
        </div>
        <div>
          <label htmlFor="category" className={labelClass}>
            {t("category")}
          </label>
          <input id="category" {...register("category")} className={inputClass} placeholder="e.g. Smartphones" />
        </div>
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className={labelClass}>
          {t("description")}
        </label>
        <textarea
          id="description"
          {...register("description")}
          rows={3}
          className={inputClass}
          placeholder="Optional product notes…"
        />
      </div>

      {submitError && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2.5 rounded-xl">
          <AlertCircle size={14} className="shrink-0" />
          {submitError}
        </div>
      )}

      <div className="flex gap-3 pt-1">
        <button
          type="submit"
          disabled={isSubmitting || imageUploading}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white font-semibold text-sm rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Save size={15} />
          {isSubmitting
            ? isEdit ? "Saving…" : "Adding…"
            : isEdit ? "Save Changes" : t("new")}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 px-5 py-2.5 border border-gray-200 text-gray-700 font-semibold text-sm rounded-xl hover:bg-gray-50 transition-colors"
        >
          <X size={15} />
          Cancel
        </button>
      </div>
    </form>
  );
}
