import { useLoaderData } from "react-router";
import { sellerEarnings } from "../../api/seller";
import { load } from "../../lib/actions";
import { EarningsView } from "../../ui/EarningsView";

export const loader = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  return (await load(request, sellerEarnings({ by: p.by ?? "month", year: p.year, month: p.month }))).data;
};

export const Component = () => (
  <div className="wrap pt-6">
    <EarningsView earnings={useLoaderData()} title="Your earnings." earnedLabel="You receive" />
  </div>
);
