import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { Trash2 } from "lucide-react";
import { useActionToast } from "../hooks/useActionToast";
import { useConfirm } from "../hooks/useConfirm";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";
import { PictureSlot } from "./PictureSlot";
import { Stars } from "./Stars";

const COMMENT_MAX = 2000; // api-guide §6, Reviews
const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/**
 * Write, edit or delete the buyer's review of one product (api-guide §6, Reviews). It posts
 * `save-review` and `delete-review` with `productId` to the page's own action, so the page it sits
 * on refetches and shows the new rating. The backend only accepts it once the product was delivered.
 *
 *   review: the buyer's review, or null to write one
 *   start:  the rating to open with (0 for none)
 */
export const ReviewDialog = ({ open, onClose, productId, name, image, review, start = 0 }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const { guard } = useConfirm();
  const [rating, setRating] = useState(start);
  const [hover, setHover] = useState(-1);
  const [length, setLength] = useState(review?.comment?.length ?? 0);
  const busy = fetcher.state !== "idle";

  // Each time it opens, start from the saved review again, not from what was typed and closed.
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    if (open) {
      setRating(start || review?.rating || 0);
      setLength(review?.comment?.length ?? 0);
    }
  }

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onClose();
    // Close once per finished write; onClose is a new function on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  const word = WORDS[hover > 0 ? hover : rating];

  return (
    <Dialog open={open} onClose={onClose} title={review ? "Edit your review" : "Rate this product"}>
      {/* What is being reviewed, close under the title. */}
      <div className="flex items-center gap-3 pt-1 pb-6">
        <span className="card__photo size-14 shrink-0"><PictureSlot src={image} iconSize={22} /></span>
        <p className="font-bold line-clamp-2 first-letter:uppercase min-w-0">{name}</p>
      </div>
      {/* key: a fresh form each time it opens, so the comment starts from the saved one. */}
      <fetcher.Form key={String(open)} method="post" className="flex flex-col gap-5">
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="rating" value={rating} />
        <fieldset className="flex flex-col gap-2">
          <legend className="field__label pb-2">Your rating</legend>
          {/* Stars big enough for a finger; the word sits beside them, or under them on the narrowest phones. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Stars value={rating} size={36} name={`rating-${productId}`} onChange={(v) => setRating(v ?? 0)} onHover={setHover} />
            <span className="font-bold min-w-20" aria-live="polite">{word}</span>
          </div>
        </fieldset>
        <label className="field">
          <span className="field__label">Your review (optional)</span>
          <textarea
            name="comment"
            className="input min-h-32"
            maxLength={COMMENT_MAX}
            defaultValue={review?.comment ?? ""}
            placeholder="What did you like, and what could be better?"
            onInput={(e) => setLength(e.currentTarget.value.length)}
          />
          <span className="text-label text-muted self-end tabular-nums">{length} / {COMMENT_MAX}</span>
        </label>
        {/* Phones: the save button across the bottom, in reach of a thumb, and Delete review quietly
            under it. From sm: one row, Delete review at the far end. */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
          <button name="intent" value="save-review" className="btn btn--primary w-full sm:w-auto" disabled={!rating} aria-busy={busy}>
            {review ? "Save changes" : "Post review"}
          </button>
          {!rating && <p className="text-label font-semibold text-center sm:text-left">Pick a star rating first.</p>}
          {review && (
            <button
              name="intent"
              value="delete-review"
              className="btn btn--ghost btn--sm self-center sm:self-auto sm:ml-auto"
              aria-busy={busy}
              onClick={guard({ title: "Delete your review?", body: "Your rating and review are removed from the product.", action: "Delete review" })}
            >
              <Icon as={Trash2} size={16} />
              Delete review
            </button>
          )}
        </div>
      </fetcher.Form>
    </Dialog>
  );
};
