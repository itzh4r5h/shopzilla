import { Form, Link, redirect, useActionData, useNavigation, useSearchParams } from "react-router";
import { BadgeCheck, LinkIcon } from "lucide-react";
import { verifyEmail } from "../../api/auth";
import { attempt, readBody } from "../../lib/actions";
import { invalid, passwordProblem } from "../../lib/validate";
import { setSession } from "../../router/session";
import { useActionToast } from "../../hooks/useActionToast";
import { AuthLayout } from "../../ui/AuthLayout";
import { PasswordField } from "../../ui/PasswordField";
import { EmptyState } from "../../ui/EmptyState";
import { Icon } from "../../ui/Icon";

/**
 * The link from the sign-up email lands here (api-guide §2). The password set
 * here replaces the one typed at sign-up, then the user is signed in.
 */
export const action = async ({ request }) => {
  const { token, password, confirm } = await readBody(request);
  const problem = passwordProblem(password);
  if (problem) return invalid(`Password: ${problem}`, "password");
  if (password !== confirm) return invalid("The two passwords are not the same.", "confirm");
  const result = await attempt(request, () => verifyEmail(token, password));
  if (!result.ok) return result;
  setSession(result.data);
  return redirect("/profile");
};

export const Component = () => {
  const [params] = useSearchParams();
  const result = useActionData();
  const { state } = useNavigation();
  useActionToast(result);
  const token = params.get("token");

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    return (
      <div className="wrap">
        <EmptyState icon={LinkIcon} as="h1" title="This link is not complete." action={<Link to="/verify-email/resend" className="btn btn--primary">Send a new link</Link>}>
          Open the link in your email again. Or send a new link.
        </EmptyState>
      </div>
    );
  }

  return (
    <AuthLayout title="Verify your email." lead="Set your password to complete the sign-up. This password replaces the password from the sign-up form.">
      <Form method="post" className="flex flex-col gap-5">
        <input type="hidden" name="token" value={token} />
        <PasswordField label="New password" isNew error={result?.field === "password" ? result.message.replace(/^Password: /, "") : undefined} />
        <PasswordField label="Type the password again" name="confirm" isNew error={result?.field === "confirm" ? result.message : undefined} />
        <button className="btn btn--primary btn--lg" aria-busy={state === "submitting"}>
          <Icon as={BadgeCheck} size={18} />
          Verify and sign in
        </button>
      </Form>
      {result?.ok === false && !result.field && (
        <Link className="link text-label" to="/verify-email/resend">Send a new link</Link>
      )}
    </AuthLayout>
  );
};
