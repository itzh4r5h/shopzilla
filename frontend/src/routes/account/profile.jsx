import { useEffect, useRef, useState } from "react";
import { useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Camera, CircleCheck, KeyRound, Mail, MapPin, PencilLine, Phone, Plus, Star, Trash2, UserRound } from "lucide-react";
import { toast } from "react-toastify";
import { getSession, setSession } from "../../router/session";
import { addAddress, deleteAddress, listAddresses, setDefaultAddress, updateAddress } from "../../api/addresses";
import { cancelEmailChange, changePassword, confirmEmailChange, createPassword, requestEmailChange, updateName, updateProfilePic } from "../../api/profile";
import { attempt, readBody, stream, unknownIntent } from "../../lib/actions";
import { imageProblem, imageTypeProblem, invalid, passwordProblem } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { useSyncedCountdown } from "../../hooks/useSyncedCountdown";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
import { PasswordField } from "../../ui/PasswordField";
import { AddressDialog } from "../../ui/AddressDialog";
import { PhotoCropDialog } from "../../ui/PhotoCropDialog";
import { addressFrom } from "../../lib/forms";
import { formatPhone } from "../../lib/format";
import { Avatar } from "../../ui/layout/ProfileMenu";
import { SkeletonBlock } from "../../ui/Skeleton";
import { Deferred } from "../../ui/Deferred";

export const loader = async () => {
  const session = await getSession();
  return {
    user: session.user,
    isPasswordExists: session.isPasswordExists,
    addresses: stream(listAddresses()).then((d) => d.addresses),
  };
};

/** Keep the cached session in step after a write that returns the user. */
const keepUser = (result) => {
  const user = result.data?.user;
  if (result.ok && user) {
    setSession({ user, isPasswordExists: result.data.isPasswordExists ?? true });
  }
  return result;
};

export const action = async ({ request }) => {
  const body = await readBody(request);
  switch (body.intent) {
    case "name":
      return keepUser(await attempt(request, () => updateName(body.name.trim())));
    case "picture": {
      const problem = imageProblem(body.image);
      if (problem) return invalid(problem);
      return keepUser(await attempt(request, () => updateProfilePic(body.image)));
    }
    case "email-request":
      return { ...(await attempt(request, () => requestEmailChange(body.newEmail))), step: "otp", newEmail: body.newEmail };
    case "email-confirm":
      return keepUser(await attempt(request, () => confirmEmailChange(body.otp)));
    case "email-cancel":
      return attempt(request, () => cancelEmailChange());
    case "password": {
      const problem = passwordProblem(body.newPassword);
      if (problem) return invalid(`New password: ${problem}`, "newPassword");
      if (body.newPassword !== body.confirm) return invalid("The two new passwords are not the same.", "confirm");
      const run = body.oldPassword !== undefined ? () => changePassword(body.oldPassword, body.newPassword) : () => createPassword(body.newPassword);
      return keepUser(await attempt(request, run));
    }
    case "address-save": {
      const fields = addressFrom(body);
      return attempt(request, () => (body.id ? updateAddress(body.id, fields) : addAddress(fields)));
    }
    case "address-default":
      return attempt(request, () => setDefaultAddress(body.id));
    case "address-delete":
      return attempt(request, () => deleteAddress(body.id));
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { user, isPasswordExists, addresses } = useLoaderData();
  const [params] = useSearchParams();
  return (
    <div className="wrap pt-10">
      <PageHeader title="Your profile." lead={params.get("google_user") ? "You signed in with Google. Welcome to ShopZilla." : undefined} />
      <div className="flex flex-col gap-8">
        <PictureCard user={user} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="flex flex-col gap-8">
            <NameCard user={user} />
            <EmailCard user={user} />
          </div>
          <PasswordCard hasPassword={isPasswordExists} />
        </div>
        <Deferred resolve={addresses} resetOn="path" fallback={<SkeletonBlock className="h-64" />} errorElement={<p>The addresses did not load.</p>}>
          {(list) => <Addresses list={list} />}
        </Deferred>
      </div>
    </div>
  );
};

const Section = ({ icon, title, children, className = "" }) => (
  <section className={`card p-6 flex flex-col gap-4 ${className}`}>
    <h2 className="h-heading flex items-center gap-2">
      <Icon as={icon} size={24} />
      {title}
    </h2>
    {children}
  </section>
);

const PictureCard = ({ user }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const [picked, setPicked] = useState(null);
  const uploading = fetcher.state !== "idle";

  // The upload finished: close the crop dialog. On an error it stays open to try again.
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) setPicked(null);
  }, [fetcher.state, fetcher.data]);

  const onPick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    if (!file) return;
    const problem = imageTypeProblem(file);
    if (problem) return toast.error(`Photo: ${problem}`);
    setPicked(file);
  };

  const onSave = (cropped) => {
    const form = new FormData();
    form.append("intent", "picture");
    form.append("image", cropped);
    fetcher.submit(form, { method: "post", encType: "multipart/form-data" });
  };

  return (
    <section className="card card--highlight p-6 md:px-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
      <Avatar user={user} className="avatar--lg shrink-0" />
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <p className="font-display text-heading leading-none line-clamp-2">{user.name}</p>
        <p className="font-semibold capitalize">{user.role === "user" ? "Buyer" : user.role}</p>
      </div>
      <div className="flex flex-col gap-2 sm:items-end sm:text-right sm:max-w-64">
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="picture-input" onChange={onPick} />
        <label htmlFor="picture-input" className="btn btn--sm bg-surface text-ink cursor-pointer w-fit" aria-busy={uploading}>
          <Icon as={Camera} size={16} />
          {user.profilePic?.url ? "Change photo" : "Add a photo"}
        </label>
        <p className="text-caption">Use a PNG, JPEG or WebP file. You choose the part that shows next.</p>
      </div>
      <PhotoCropDialog file={picked} uploading={uploading} onCancel={() => setPicked(null)} onSave={onSave} />
    </section>
  );
};

