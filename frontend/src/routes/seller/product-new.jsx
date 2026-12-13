import { useState } from "react";
import { Form, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import { PackagePlus } from "lucide-react";
import { getCategory, listCategories } from "../../api/catalog";
import { productsApi } from "../../api/seller";
import { attempt, load, readBody } from "../../lib/actions";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
import { ProductDetailsFields } from "../../ui/ProductDetailsFields";
import { productBodyFrom } from "../../lib/forms";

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
      <Form method="post" className="card p-6 md:p-8 flex flex-col gap-6 max-w-3xl">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Category" as="select" name="category" required value={topId} onChange={(e) => { setTopId(e.target.value); setSubId(""); }}>
            <option value="">Select a category</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Field>
          <Field label="Subcategory" as="select" name="subcategory" required value={subId} onChange={(e) => setSubId(e.target.value)} disabled={!top}>
            <option value="">{top ? "Select a subcategory" : "Select a category first"}</option>
            {top?.subcategories.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </Field>
        </div>
        {sub && <ProductDetailsFields key={sub._id} definition={sub} />}
        <button className="btn btn--primary btn--lg w-fit" disabled={!sub} aria-busy={state === "submitting"}>
          <Icon as={PackagePlus} size={18} />
          Create draft
        </button>
      </Form>
    </div>
  );
};
