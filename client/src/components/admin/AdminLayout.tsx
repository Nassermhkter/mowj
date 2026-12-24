import type { UserProfile, UserRole } from "@/lib/firebase/types";
import { CurrencyButton } from "@/components/shop/TopBar";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import {
  Bell,
  Boxes,
  ExternalLink,
  History,
  LayoutDashboard,
  Menu,
  Package,
  PlusCircle,
  Settings,
  Shirt,
  ShoppingBag,
  Tags,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { RoleBadge } from "./ui";

export type AdminSectionId =
  | "overview"
  | "products"
  | "add-product"
  | "categories"
  | "orders"
  | "inventory"
  | "customers"
  | "settings"
  | "team"
  | "logs"
  | "profile";

interface NavItem {
  id: AdminSectionId;
  label: string;
  icon: ReactNode;
  group: "store" | "operations" | "system";
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "نظرة عامة", icon: <LayoutDashboard className="size-4" />, group: "store" },
  { id: "products", label: "المنتجات", icon: <Shirt className="size-4" />, group: "store" },
  { id: "add-product", label: "إضافة منتج", icon: <PlusCircle className="size-4" />, group: "store" },
  { id: "categories", label: "الأقسام", icon: <Tags className="size-4" />, group: "store" },
  { id: "orders", label: "الطلبات", icon: <ShoppingBag className="size-4" />, group: "operations" },
  { id: "inventory", label: "المخزون", icon: <Boxes className="size-4" />, group: "operations" },
  { id: "customers", label: "العملاء", icon: <Users className="size-4" />, group: "operations" },
  { id: "settings", label: "إعدادات المتجر", icon: <Settings className="size-4" />, group: "system" },
  { id: "team", label: "الفريق والصلاحيات", icon: <Package className="size-4" />, group: "system" },
  { id: "logs", label: "سجل النشاطات", icon: <History className="size-4" />, group: "system" },
  { id: "profile", label: "الحساب والأمان", icon: <UserCog className="size-4" />, group: "system" },
];

const GROUP_TITLE: Record<NavItem["group"], string> = {
  store: "الكتالوج",
  operations: "الطلبات والمخزون",
  system: "المتجر والصلاحيات",
};

export function AdminLayout({
  active,
  onSelect,
  profile,
  role,
  storeName,
  pendingOrders,
  canManageCatalog,
  children,
}: {
  active: AdminSectionId;
  onSelect: (id: AdminSectionId) => void;
  profile: UserProfile | null;
  role: UserRole;
  storeName: string;
  pendingOrders: number;
  canManageCatalog: boolean;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navigate = (id: AdminSectionId) => {
    onSelect(id);
    setDrawerOpen(false);
  };

  const renderNav = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
        <button
          type="button"
          onClick={() => navigate("overview")}
          className="flex items-center gap-2.5 text-right"
        >
          <img src={brand.logo.mark} alt="" className="h-8 w-8 object-contain" />
          <div className="min-w-0">
            <div className="truncate font-display text-[17px] font-bold leading-none text-ink">
              {storeName || brand.shortName}
            </div>
            <div className="mt-1 text-[11px] font-medium text-ink-soft">
              لوحة الإدارة
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="grid size-8 place-items-center rounded-full text-ink-soft hover:bg-ink/5 lg:hidden"
          aria-label="إغلاق القائمة"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {(["store", "operations", "system"] as const).map(group => (
          <div key={group}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold text-ink-soft">
              {GROUP_TITLE[group]}
            </div>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter(i => i.group === group).map(item => {
                const isActive = active === item.id;
                const badge = item.id === "orders" && pendingOrders > 0 ? pendingOrders : 0;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-[14px] font-medium transition-colors",
                        isActive
                          ? "bg-ink text-paper shadow-sm"
                          : "text-ink/80 hover:bg-ink/6 hover:text-ink",
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badge > 0 && (
                        <span
                          className={cn(
                            "num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                            isActive ? "bg-paper text-ink" : "bg-rust text-paper",
                          )}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-ink/10 p-4">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-plaster/80 px-3 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-ink">
              {profile?.name || profile?.email?.split("@")[0] || "مشرف"}
            </div>
            <div className="truncate text-[11px] text-ink-soft" dir="ltr">{profile?.email}</div>
          </div>
          <RoleBadge role={role} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-plaster text-ink">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[252px] shrink-0 border-l border-ink/10 bg-paper/90 lg:block">
        {renderNav()}
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]" onClick={() => setDrawerOpen(false)} />
          <aside className="relative mr-auto h-full w-[268px] max-w-[84vw] border-l border-ink/10 bg-paper shadow-2xl">
            {renderNav()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-ink/10 bg-paper/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="grid size-10 place-items-center rounded-xl border border-ink/12 bg-paper text-ink hover:bg-ink/5 lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="size-5" />
            </button>
            <div className="text-[14px] font-semibold text-ink-soft">
              {NAV_ITEMS.find(n => n.id === active)?.label}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <CurrencyButton className="!h-10 !min-h-10 !px-3 !text-[13px] !shadow-none border border-ink/12" />

            <button
              type="button"
              onClick={() => onSelect("orders")}
              title="الطلبات الجديدة"
              className="relative grid size-10 place-items-center rounded-full border border-ink/12 bg-paper text-ink hover:bg-ink/5"
            >
              <Bell className="size-4" />
              {pendingOrders > 0 && (
                <span className="num absolute -top-0.5 -left-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rust px-1 text-[10px] font-semibold text-paper">
                  {pendingOrders}
                </span>
              )}
            </button>

            {canManageCatalog && (
              <button
                type="button"
                onClick={() => onSelect("add-product")}
                className="hidden items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-paper hover:opacity-90 sm:inline-flex"
              >
                <PlusCircle className="size-4" /> إضافة منتج
              </button>
            )}

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3.5 py-2 text-[13px] font-medium text-ink hover:bg-ink/5"
            >
              <span className="hidden sm:inline">عرض المتجر</span>
              <ExternalLink className="size-3.5" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
