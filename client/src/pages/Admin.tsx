import { ActivityLogsSection } from "@/components/admin/ActivityLogsSection";
import { AdminLayout, type AdminSectionId } from "@/components/admin/AdminLayout";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { CategoriesSection } from "@/components/admin/CategoriesSection";
import { CustomersSection } from "@/components/admin/CustomersSection";
import { InventorySection } from "@/components/admin/InventorySection";
import { OrdersSection } from "@/components/admin/OrdersSection";
import { OverviewSection } from "@/components/admin/OverviewSection";
import { ProductFormSection } from "@/components/admin/ProductFormSection";
import { ProductsSection } from "@/components/admin/ProductsSection";
import { ProfileSection } from "@/components/admin/ProfileSection";
import { SettingsSection } from "@/components/admin/SettingsSection";
import { TeamSection } from "@/components/admin/TeamSection";
import { useStoreSettings } from "@/lib/catalog";
import { useFirebaseAuth } from "@/lib/firebase/auth";
import {
  subscribeActivityLogs,
  subscribeAllProducts,
  subscribeInvites,
  subscribeOrders,
  subscribeTeam,
  type Actor,
} from "@/lib/firebase/services";
import type {
  ActivityLog,
  CategoryId,
  Order,
  Product,
  TeamInvite,
  UserProfile,
  UserRole,
} from "@/lib/firebase/types";
import { OPEN_STATUSES } from "@/lib/orders";
import { brand } from "@shared/brand.config";
import { useEffect, useMemo, useState } from "react";

export default function Admin() {
  const {
    firebaseUser,
    profile,
    authReady,
    isStaff,
    isOwner,
    canManageCatalog,
    canManageOrders,
    canManageSettings,
  } = useFirebaseAuth();
  const { settings } = useStoreSettings();

  const [section, setSection] = useState<AdminSectionId>("overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [teamUsers, setTeamUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [defaultProductCategory, setDefaultProductCategory] = useState<CategoryId>("jackets");
  const [productsInitialCategory, setProductsInitialCategory] = useState<CategoryId | "all">("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    document.title = `لوحة الإدارة · ${settings.storeName || brand.name}`;
  }, [settings.storeName]);

  // Attach protected Firestore listeners ONLY once verified as active staff
  useEffect(() => {
    if (!authReady || !isStaff) return;

    const unsubs = [
      subscribeAllProducts(
        list => setProducts(list),
        err => console.warn("[Admin] products listener:", err),
      ),
      subscribeOrders(
        list => setOrders(list),
        err => console.warn("[Admin] orders listener:", err),
      ),
      subscribeActivityLogs(
        list => setLogs(list),
        err => console.warn("[Admin] logs listener:", err),
      ),
    ];

    if (isOwner) {
      unsubs.push(
        subscribeTeam(
          list => setTeamUsers(list),
          err => console.warn("[Admin] team listener:", err),
        ),
        subscribeInvites(
          list => setInvites(list),
          err => console.warn("[Admin] invites listener:", err),
        ),
      );
    }

    return () => {
      unsubs.forEach(u => u());
    };
  }, [authReady, isStaff, isOwner]);

  const role: UserRole = isOwner ? "owner" : (profile?.role ?? "viewer");

  const actor = useMemo<Actor>(
    () => ({
      uid: firebaseUser?.uid ?? "unknown",
      name: profile?.name || firebaseUser?.displayName || firebaseUser?.email?.split("@")[0] || "موظف",
    }),
    [firebaseUser, profile],
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter(o => OPEN_STATUSES.includes(o.status)).length,
    [orders],
  );

  if (!authReady || !isStaff || !firebaseUser) {
    return <AdminLogin />;
  }

  const goSection = (id: AdminSectionId) => {
    if (id === "add-product") {
      setEditingProduct(null);
    }
    if (id !== "products") {
      setProductsInitialCategory("all");
    }
    setSection(id);
  };

  const openAddProduct = (category?: CategoryId) => {
    setEditingProduct(null);
    setDefaultProductCategory(category ?? "jackets");
    setSection("add-product");
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setDefaultProductCategory(product.category);
    setSection("add-product");
  };

  const openOrderDetail = (order: Order) => {
    setSelectedOrder(order);
    setSection("orders");
  };

  const browseCategory = (cat: CategoryId) => {
    setProductsInitialCategory(cat);
    setSection("products");
  };

  return (
    <AdminLayout
      active={section}
      onSelect={goSection}
      profile={profile}
      role={role}
      storeName={settings.storeName || brand.shortName}
      pendingOrders={pendingOrdersCount}
      canManageCatalog={canManageCatalog}
    >
      {section === "overview" && (
        <OverviewSection
          products={products}
          orders={orders}
          currency={settings.currency || "YER"}
          canManageCatalog={canManageCatalog}
          actor={actor}
          onNavigate={goSection}
          onOpenOrder={openOrderDetail}
          onEditProduct={openEditProduct}
        />
      )}

      {section === "products" && (
        <ProductsSection
          key={productsInitialCategory}
          products={products}
          currency={settings.currency || "YER"}
          initialCategory={productsInitialCategory}
          canManageCatalog={canManageCatalog}
          actor={actor}
          onAdd={openAddProduct}
          onEdit={openEditProduct}
        />
      )}

      {section === "add-product" && (
        <ProductFormSection
          key={editingProduct?.id ?? `new-${defaultProductCategory}`}
          editing={editingProduct}
          defaultCategory={defaultProductCategory}
          currency={settings.currency || "YER"}
          actor={actor}
          onSaved={() => {
            setEditingProduct(null);
            setSection("products");
          }}
          onCancel={() => {
            setEditingProduct(null);
            setSection("products");
          }}
        />
      )}

      {section === "categories" && (
        <CategoriesSection
          products={products}
          currency={settings.currency || "YER"}
          canManageCatalog={canManageCatalog}
          onBrowseCategory={browseCategory}
          onAddInCategory={openAddProduct}
        />
      )}

      {section === "orders" && (
        <OrdersSection
          orders={orders}
          currency={settings.currency || "YER"}
          canManageOrders={canManageOrders}
          actor={actor}
          selectedOrder={selectedOrder}
          onSelectOrder={setSelectedOrder}
        />
      )}

      {section === "inventory" && (
        <InventorySection
          products={products}
          currency={settings.currency || "YER"}
          canManageCatalog={canManageCatalog}
          actor={actor}
        />
      )}

      {section === "customers" && (
        <CustomersSection
          orders={orders}
          currency={settings.currency || "YER"}
          onOpenOrder={openOrderDetail}
        />
      )}

      {section === "settings" && (
        <SettingsSection
          settings={settings}
          canManageSettings={canManageSettings}
          actor={actor}
        />
      )}

      {section === "team" && (
        <TeamSection
          users={teamUsers}
          invites={invites}
          currentUid={firebaseUser.uid}
          isOwner={isOwner}
          actor={actor}
        />
      )}

      {section === "logs" && <ActivityLogsSection logs={logs} />}

      {section === "profile" && <ProfileSection role={role} />}
    </AdminLayout>
  );
}
