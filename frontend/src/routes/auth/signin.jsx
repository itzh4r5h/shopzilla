import { useEffect, useRef } from "react";
import { Form, Link, redirect, useActionData, useNavigation, useSearchParams } from "react-router";
import { Clock, LogIn } from "lucide-react";
import { toast } from "react-toastify";
import { googleSignInUrl, signIn } from "../../api/auth";
import { attempt, readBody } from "../../lib/actions";
import { commonProblem, fieldMessage, fieldOf, formatWait } from "../../lib/problems";
import { setSession } from "../../router/session";
import { useRetryWait } from "../../hooks/useRetryWait";
import { AuthLayout } from "../../ui/AuthLayout";
import { Alert } from "../../ui/Alert";
import { SiteDataBlockedAlert } from "../../ui/SiteDataBlockedAlert";
import { siteDataBlocked } from "../../lib/storage";
import { Field } from "../../ui/Field";
import { PasswordField } from "../../ui/PasswordField";
import { Icon } from "../../ui/Icon";

const GOOGLE_ERRORS = {
  google_email_not_verified: "Google did not verify this email. Verify the email with Google. Then try again.",
};

export const action = async ({ request }) => {
  // The form is disabled then; this stops a sign-in that could not keep its session cookie.
  if (siteDataBlocked()) return null;
  const body = await readBody(request);
  const email = String(body.email ?? "").trim();
  // Here a 401 is a wrong email or password, so it comes back to the form.
  const result = await attempt(request, () => signIn({ email, password: body.password }), { checksCredentials: true });
  if (!result.ok) return { ...result, email, field: fieldOf(result) };
  setSession(result.data);
  const name = result.data?.user?.name;
  toast.success(name ? `Welcome back, ${name}.` : "You signed in.");
  const next = new URL(request.url).searchParams.get("next");
  return redirect(next?.startsWith("/") ? next : "/");
};

/** Each sign-in failure, with its way forward. */
const problemOf = (result) => {
  if (!result || result.ok || result.field) return null;
  const email = encodeURIComponent(result.email ?? "");
  if (result.status === 401 || /invalid credentials/i.test(result.message)) {
    return {
      title: "The email or password is wrong.",
      body: "Check both and try again.",
      action: <Link className="link" to={`/password/forgot?email=${email}`}>Set a new password</Link>,
    };
  }
  if (result.status === 403) {
    return {
      tone: "warning",
      title: "Verify your email first.",
      body: "Open the link we emailed you to set your password, or ask for a new one.",
      action: <Link className="link" to={`/verify-email/resend?email=${email}`}>Send a new link</Link>,
    };
  }
  if (result.status === 400 && /google/i.test(result.message)) {
    return {
      tone: "info",
      title: "This account signs in with Google.",
      body: "It has no password yet.",
      action: <a className="link" href={googleSignInUrl}>Sign in with Google</a>,
    };
  }
  return commonProblem(result);
};

export const Component = () => {
  const result = useActionData();
  const [params] = useSearchParams();
  const { state } = useNavigation();
  const form = useRef(null);
  const alert = useRef(null);
  const { secondsLeft: wait, over: waitOver } = useRetryWait("signin-wait", result);

  const googleError = params.has("error") ? GOOGLE_ERRORS[params.get("error")] ?? "Try again, or sign in with your email and password." : null;
  const problem = problemOf(result);
  const blocked = siteDataBlocked();
  const wrong = result?.status === 401;
  const fieldError = (name) => (result?.field === name ? fieldMessage(result) : undefined);

  // After a failed try, take the reader to the message, or to the field it is about.
  useEffect(() => {
    if (!result || result.ok) return;
    if (result.field) form.current?.elements[result.field]?.focus();
    else alert.current?.focus();
  }, [result]);

  // One message at a time, beside the form (AuthLayout `status`), so the form never moves.
  const status = problem && !waitOver ? (
    <Alert ref={alert} panel tone={problem.tone} title={problem.title} action={problem.action}>{problem.body}</Alert>
  ) : googleError ? (
    <Alert panel title="The Google sign-in did not finish.">{googleError}</Alert>
  ) : params.get("reset") === "done" ? (
    <Alert panel tone="success" title="You changed your password.">Sign in with the new password.</Alert>
  ) : blocked ? (
    <SiteDataBlockedAlert />
  ) : null;

  return (
    <AuthLayout title="Sign in." lead="Sign in to see your cart, your orders and your shop." status={status}>
      <Form ref={form} method="post" className="flex flex-col gap-3" replace>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={result?.email ?? params.get("email") ?? ""}
          error={fieldError("email")}
          reserve
          aria-invalid={wrong || fieldError("email") ? "true" : undefined}
        />
        <PasswordField error={fieldError("password")} reserve aria-invalid={wrong || fieldError("password") ? "true" : undefined} />
        <button className="btn btn--primary btn--lg" aria-busy={state === "submitting"} disabled={wait > 0 || blocked}>
          <Icon as={wait > 0 ? Clock : LogIn} size={18} />
          {wait > 0 ? `Try again in ${formatWait(wait)}` : "Sign in"}
        </button>
      </Form>
      {blocked ? (
        <button type="button" className="btn btn--ghost btn--lg" disabled>Sign in with Google</button>
      ) : (
        <a href={googleSignInUrl} className="btn btn--ghost btn--lg">Sign in with Google</a>
      )}
      <div className="flex flex-wrap justify-between gap-3 text-label">
        <Link className="link" to="/password/forgot">Forgot your password?</Link>
        <Link className="link" to={`/signup${params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : ""}`}>Create an account</Link>
      </div>
    </AuthLayout>
  );
};
