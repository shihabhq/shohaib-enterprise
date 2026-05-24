import { requireAuth } from "@/lib/auth";
import POSScreen from "@/components/sales/POSScreen";

export const dynamic = "force-dynamic";

export default async function NewSalePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAuth(locale);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">New Sale</h1>
        <p className="text-sm text-gray-500 mt-1">Search products and build your cart</p>
      </div>
      <POSScreen locale={locale} />
    </div>
  );
}
