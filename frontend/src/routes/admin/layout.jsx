import { ClipboardList, LayoutDashboard, Package, PackageX, Settings, Store, Tags, Users } from "lucide-react";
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

export const Component = () => <AreaLayout title="Admin." tabs={TABS} tone="card--inverse" />;
