import { useLoaderData } from "react-router";
import { sellerEarnings } from "../../api/seller";
import { load } from "../../lib/actions";
import { EarningsView } from "../../ui/EarningsView";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonStats } from "../../ui/Skeleton";

const read = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  return (await load(request, sellerEarnings({ by: p.by ?? "month", year: p.year, month: p.month }))).data;
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-10"><SkeletonStats /><SkeletonBlock className="h-72" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => (
  <div className="wrap pt-6">
    <EarningsView earnings={data} title="Your earnings." earnedLabel="You receive" />
  </div>
);
