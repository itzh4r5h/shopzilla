import { ClipboardList, LayoutDashboard, Package, PackageX, Settings, Store, Tags, Users } from "lucide-react";
import { useLoaderData } from "react-router";
import { productsApi } from "../../api/seller";
import { AreaLayout } from "../../ui/AreaLayout";

const TABS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/applications", label: "Applications", icon: ClipboardList },
  { to: "/admin/sellers", label: "Sellers", icon: Store },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/out-of-stock", label: "Out of stock", icon: PackageX },
  { to: "/admin/categories", label: "Categories", icon: Tags },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

/** Products on the platform, so "Out of stock" shows only when there are any. If the count fails, the tab stays. */
export const loader = async () => ({
  productCount: await productsApi("admin").stats().then((r) => r.data.products.total).catch(() => null),
});

export const Component = () => {
  const { productCount } = useLoaderData();
  const tabs = productCount === 0 ? TABS.filter((t) => t.to !== "/admin/out-of-stock") : TABS;
  return <AreaLayout title="Admin." tabs={tabs} tone="card--inverse" />;
};