const NameCard = ({ user }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <Section icon={UserRound} title="Name">
      <fetcher.Form method="post" className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <Field label="Your name" name="name" defaultValue={user.name} required minLength={3} maxLength={50} className="flex-1" />
        <button name="intent" value="name" className="btn btn--primary" aria-busy={fetcher.state !== "idle"}>Save</button>
      </fetcher.Form>
    </Section>
  );
};

const EmailCard = ({ user }) => {
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  const wait = useSyncedCountdown("sz-email-change");
  const [newEmail, setNewEmail] = useState(null);

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok && fetcher.data.step === "otp") {
      setNewEmail(fetcher.data.newEmail);
      wait.reset(new Date(Date.now() + (fetcher.data.data?.retryAfter ?? 60) * 1000));
    }
    if (fetcher.data.ok && fetcher.data.data?.user) setNewEmail(null);
    if (fetcher.data.ok && fetcher.data.step === undefined && !fetcher.data.data) setNewEmail(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <Section icon={Mail} title="Email">
      <p>
        <span className="font-bold text-ink">{user.email}</span>
        {user.isVerified && <span className="tag tag--success ml-2">Verified</span>}
      </p>
      {!newEmail ? (
        <fetcher.Form method="post" className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <Field label="New email" name="newEmail" type="email" required className="flex-1" autoComplete="email" />
          <button name="intent" value="email-request" className="btn btn--ghost" disabled={wait.secondsLeft > 0} aria-busy={fetcher.state !== "idle"}>
            {wait.secondsLeft > 0 ? `Wait ${wait.secondsLeft}s` : "Send code"}
          </button>
        </fetcher.Form>
      ) : (
        <fetcher.Form method="post" className="flex flex-col gap-3">
          <p className="text-label">We sent a 6-digit code to <b>{newEmail}</b>. The code is valid for 10 minutes.</p>
          <Field label="Code" name="otp" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" error={result?.ok === false ? result.message : undefined} />
          <div className="flex flex-wrap gap-3">
            <button name="intent" value="email-confirm" className="btn btn--primary" aria-busy={fetcher.state !== "idle"}>Change email</button>
            <button name="intent" value="email-cancel" formNoValidate className="btn btn--ghost">Cancel</button>
          </div>
        </fetcher.Form>
      )}
    </Section>
  );
};

