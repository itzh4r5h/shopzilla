import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, redirect, useFetcher, useLoaderData } from "react-router";
import { ChevronRight, FolderPlus, Plus, Trash2 } from "lucide-react";
import { createCategory, createSubcategory, deleteCategory, listAdminCategories, updateCategory } from "../../api/admin";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { invalid } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { CategoryIcon } from "../../ui/CategoryIcon";
import { IconPicker } from "../../ui/IconPicker";
import { Dialog } from "../../ui/Dialog";
import { Field } from "../../ui/Field";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

const read = async ({ request }) => (await load(request, listAdminCategories())).data.categories;

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

const nameProblem = (name = "") => (name.trim().length < 2 || name.trim().length > 50 ? "A name must have 2 to 50 characters." : null);

export const action = async ({ request }) => {
  const body = await readBody(request);
  switch (body.intent) {
    case "create": {
      const problem = nameProblem(body.name);
      if (problem) return invalid(problem, "name");
      return attempt(request, () => createCategory({ name: body.name.trim(), icon: body.icon }));
    }
    case "create-sub": {
      const problem = nameProblem(body.name);
      if (problem) return invalid(problem, "name");
      const result = await attempt(request, () => createSubcategory(body.parent, { name: body.name.trim(), icon: body.icon }));
      const made = result.ok && result.data.category;
      // Straight to its editor: a subcategory is only useful once it has options and specs.
      return made ? redirect(`/admin/categories/${made._id}?created=1`) : result;
    }
    case "active":
      return attempt(request, () => updateCategory(body.id, { isActive: body.isActive === "true" }));
    case "delete":
      return attempt(request, () => deleteCategory(body.id));
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonBlock className="h-12" /><SkeletonRows rows={5} className="h-20" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const categories = data;
  const [adding, setAdding] = useState(null); // null, "top", or a parent category
  return (
    <div className="wrap flex flex-col gap-8 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="h-section">Categories.</h1>
        <button type="button" className="btn btn--primary" onClick={() => setAdding("top")}><Icon as={Plus} size={18} />New category</button>
      </div>
      {categories.length ? (
        <Masonry categories={categories} onAdd={setAdding} />
      ) : (
        <EmptyState icon={FolderPlus} title="No categories yet." action={<button type="button" className="btn btn--primary" onClick={() => setAdding("top")}>Add a category</button>} />
      )}
      <NewCategory target={adding} onClose={() => setAdding(null)} />
    </div>
  );
};

// Two columns from the lg breakpoint (64rem), where a card is wide enough for its rows.
const WIDE = "(min-width: 64rem)";
const subscribe = (onChange) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useColumnCount = () => useSyncExternalStore(subscribe, () => (window.matchMedia(WIDE).matches ? 2 : 1), () => 1);

/**
 * Masonry, as on Unsplash: each card goes into the column that is shortest so far,
 * so cards of different heights pack without gaps and still read left to right.
 * Height is estimated from the rows a card holds (title, add button, one per subcategory).
 */
const Masonry = ({ categories, onAdd }) => {
  const columnCount = useColumnCount();
  const columns = Array.from({ length: columnCount }, () => ({ height: 0, items: [] }));
  categories.forEach((c, index) => {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a));
    shortest.items.push({ c, index });
    shortest.height += 3 + c.subcategories.length;
  });
  return (
    <div className="flex gap-6 items-start">
      {columns.map((col, i) => (
        <ul key={i} className="flex-1 min-w-0 flex flex-col gap-6">
          {col.items.map(({ c, index }) => <TopCategory key={c._id} category={c} index={index} onAdd={() => onAdd(c)} />)}
        </ul>
      ))}
    </div>
  );
};

/** "1 option", "3 options". */
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const TINTS = ["bg-slot text-ink", "bg-primary-soft text-ink", "bg-info-soft text-accent", "bg-band text-ink"];

