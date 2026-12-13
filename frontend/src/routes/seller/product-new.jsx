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

export const loader = async ({ request }) => (await load(request, listCategories())).data.categories;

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
  const categories = useLoaderData();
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
          <Row id="where" title="Where it's sold." note="The subcategory sets the specs and options below.">
            <div className="grid sm:grid-cols-2 gap-4">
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
          </Row>

          <Row id="details" title="Details.">
            <div className="grid sm:grid-cols-2 gap-4">
              <BasicFields />
            </div>
          </Row>

          {/* Keyed by subcategory, so a new choice starts its specs and options empty. */}
          {sub && (
            <Fragment key={sub._id}>
              {sub.specs?.length > 0 && (
                <Row id="specs" title="Specs." note="Buyers filter by these.">
                  <SpecFields definition={sub} labelledBy="specs-title" />
                </Row>
              )}
              {sub.options?.length > 0 && (
                <Row id="options" title="Options." note={OPTIONS_NOTE}>
                  <OptionFields definition={sub} labelledBy="options-title" />
                </Row>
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

/** One section of the form: its title and note on the left, its fields on the right; stacked below lg. */
const Row = ({ id, title, note, children }) => (
  <section aria-labelledby={`${id}-title`} className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-10 gap-y-4 py-8 first:pt-0 last:pb-0 border-t-2 border-dashed border-line first:border-t-0">
    <div className="flex flex-col gap-1">
      <h2 id={`${id}-title`} className="h-heading">{title}</h2>
      {note && <p className="text-label text-muted max-w-[40ch]">{note}</p>}
    </div>
    <div className="min-w-0">{children}</div>
  </section>
);
