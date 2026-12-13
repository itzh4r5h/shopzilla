import { ChartColumn, LayoutDashboard, Package, PackageX, Truck } from "lucide-react";
import { AreaLayout } from "../../ui/AreaLayout";
import { useUser } from "../../router/useUser";

const TABS = [
  { to: "/seller", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/seller/products", label: "Products", icon: Package },
  { to: "/seller/out-of-stock", label: "Out of stock", icon: PackageX },
  { to: "/seller/orders", label: "Orders", icon: Truck },
  { to: "/seller/earnings", label: "Earnings", icon: ChartColumn },
];

// /seller/earnings is for sellers only (api-guide §9); admins see platform earnings in /admin.
export const Component = () => {
  const user = useUser();
  const tabs = user?.role === "seller" ? TABS : TABS.filter((t) => t.to !== "/seller/earnings");
  return <AreaLayout title="Seller hub." tabs={tabs} />;
};
