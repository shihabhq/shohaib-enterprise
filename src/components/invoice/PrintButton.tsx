"use client";

import { useTranslations } from "next-intl";
import { Printer } from "lucide-react";

export default function PrintButton() {
  const t = useTranslations("invoice");
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
    >
      <Printer size={15} />
      {t("printButton")}
    </button>
  );
}
