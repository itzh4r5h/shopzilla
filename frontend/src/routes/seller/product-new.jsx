import { Fragment, useState } from "react";
import { Form, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import { PackagePlus } from "lucide-react";
import { getCategory, listCategories } from "../../api/catalog";
import { productsApi } from "../../api/seller";
import { attempt, load, readBody } from "../../lib/actions";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { BasicFields, OptionFields, SpecFields } from "../../ui/ProductDetailsFields";
import { OPTIONS_NOTE, productBodyFrom } from "../../lib/forms";
import { Select } from "../../ui/Select";
import { FormSection } from "../../ui/FormSection";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock } from "../../ui/Skeleton";

const read = async ({ request }) => (await load(request, listCategories())).data.categories;

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** Creates the product as a draft, then opens its editor for variants and images. */
export const action = async ({ request }) => {
  const body = await readBody(request);
  const { data } = await load(request, getCategory(body.subcategory));
  const result = await attempt(request, () =>
    productsApi("seller").create({
      ...productBodyFrom(body, data.category),
      category: body.category,
      subcategory: body.subcategory,
    })
  );
  if (!result.ok) return result;
  return redirect(`/seller/products/${result.data.product._id}?created=1`);
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><PageHeader title="New product." /><SkeletonBlock className="h-96" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const categories = data;
  const result = useActionData();
  const { state } = useNavigation();
  useActionToast(result);
  const [topId, setTopId] = useState("");
  const [subId, setSubId] = useState("");
  const top = categories.find((c) => c._id === topId);
  const sub = top?.subcategories.find((s) => s._id === subId);

  return (
    <div className="wrap pt-6">
      <PageHeader title="New product." back="/seller/products" backLabel="All products" lead="The product starts as a draft. Add variants and one or more photos. Then publish the product." />
      {/* scroll-mb keeps a focused field clear of the sticky create bar. */}
      <Form method="post" className="flex flex-col gap-6 [&_input]:scroll-mb-32 [&_textarea]:scroll-mb-32">
        <div className="card p-6 md:p-10">
          <FormSection id="where" title="Where it's sold." note="The subcategory sets the specs and options below.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                field
                label="Category"
                name="category"
                required
                value={topId}
                placeholder="Select a category"
                options={categories.map((c) => ({ value: c._id, label: c.name }))}
                onChange={(v) => {
                  setTopId(v);
                  setSubId("");
                }}
              />
              <Select
                field
                label="Subcategory"
                name="subcategory"
                required
                value={subId}
                disabled={!top}
                placeholder={top ? "Select a subcategory" : "Select a category first"}
                options={(top?.subcategories ?? []).map((s) => ({ value: s._id, label: s.name }))}
                onChange={setSubId}
              />
            </div>
          </FormSection>

          <FormSection id="details" title="Details.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <BasicFields />
            </div>
          </FormSection>

          {/* Keyed by subcategory, so a new choice starts its specs and options empty. */}
          {sub && (
            <Fragment key={sub._id}>
              {sub.specs?.length > 0 && (
                <FormSection id="specs" title="Specs." note="Buyers filter by these.">
                  <SpecFields definition={sub} labelledBy="specs-title" />
                </FormSection>
              )}
              {sub.options?.length > 0 && (
                <FormSection id="options" title="Options." note={OPTIONS_NOTE}>
                  <OptionFields definition={sub} labelledBy="options-title" />
                </FormSection>
              )}
            </Fragment>
          )}
        </div>

        {/* Sticky, like the category editor's save bar; on phones it sits above the bottom bar. */}
        <div className="sticky bottom-24 md:bottom-4 z-30">
          <div className="card flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <button className="btn btn--primary" disabled={!sub} aria-busy={state === "submitting"}>
              <Icon as={PackagePlus} size={18} />
              Create draft
            </button>
            <p className="text-label" role="status">
              {sub ? (
                <>
                  Sold in <strong>{top.name} / {sub.name}</strong>
                </>
              ) : (
                "Choose a subcategory to create the draft."
              )}
            </p>
          </div>
        </div>
      </Form>
    </div>
  );
};

