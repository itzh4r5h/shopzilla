import { Form, Link, useLoaderData, useSearchParams } from "react-router";
import { ChevronRight, Search, Store } from "lucide-react";
import { listSellers } from "../../api/admin";
import { load } from "../../lib/actions";
import { formatINR } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";

export const loader = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  return (await load(request, listSellers({ search: p.search, page: p.page, limit: 12 }))).data;
};

export const Component = () => {
  const { sellers, pagination } = useLoaderData();
  const [params] = useSearchParams();
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="h-section">Sellers.</h1>
        <Form role="search" className="relative min-w-[14rem]">
          <label htmlFor="seller-q" className="sr-only">Search shops</label>
          <Icon as={Search} size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="seller-q" name="search" type="search" defaultValue={params.get("search") ?? ""} placeholder="Shop name" className="input input--pill h-9 pl-9" />
        </Form>
      </div>
      {sellers.length ? (
        <ul className="grid md:grid-cols-2 gap-5">
          {sellers.map((s, i) => (
            <li key={s._id}>
              <Link to={`/admin/sellers/${s.user._id}`} className={`card h-full flex flex-col gap-3 no-underline ${["card--primary", "card--highlight", "", "card--inverse"][i % 4]}`}>
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-display text-title leading-tight">{s.shopName}</span>
                    <span className="block text-label font-semibold">{s.user.name}, {s.address.city}</span>
                  </span>
                  <Icon as={ChevronRight} />
                </span>
                <span className="grid grid-cols-3 gap-3 text-label font-bold">
                  <span><span className="block font-display text-title">{formatINR(s.earnings.sales)}</span>sales</span>
                  <span><span className="block font-display text-title">{formatINR(s.earnings.commission)}</span>commission</span>
                  <span><span className="block font-display text-title">{s.products}/{s.productLimit}</span>products</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Store} title="There are no sellers." />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};