const PasswordCard = ({ hasPassword }) => {
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  const form = useRef(null);
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) form.current?.reset();
  }, [fetcher.state, fetcher.data]);
  const err = (f) => (result?.field === f ? result.message.replace(/^New password: /, "") : undefined);
  return (
    <Section icon={KeyRound} title={hasPassword ? "Password" : "Create a password"}>
      {!hasPassword && <p className="text-label">You use Google to sign in. Add a password if you also want to sign in with your email.</p>}
      <fetcher.Form ref={form} method="post" className="flex flex-col gap-4">
        {hasPassword && <PasswordField label="Current password" name="oldPassword" />}
        <PasswordField label="New password" name="newPassword" isNew error={err("newPassword")} />
        <PasswordField label="Type the new password again" name="confirm" isNew error={err("confirm")} />
        <button name="intent" value="password" className="btn btn--primary w-fit" aria-busy={fetcher.state !== "idle"}>
          {hasPassword ? "Change password" : "Create password"}
        </button>
        {hasPassword && <p className="text-caption text-muted">When you change your password, we sign you out on all other devices.</p>}
      </fetcher.Form>
    </Section>
  );
};

const MAX_ADDRESSES = 5; // the backend's limit (api-guide §4)

const Addresses = ({ list }) => {
  const [editing, setEditing] = useState(null); // null · "new" · address
  const room = MAX_ADDRESSES - list.length;

  return (
    <section id="addresses" className="card card--primary p-6 md:p-8 scroll-mt-24">
      <h2 className="text-section flex items-center gap-2 pb-6">
        <Icon as={MapPin} size={32} />
        Addresses.
      </h2>
      {/* gap-6 leaves room for each card's corner edit badge. */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {list.map((a) => (
          <li key={a._id}>
            <AddressCard address={a} onEdit={() => setEditing(a)} />
          </li>
        ))}
        {room > 0 && (
          <li>
            <button type="button" className="add-row h-full min-h-48 w-full flex-col gap-3 text-center" onClick={() => setEditing("new")}>
              <span className="grid place-items-center size-12 rounded-pill bg-inverse text-on-inverse">
                <Icon as={Plus} size={24} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="font-display text-title">Add address</span>
                <span className="text-label font-semibold">
                  {list.length ? `You can save ${room} more.` : "You need one before you pay."}
                </span>
              </span>
            </button>
          </li>
        )}
      </ul>
      {room <= 0 && <p className="text-label font-bold pt-5">You can save a maximum of {MAX_ADDRESSES} addresses.</p>}

      <AddressDialog editing={editing} onClose={() => setEditing(null)} />
    </section>
  );
};

/**
 * One saved address, set like a postal label: the city, then the street, then state, PIN and country.
 * The default address is cobalt, the colour of a chosen thing (checkout picks it first). Edit is the
 * round badge on the corner, as on checkout; delete sits apart from it in the footer.
 */
const AddressCard = ({ address: a, onEdit }) => {
  const { guard } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const busy = fetcher.state !== "idle";
  return (
    <article
      className={`card relative h-full p-5 flex flex-col gap-3 transition-opacity ${
        a.isDefault ? "on-color bg-selected text-on-selected [--sz-color-focus:var(--sz-color-on-selected)]" : ""
      } ${busy ? "opacity-60" : ""}`}
      aria-busy={busy}
    >
      <h3 className="text-title leading-tight pr-7">{a.city}</h3>
      <button type="button" className="icon-btn edit-badge absolute -top-3 -right-3" aria-label={`Edit the ${a.city} address`} onClick={onEdit}>
        <Icon as={PencilLine} size={16} />
      </button>
      <p className="flex flex-col">
        <span className="break-words">{a.address}</span>
        <span className="tabular-nums">{a.state} {a.pinCode}, {a.country}</span>
      </p>
      <p className="flex items-center gap-2 text-label font-semibold tabular-nums">
        <Icon as={Phone} size={16} label="Phone" />
        {formatPhone(a.mobileNumber)}
      </p>
      <fetcher.Form method="post" className="flex items-center justify-between gap-3 mt-auto pt-4 border-t-2 border-dashed border-current/30">
        <input type="hidden" name="id" value={a._id} />
        {a.isDefault ? (
          <p className="flex items-center gap-2 font-bold">
            <Icon as={CircleCheck} size={20} />
            Default address
          </p>
        ) : (
          <button name="intent" value="address-default" className="btn btn--ghost btn--sm">
            <Icon as={Star} size={16} />
            Set as default
          </button>
        )}
        <button name="intent" value="address-delete" className="icon-btn edit-badge" aria-label={`Delete the ${a.city} address`} onClick={guard({ title: `Delete the ${a.city} address?` })}>
          <Icon as={Trash2} size={16} />
        </button>
      </fetcher.Form>
    </article>
  );
};
