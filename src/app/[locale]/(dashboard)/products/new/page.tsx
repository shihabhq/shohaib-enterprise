import { getTranslations } from "next-intl/server";
import { requireAuth } from "@/lib/auth";
import ProductForm from "@/components/products/ProductForm";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function NewProductPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("products");

  await requireAuth(locale);

  return (
    <div className="space-y-5 max-w-xl">
      <div className="flex items-center gap-3">
        <Link
          href={`/${locale}/products`}
          className="p-2 rounded-xl bg-white border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-colors shadow-sm"
          aria-label="Back"
        >
          <ArrowLeft size={16} />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">{t("new")}</h1>
          <p className="text-sm text-gray-500">{t("title")}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <ProductForm locale={locale} />
      </div>
    </div>
  );
}