const TopCategory = ({ category: c, index, onAdd }) => {
  const { confirm } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const busy = fetcher.state !== "idle";
  return (
    <li className={`card card--flat flex flex-col gap-4 ${c.isActive ? "" : "opacity-70"} ${busy ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-4">
        <span className={`grid place-items-center size-14 shrink-0 rounded-card border-2 border-ink ${TINTS[index % TINTS.length]}`}>
          <CategoryIcon name={c.icon} size={28} />
        </span>
        <div className="min-w-[8rem] flex-1">
          <Link to={`/admin/categories/${c._id}`} className="block font-display text-title leading-tight text-ink no-underline hover:underline">{c.name}</Link>
          <span className="text-label text-muted">{count(c.subcategories.length, "subcategory", "subcategories")}{c.isActive ? "" : ", hidden from buyers"}</span>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <ActiveToggle fetcher={fetcher} category={c} />
          <button
          type="button"
          className="icon-btn size-10"
          aria-label={`Delete ${c.name}`}
          onClick={async () => (await confirm({ title: `Delete ${c.name}?`, body: "You can delete a category only if it is empty." })) && fetcher.submit({ intent: "delete", id: c._id }, { method: "post" })}
        >
          <Icon as={Trash2} size={18} />
          </button>
        </div>
      </div>
      {c.subcategories.length > 0 && (
        <ul className="flex flex-col border-t-2 border-rule">
          {c.subcategories.map((s) => (
            <li key={s._id}>
              <Link to={`/admin/categories/${s._id}`} className="flex items-center gap-3 py-2.5 px-1 border-b border-rule text-ink no-underline hover:bg-band rounded-sm">
                <CategoryIcon name={s.icon} size={20} className="text-muted" />
                {/* On a phone the counts go under the name, so the name is not cut short. */}
                <span className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-3">
                  <span className="font-bold truncate sm:flex-1 sm:min-w-0">{s.name}</span>
                  <span className="text-label text-muted">{count(s.options.length, "option")}, {count(s.specs.length, "spec")}</span>
                </span>
                {!s.isActive && <span className="tag tag--neutral">Hidden</span>}
                <Icon as={ChevronRight} size={18} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn--ghost btn--sm self-start" onClick={onAdd}><Icon as={Plus} size={16} />Add subcategory</button>
    </li>
  );
};

/** Shown/hidden switch as a lime chip around a real checkbox. */
const ActiveToggle = ({ fetcher, category }) => (
  <label className="chip cursor-pointer">
    <input
      type="checkbox"
      className="sr-only"
      checked={category.isActive}
      onChange={(e) => fetcher.submit({ intent: "active", id: category._id, isActive: String(e.target.checked) }, { method: "post" })}
    />
    {category.isActive ? "Shown" : "Hidden"}
  </label>
);

const NewCategory = ({ target, onClose }) => {
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  const isSub = target && target !== "top";
  // Close once for each new success. The fetcher keeps its last result, so without
  // this the old success would shut the dialog again the next time it opens.
  const closedFor = useRef(null);
  useEffect(() => {
    if (fetcher.state !== "idle" || !result?.ok || closedFor.current === result) return;
    closedFor.current = result;
    onClose();
  }, [fetcher.state, result, onClose]);
  return (
    <Dialog open={Boolean(target)} onClose={onClose} title={isSub ? `New in ${target.name}.` : "New category."} wide>
      {target && (
        <fetcher.Form method="post" className="flex flex-col gap-5 min-h-0" key={isSub ? target._id : "top"}>
          <input type="hidden" name="intent" value={isSub ? "create-sub" : "create"} />
          {isSub && <input type="hidden" name="parent" value={target._id} />}
          <Field label="Name" name="name" required minLength={2} maxLength={50} autoFocus error={result?.field === "name" ? result.message : undefined} />
          <IconPicker defaultValue={isSub ? target.icon : "package"} />
          {isSub && <p className="text-label text-muted">After this step, add the options (for example, size) and the specs (for example, material).</p>}
          <button className="btn btn--primary self-start" aria-busy={fetcher.state !== "idle"}><Icon as={Plus} size={18} />Create</button>
        </fetcher.Form>
      )}
    </Dialog>
  );
};
