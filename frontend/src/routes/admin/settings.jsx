import { useFetcher, useLoaderData } from "react-router";
import { Save } from "lucide-react";
import { getSettings, updateSettings } from "../../api/admin";
import { attempt, load, readBody } from "../../lib/actions";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { Field } from "../../ui/Field";

export const loader = async ({ request }) => (await load(request, getSettings())).data.settings;

export const action = async ({ request }) => {
  const { maxProductsPerSeller } = await readBody(request);
  return attempt(request, () => updateSettings({ maxProductsPerSeller: Number(maxProductsPerSeller) }));
};

export const Component = () => {
  const settings = useLoaderData();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Settings.</h1>
      <fetcher.Form method="post" className="card flex flex-wrap items-end gap-4 max-w-2xl">
        <Field label="Products per seller" name="maxProductsPerSeller" type="number" min="0" step="1" required defaultValue={settings.maxProductsPerSeller} hint="This limit includes draft and archived products. A limit for one seller replaces this limit." className="flex-1 min-w-[14rem]" />
        <button className="btn btn--primary" aria-busy={fetcher.state !== "idle"}><Icon as={Save} size={18} />Save</button>
      </fetcher.Form>
    </div>
  );
};
