import { useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { Check, X } from "lucide-react";
import { decideApplication, getApplication } from "../../api/admin";
import { attempt, load, readBody } from "../../lib/actions";
import { invalid } from "../../lib/validate";
import { formatDate, statusTag } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock } from "../../ui/Skeleton";

const SAY = { pending: "Pending", approved: "Approved", rejected: "Rejected" };

const read = async ({ params, request }) => (await load(request, getApplication(params.id))).data.seller;

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const action = async ({ params, request }) => {
  const { decision, reason } = await readBody(request);
  if (decision === "rejected" && (!reason || reason.trim().length < 5)) return invalid("Type a reason. Use 5 characters or more.", "reason");
  return attempt(request, () => decideApplication(params.id, decision === "approved" ? { status: "approved" } : { status: "rejected", reason: reason.trim() }));
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonLines lines={2} /><SkeletonBlock className="h-80" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const app = data;
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  const [rejecting, setRejecting] = useState(false);
  return (
    <div className="wrap pt-6">
      <PageHeader title={app.shopName} back="/admin/applications" backLabel="All applications">
        <span className={`tag ${statusTag(app.status)}`}>{SAY[app.status] ?? app.status}</span>
      </PageHeader>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-8 items-start">
        <section className="card flex flex-col gap-4">
          <p className="text-lead">{app.description}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="font-bold text-muted">Applicant</dt><dd>{app.user?.name}, {app.user?.email}</dd>
            <dt className="font-bold text-muted">Phone</dt><dd>{app.phone}</dd>
            <dt className="font-bold text-muted">Address</dt><dd>{app.address.address}, {app.address.city}, {app.address.state} {app.address.pinCode}</dd>
            <dt className="font-bold text-muted">Applied</dt><dd>{formatDate(app.createdAt, true)}</dd>
            {app.reviewedAt && <><dt className="font-bold text-muted">Decided</dt><dd>{formatDate(app.reviewedAt, true)}{app.reviewedBy ? ` by ${app.reviewedBy.name}` : ""}</dd></>}
            {app.rejectionReason && <><dt className="font-bold text-muted">Reason</dt><dd>{app.rejectionReason}</dd></>}
          </dl>
        </section>
        {app.status === "pending" && (
          <fetcher.Form method="post" className="card card--highlight flex flex-col gap-4">
            <h2 className="h-heading">Your decision.</h2>
            <p className="font-semibold">We send the applicant an email about your decision. If you approve, the applicant becomes a seller.</p>
            {rejecting ? (
              <>
                <Field label="Reason for rejection" as="textarea" name="reason" required minLength={5} maxLength={500} error={result?.field === "reason" ? result.message : undefined} hint="5 to 500 characters. We send this text to the applicant." className="[&_textarea]:min-h-28" />
                <div className="flex gap-3">
                  <button name="decision" value="rejected" className="btn btn--danger" aria-busy={fetcher.state !== "idle"}><Icon as={X} size={18} />Reject</button>
                  <button type="button" className="btn btn--ghost" onClick={() => setRejecting(false)}>Back</button>
                </div>
              </>
            ) : (
              <div className="flex gap-3">
                <button name="decision" value="approved" className="btn btn--primary" aria-busy={fetcher.state !== "idle"}><Icon as={Check} size={18} />Approve</button>
                <button type="button" className="btn btn--ghost" onClick={() => setRejecting(true)}>Reject…</button>
              </div>
            )}
          </fetcher.Form>
        )}
      </div>
    </div>
  );
};
