import { Form, Link, redirect, useActionData, useNavigation, useSearchParams } from "react-router";
import { LogIn } from "lucide-react";
import { googleSignInUrl, signIn } from "../../api/auth";
import { attempt, readBody } from "../../lib/actions";
import { setSession } from "../../router/session";
import { useActionToast } from "../../hooks/useActionToast";
import { AuthLayout } from "../../ui/AuthLayout";
import { Field } from "../../ui/Field";
import { PasswordField } from "../../ui/PasswordField";
import { Icon } from "../../ui/Icon";

const GOOGLE_ERRORS = {
  google_email_not_verified: "Google did not verify this email. Verify the email with Google. Then try again.",
};

export const action = async ({ request }) => {
  const body = await readBody(request);
  const result = await attempt(request, () => signIn({ email: body.email, password: body.password }));
  if (!result.ok) return { ...result, email: body.email };
  setSession(result.data);
  const next = new URL(request.url).searchParams.get("next");
  return redirect(next?.startsWith("/") ? next : "/");
};

export const Component = () => {
  const result = useActionData();
  const [params] = useSearchParams();
  const { state } = useNavigation();
  useActionToast(result);
  const googleError = params.has("error") ? GOOGLE_ERRORS[params.get("error")] ?? "The Google sign-in did not complete. Try again." : null;
  const unverified = result?.status === 403;

  return (
    <AuthLayout title="Sign in." lead="Sign in to see your cart, your orders and your shop.">
      {googleError && <p role="alert" className="tag tag--danger whitespace-normal">{googleError}</p>}
      {params.get("reset") === "done" && <p role="status" className="tag tag--success whitespace-normal">You changed your password. Sign in with the new password.</p>}
      <Form method="post" className="flex flex-col gap-5" replace>
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={result?.email} />
        <PasswordField />
        {unverified && (
          <p className="tag tag--warning whitespace-normal">
            You did not verify your email.{" "}
            <Link className="link" to={`/verify-email/resend?email=${encodeURIComponent(result.email ?? "")}`}>Send the link again</Link>
          </p>
        )}
        <button className="btn btn--primary btn--lg" aria-busy={state === "submitting"}>
          <Icon as={LogIn} size={18} />
          Sign in
        </button>
      </Form>
      <a href={googleSignInUrl} className="btn btn--ghost btn--lg">Sign in with Google</a>
      <div className="flex flex-wrap justify-between gap-3 text-label">
        <Link className="link" to="/password/forgot">Forgot your password?</Link>
        <Link className="link" to={`/signup${params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : ""}`}>Create an account</Link>
      </div>
    </AuthLayout>
  );
};
