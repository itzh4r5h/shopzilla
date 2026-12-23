import { ChartColumn, LayoutDashboard, Package, PackageX, Truck } from "lucide-react";
import { useLoaderData } from "react-router";
import { productsApi } from "../../api/seller";
import { AreaLayout } from "../../ui/AreaLayout";
import { useResolved } from "../../hooks/useResolved";
import { useUser } from "../../router/useUser";

const TABS = [
  { to: "/seller", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/seller/products", label: "Products", icon: Package },
  { to: "/seller/out-of-stock", label: "Out of stock", icon: PackageX },
  { to: "/seller/orders", label: "Orders", icon: Truck },
  { to: "/seller/earnings", label: "Earnings", icon: ChartColumn },
];

/**
 * How many products the shop has, so "Out of stock" shows only when there is
 * something to run out. Reruns after every write (actions revalidate it).
 * If the count fails to load, the tab stays.
 */
export const loader = () => ({
  // Not awaited: the hub opens at once and the tab hides when the count arrives.
  productCount: productsApi("seller").stats().then((r) => r.data.products.total).catch(() => null),
});

// /seller/earnings is for sellers only (api-guide §9); admins see platform earnings in /admin.
export const Component = () => {
  const user = useUser();
  const productCount = useResolved(useLoaderData().productCount);
  const tabs = TABS.filter(
    (t) => !(t.to === "/seller/earnings" && user?.role !== "seller") && !(t.to === "/seller/out-of-stock" && productCount === 0)
  );
  return <AreaLayout title="Seller hub." tabs={tabs} />;
};
