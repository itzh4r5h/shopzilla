import { Form, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Search, Trash2, Users } from "lucide-react";
import { deleteUser, listUsers, setUserRole } from "../../api/admin";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatDate } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { Avatar } from "../../ui/layout/ProfileMenu";
import { Select } from "../../ui/Select";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

const ROLES = [
  { value: "user", label: "Buyer" },
  { value: "seller", label: "Seller" },
];

const read = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  return (await load(request, listUsers({ role: p.role, search: p.search, page: p.page, limit: 15 }))).data;
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const action = async ({ request }) => {
  const body = await readBody(request);
  if (body.intent === "role") return attempt(request, () => setUserRole(body.id, body.role));
  if (body.intent === "delete") return attempt(request, () => deleteUser(body.id));
  return unknownIntent(body.intent);
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonBlock className="h-12" /><SkeletonRows rows={8} className="h-16" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { users, pagination } = data;
  const [params] = useSearchParams();
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Users. <span className="text-muted">{pagination?.total}</span></h1>
      <div className="flex flex-wrap items-center gap-3">
        <StatusChips param="role" label="Filter by role" options={[{ value: "user", label: "Buyers" }, { value: "seller", label: "Sellers" }, { value: "admin", label: "Admins" }]} />
        <Form role="search" className="relative w-full sm:w-auto sm:ml-auto sm:min-w-[14rem]">
          {params.get("role") && <input type="hidden" name="role" value={params.get("role")} />}
          <label htmlFor="user-q" className="sr-only">Search users</label>
          <Icon as={Search} size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="user-q" name="search" type="search" defaultValue={params.get("search") ?? ""} placeholder="Name or email" className="input input--pill h-9 pl-9" />
        </Form>
      </div>
      {users.length ? (
        <div className="card card--flat p-0 overflow-x-auto">
          {/* Stacked into labelled rows on phones (.table--stack); the roles keep it a table for screen readers. */}
          <table role="table" className="table table--stack md:min-w-[40rem]">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">Person</th><th role="columnheader">Joined</th><th role="columnheader">Role</th><th role="columnheader"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody role="rowgroup">{users.map((u) => <UserRow key={u._id} u={u} />)}</tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={Users} title="No users match your search." />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};

const UserRow = ({ u }) => {
  const { confirm } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const isAdmin = u.role === "admin";
  return (
    <tr role="row" className={fetcher.state !== "idle" ? "opacity-60" : ""}>
      <td role="cell">
        <span className="flex items-center gap-3">
          <Avatar user={u} className="size-9" />
          <span className="min-w-0">
            <span className="block font-bold text-ink">{u.name}</span>
            <span className="block text-label text-muted truncate">{u.email}</span>
          </span>
        </span>
      </td>
      <td role="cell" data-label="Joined" className="text-label">{formatDate(u.createdAt)}</td>
      <td role="cell" data-label="Role">
        {isAdmin ? (
          <span className="tag">Admin</span>
        ) : (
          <Select
            label={`Role of ${u.name}`}
            size="sm"
            value={u.role}
            options={ROLES}
            onChange={(role) => fetcher.submit({ intent: "role", id: u._id, role }, { method: "post" })}
          />
        )}
      </td>
      <td role="cell" className="text-right">
        {!isAdmin && (
          <button
            type="button"
            className="icon-btn size-9"
            aria-label={`Delete ${u.name}`}
            onClick={async () => (await confirm({ title: `Delete ${u.name}?`, body: "This also deletes the cart, shop, products and reviews of this user. Past orders stay." })) && fetcher.submit({ intent: "delete", id: u._id }, { method: "post" })}
          >
            <Icon as={Trash2} size={16} />
          </button>
        )}
      </td>
    </tr>
  );
};
