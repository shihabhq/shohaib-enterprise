"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { CheckCircle, AlertCircle, Save } from "lucide-react";

const settingsSchema = z.object({
  shopName: z.string().min(1, "Shop name is required"),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  invoicePrefix: z
    .string()
    .min(1)
    .max(10)
    .regex(/^[A-Z0-9]+$/, "Only uppercase letters and digits"),
});

type SettingsFormData = z.infer<typeof settingsSchema>;

interface SettingsFormProps {
  initialData: {
    shopName: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    invoicePrefix: string;
  };
}

export default function SettingsForm({ initialData }: SettingsFormProps) {
  const t = useTranslations("settings");
  const [success, setSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      shopName: initialData.shopName,
      address: initialData.address ?? "",
      phone: initialData.phone ?? "",
      email: initialData.email ?? "",
      invoicePrefix: initialData.invoicePrefix,
    },
  });

  async function onSubmit(data: SettingsFormData) {
    setSuccess(false);
    setServerError(null);

    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        address: data.address || null,
        phone: data.phone || null,
        email: data.email || null,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setServerError(err.error ?? t("saveError"));
      return;
    }

    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  }

  const inputClass =
    "w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 focus:bg-white";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1.5";
  const errorClass = "text-xs text-red-600 mt-1.5 flex items-center gap-1";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 max-w-lg">
      <div>
        <label htmlFor="shopName" className={labelClass}>
          {t("shopName")} <span className="text-red-500">*</span>
        </label>
        <input id="shopName" {...register("shopName")} className={inputClass} />
        {errors.shopName && (
          <p className={errorClass}>
            <AlertCircle size={11} /> {errors.shopName.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="address" className={labelClass}>
          {t("address")}
        </label>
        <textarea
          id="address"
          {...register("address")}
          rows={2}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="phone" className={labelClass}>
            {t("phone")}
          </label>
          <input
            id="phone"
            type="tel"
            {...register("phone")}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="email" className={labelClass}>
            {t("email")}
          </label>
          <input
            id="email"
            type="email"
            {...register("email")}
            className={inputClass}
          />
          {errors.email && (
            <p className={errorClass}>
              <AlertCircle size={11} /> {errors.email.message}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="invoicePrefix" className={labelClass}>
          {t("invoicePrefix")}
        </label>
        <p className="text-xs text-gray-400 mb-1.5">{t("invoicePrefixHint")}</p>
        <input
          id="invoicePrefix"
          {...register("invoicePrefix")}
          className={`${inputClass} uppercase font-mono`}
          style={{ textTransform: "uppercase" }}
          onInput={(e) => {
            const el = e.target as HTMLInputElement;
            el.value = el.value.toUpperCase();
          }}
        />
        {errors.invoicePrefix && (
          <p className={errorClass}>
            <AlertCircle size={11} /> {errors.invoicePrefix.message}
          </p>
        )}
      </div>

      {serverError && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2.5 rounded-xl">
          <AlertCircle size={14} className="shrink-0" />
          {serverError}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-100 px-3 py-2.5 rounded-xl">
          <CheckCircle size={14} className="shrink-0" />
          {t("saveSuccess")}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white font-semibold text-sm rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors"
      >
        <Save size={15} />
        {isSubmitting ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
