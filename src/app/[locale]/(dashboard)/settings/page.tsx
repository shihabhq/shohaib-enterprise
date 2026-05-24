import { getTranslations } from "next-intl/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import SettingsForm from "@/components/settings/SettingsForm";
import { Settings } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("settings");

  await requireAuth(locale);

  const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t("title")}</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your shop details and preferences</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
          <div className="p-2 bg-blue-50 rounded-xl">
            <Settings size={14} className="text-blue-600" />
          </div>
          <h2 className="font-semibold text-gray-900">Shop Information</h2>
        </div>
        <div className="p-5">
          <SettingsForm
            initialData={{
              shopName: settings?.shopName ?? "Shohaib Enterprise",
              address: settings?.address ?? null,
              phone: settings?.phone ?? null,
              email: settings?.email ?? null,
              invoicePrefix: settings?.invoicePrefix ?? "INV",
            }}
          />
        </div>
      </div>
    </div>
  );
}
