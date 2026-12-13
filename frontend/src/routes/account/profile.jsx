import { Suspense, useEffect, useRef, useState } from "react";
import { Await, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Camera, KeyRound, Mail, MapPin, PencilLine, Plus, Star, Trash2, UserRound } from "lucide-react";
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
import { Avatar } from "../../ui/layout/ProfileMenu";
import { SkeletonBlock } from "../../ui/Skeleton";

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
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          <div className="flex flex-col gap-8">
            <NameCard user={user} />
            <EmailCard user={user} />
          </div>
          <PasswordCard hasPassword={isPasswordExists} />
        </div>
        <Suspense fallback={<SkeletonBlock className="h-64" />}>
          <Await resolve={addresses} errorElement={<p>The addresses did not load.</p>}>
            {(list) => <Addresses list={list} />}
          </Await>
        </Suspense>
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

const Addresses = ({ list }) => {
  const [editing, setEditing] = useState(null); // null · "new" · address

  return (
    <section id="addresses" className="band band--primary rounded-card px-5 md:px-8 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <h2 className="text-section flex items-center gap-2">
          <Icon as={MapPin} size={32} />
          Addresses.
        </h2>
        <button type="button" className="btn btn--dark btn--sm" disabled={list.length >= 5} onClick={() => setEditing("new")}>
          <Icon as={Plus} size={16} />
          Add address
        </button>
      </div>
      {list.length ? (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.map((a) => (
            <li key={a._id}>
              <AddressCard address={a} onEdit={() => setEditing(a)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-bold">You have no addresses. Add an address before you pay.</p>
      )}
      {list.length >= 5 && <p className="text-label font-bold pt-4">You can save a maximum of 5 addresses.</p>}

      <AddressDialog editing={editing} onClose={() => setEditing(null)} />
    </section>
  );
};

const AddressCard = ({ address: a, onEdit }) => {
  const { guard } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <article className={`card h-full flex flex-col gap-2 ${fetcher.state !== "idle" ? "opacity-60" : ""}`}>
      <p className="flex items-center gap-2 font-bold text-ink">
        {a.city}
        {a.isDefault && <span className="tag ml-auto">Default</span>}
      </p>
      <p>{a.address}, {a.state}, {a.country} {a.pinCode}</p>
      <p className="text-label">Phone {a.mobileNumber}</p>
      <fetcher.Form method="post" className="flex flex-wrap gap-2 pt-2 mt-auto">
        <input type="hidden" name="id" value={a._id} />
        <button type="button" className="btn btn--ghost btn--sm" onClick={onEdit}>
          <Icon as={PencilLine} size={16} />
          Edit
        </button>
        {!a.isDefault && (
          <button name="intent" value="address-default" className="btn btn--ghost btn--sm">
            <Icon as={Star} size={16} />
            Set as default
          </button>
        )}
        <button name="intent" value="address-delete" className="icon-btn size-9 ml-auto" aria-label={`Delete the ${a.city} address`} onClick={guard({ title: `Delete the ${a.city} address?` })}>
          <Icon as={Trash2} size={16} />
        </button>
      </fetcher.Form>
    </article>
  );
};
