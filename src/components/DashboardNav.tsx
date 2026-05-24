"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  ShoppingCart,
  Package,
  ClipboardList,
  BarChart2,
  Settings,
  Globe,
  Menu,
  X,
} from "lucide-react";
import { Role } from "../../generated/prisma";

interface DashboardNavProps {
  locale: string;
  userRole: Role;
}

export default function DashboardNav({ locale, userRole: _userRole }: DashboardNavProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const navItems = [
    { href: `/${locale}/sales/new`, label: t("sales"), icon: ShoppingCart },
    { href: `/${locale}/products`, label: t("products"), icon: Package },
    { href: `/${locale}/history`, label: t("history"), icon: ClipboardList },
    { href: `/${locale}/reports`, label: t("reports"), icon: BarChart2 },
    { href: `/${locale}/settings`, label: t("settings"), icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === `/${locale}/reports`) return pathname.includes("/reports");
    if (href === `/${locale}/sales/new`) return pathname === `/${locale}/sales/new`;
    return pathname.startsWith(href);
  };

  return (
    <>
      <nav className="bg-white border-b border-gray-100 sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="flex items-center justify-between h-14">
            {/* Brand */}
            <Link
              href={`/${locale}/sales/new`}
              className="flex items-center gap-2 font-bold text-base text-blue-700 shrink-0"
            >
              <span className="bg-blue-600 text-white rounded-lg w-7 h-7 flex items-center justify-center text-xs font-black">
                SE
              </span>
              <span className="hidden sm:block text-sm">Shohaib Enterprise</span>
            </Link>

            {/* Desktop nav */}
            <div className="hidden md:flex items-center gap-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                    }`}
                  >
                    <Icon size={14} />
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {/* Right side: locale + hamburger */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                <Globe size={12} className="text-gray-300" />
                <Link
                  href={`/en${pathname.replace(`/${locale}`, "")}`}
                  className={`text-xs px-1.5 py-1 rounded-md font-medium transition-colors ${
                    locale === "en" ? "bg-blue-100 text-blue-700" : "text-gray-400 hover:text-gray-700"
                  }`}
                >
                  EN
                </Link>
                <Link
                  href={`/bn${pathname.replace(`/${locale}`, "")}`}
                  className={`text-xs px-1.5 py-1 rounded-md font-medium transition-colors ${
                    locale === "bn" ? "bg-blue-100 text-blue-700" : "text-gray-400 hover:text-gray-700"
                  }`}
                >
                  বাং
                </Link>
              </div>

              {/* Hamburger — mobile only */}
              <button
                className="md:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100 transition-colors"
                onClick={() => setOpen((v) => !v)}
                aria-label="Toggle menu"
              >
                {open ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile drawer overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/20 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <div
        className={`fixed top-0 right-0 h-full w-64 bg-white z-50 shadow-2xl md:hidden flex flex-col transition-transform duration-200 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <span className="font-bold text-gray-900 text-sm">Menu</span>
          <button
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-xl text-gray-400 hover:bg-gray-100 transition-colors"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Drawer nav items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                }`}
              >
                <Icon size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Locale switcher at bottom */}
        <div className="px-5 py-4 border-t border-gray-100">
          <p className="text-xs text-gray-400 mb-2 font-medium">Language</p>
          <div className="flex gap-2">
            <Link
              href={`/en${pathname.replace(`/${locale}`, "")}`}
              onClick={() => setOpen(false)}
              className={`flex-1 text-center text-sm py-2 rounded-xl font-medium transition-colors ${
                locale === "en" ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              English
            </Link>
            <Link
              href={`/bn${pathname.replace(`/${locale}`, "")}`}
              onClick={() => setOpen(false)}
              className={`flex-1 text-center text-sm py-2 rounded-xl font-medium transition-colors ${
                locale === "bn" ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              বাংলা
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
