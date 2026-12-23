import { useState } from "react";
import { Link, useFetcher, useLoaderData } from "react-router";
import { Clock, Send, Store } from "lucide-react";
import { applyAsSeller, getMyShop } from "../../api/seller";
import { attempt, load, readBody } from "../../lib/actions";
import { formatDate } from "../../lib/format";
import { staleSession } from "../../router/session";
import { useActionToast } from "../../hooks/useActionToast";
import { useUser } from "../../router/useUser";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
import { AddressFields } from "../../ui/AddressFields";
import { addressFrom } from "../../lib/forms";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock } from "../../ui/Skeleton";

const read = async ({ request }) => (await load(request, getMyShop())).data.seller;

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** Apply (or re-apply after a rejection) to sell, api-guide §8. */
export const action = async ({ request }) => {
  const body = await readBody(request);
  const result = await attempt(request, () =>
    applyAsSeller({
      shopName: body.shopName.trim(),
      description: body.description.trim(),
      phone: body.phone.trim(),
      address: addressFrom(body, "address.", false),
    })
  );
  if (result.ok) staleSession(); // the role may change once approved
  return result;
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-10 flex flex-col gap-6"><SkeletonLines lines={3} /><SkeletonBlock className="h-96" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const shop = data;
  const user = useUser();
  const [reapply, setReapply] = useState(false);

  if (user.role === "seller" || user.role === "admin") {
    return (
      <div className="wrap">
        <EmptyState icon={Store} as="h1" title="You are a seller." action={<Link to="/seller" className="btn btn--primary">Open the seller hub</Link>} />
      </div>
    );
  }

  if (shop?.status === "pending") {
    return (
      <div className="wrap">
        <EmptyState icon={Clock} as="h1" title="Your application is pending.">
          We send you an email when an admin makes a decision about {shop.shopName}. You applied on {formatDate(shop.createdAt)}.
        </EmptyState>
      </div>
    );
  }

  const rejected = shop?.status === "rejected";

  return (
    <div className="wrap pt-10">
      <PageHeader title="Sell on ShopZilla." lead="Give the details of your shop. An admin examines each application and sends you an email with the decision." />
      {rejected && !reapply ? (
        <section className="card card--flat flex flex-col gap-3 max-w-2xl">
          <p className="tag tag--danger w-fit">Rejected</p>
          <p className="font-bold text-ink">An admin rejected {shop.shopName}.</p>
          {shop.rejectionReason && <p>Reason: {shop.rejectionReason}</p>}
          <button type="button" className="btn btn--primary w-fit" onClick={() => setReapply(true)}>Edit and apply again</button>
        </section>
      ) : (
        <ApplyForm shop={rejected ? shop : null} />
      )}
    </div>
  );
};

const ApplyForm = ({ shop }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-10 items-start">
      <fetcher.Form method="post" className="card p-6 md:p-8 flex flex-col gap-5">
        <Field label="Shop name" name="shopName" required minLength={3} maxLength={60} defaultValue={shop?.shopName} hint="3 to 60 characters, with letters or digits" />
        <Field label="What do you sell?" as="textarea" name="description" required minLength={20} maxLength={1000} defaultValue={shop?.description} className="[&_textarea]:min-h-32" hint="20 to 1000 characters" />
        <Field label="Shop phone" name="phone" required inputMode="numeric" pattern="\d{10}" maxLength={10} defaultValue={shop?.phone} hint="10 digits" />
        <fieldset className="flex flex-col gap-3">
          <legend className="font-display text-title pb-2">Address that you send orders from</legend>
          <AddressFields value={shop?.address} prefix="address." withPhone={false} />
        </fieldset>
        <button className="btn btn--primary btn--lg w-fit" aria-busy={fetcher.state !== "idle"}>
          <Icon as={Send} size={18} />
          Send application
        </button>
      </fetcher.Form>
      <aside className="card card--highlight p-6 flex flex-col gap-3">
        <h2 className="h-heading">How to sell.</h2>
        <ol className="list-decimal pl-5 flex flex-col gap-2 font-semibold">
          <li>Send this form.</li>
          <li>An admin examines it and sends you an email.</li>
          <li>When an admin approves it, you can use the seller hub. Add products, variants and photos. Then publish the products.</li>
          <li>Each shop gets its own orders. Send the items and update the status of each order.</li>
        </ol>
      </aside>
    </div>
  );
};
