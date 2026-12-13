import { useEffect } from "react";
import { useFetcher } from "react-router";
import { useActionToast } from "../hooks/useActionToast";
import { Dialog } from "./Dialog";
import { AddressFields } from "./AddressFields";

/**
 * The add or edit address dialog. `editing` is null (closed), "new", or the address.
 * It posts `intent=address-save` to the current route, so that route's action handles it.
 */
export const AddressDialog = ({ editing, onClose }) => {
  const save = useFetcher();
  useActionToast(save);
  useEffect(() => {
    if (save.state === "idle" && save.data?.ok) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save.state, save.data]);

  return (
    <Dialog open={Boolean(editing)} onClose={onClose} title={editing === "new" ? "New address" : "Edit address"} wide>
      {editing && (
        <save.Form method="post" className="flex flex-col gap-5">
          {editing !== "new" && <input type="hidden" name="id" value={editing._id} />}
          <AddressFields value={editing === "new" ? {} : editing} />
          <button name="intent" value="address-save" className="btn btn--primary w-fit" aria-busy={save.state !== "idle"}>Save address</button>
        </save.Form>
      )}
    </Dialog>
  );
};
