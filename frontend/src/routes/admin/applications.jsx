import { Link, useLoaderData, useSearchParams } from "react-router";
import { ChevronRight, ClipboardList } from "lucide-react";
import { listApplications } from "../../api/admin";
import { load } from "../../lib/actions";
import { formatDate, statusTag } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

const SAY = { pending: "Pending", approved: "Approved", rejected: "Rejected" };

const read = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  return (await load(request, listApplications({ status: p.status || "pending", page: p.page, limit: 15 }))).data;
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonBlock className="h-12" /><SkeletonRows rows={6} className="h-16" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { sellers, pagination } = data;
  const [params] = useSearchParams();
  const status = params.get("status") || "pending";
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Seller applications.</h1>
      <StatusChips allLabel={null} fallback="pending" options={[{ value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }]} />
      {sellers.length ? (
        <ul className="flex flex-col gap-3">
          {sellers.map((s) => (
            <li key={s._id}>
              <Link to={`/admin/applications/${s._id}`} className="card card--flat flex flex-wrap items-center gap-4 no-underline text-ink hover:bg-band">
                <span className="flex-1 min-w-[12rem]">
                  <span className="block font-bold">{s.shopName}</span>
                  <span className="block text-label text-muted">{s.user?.name}, {s.address?.city}, applied {formatDate(s.createdAt)}</span>
                </span>
                <span className={`tag ${statusTag(s.status)}`}>{SAY[s.status] ?? s.status}</span>
                <Icon as={ChevronRight} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={ClipboardList} title={status === "pending" ? "There are no pending applications." : `No ${status} applications.`} />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};
