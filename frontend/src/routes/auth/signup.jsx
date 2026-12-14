import { useEffect, useRef } from "react";
import { Form, Link, useActionData, useNavigation } from "react-router";
import { Clock, MailCheck, UserPlus } from "lucide-react";
import { googleSignInUrl, signUp } from "../../api/auth";
import { attempt, readBody } from "../../lib/actions";
import { commonProblem, fieldMessage, fieldOf, formatWait } from "../../lib/problems";
import { invalid, passwordProblem } from "../../lib/validate";
import { useRetryWait } from "../../hooks/useRetryWait";
import { AuthLayout } from "../../ui/AuthLayout";
import { Alert } from "../../ui/Alert";
import { Field } from "../../ui/Field";
import { PasswordField } from "../../ui/PasswordField";
import { EmptyState } from "../../ui/EmptyState";
import { Icon } from "../../ui/Icon";

export const action = async ({ request }) => {
  const body = await readBody(request);
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const problem = passwordProblem(body.password);
  if (problem) return { ...invalid(problem, "password"), status: 400, name, email };
  const result = await attempt(request, () => signUp({ name, email, password: body.password }));
  return { ...result, field: fieldOf(result), name, email };
};

/** The sign-up failures of api-guide §2, each with its way forward. */
const problemOf = (result) => {
  if (!result || result.ok || result.field) return null;
  const email = encodeURIComponent(result.email ?? "");
  if (result.status === 409 && /not verified/i.test(result.message)) {
    return {
      tone: "warning",
      title: "This email is not verified yet.",
      body: "Open the link we sent you to set your password, or ask for a new one.",
      action: <Link className="link" to={`/verify-email/resend?email=${email}`}>Send a new link</Link>,
    };
  }
  if (result.status === 409) {
    return {
      tone: "info",
      title: "You already have an account.",
      body: "Sign in with this email.",
      action: (
        <>
          <Link className="link" to={`/signin?email=${email}`}>Sign in</Link>
          <Link className="link" to={`/password/forgot?email=${email}`}>Set a new password</Link>
        </>
      ),
    };
  }
  return commonProblem(result);
};

export const Component = () => {
  const result = useActionData();
  const { state } = useNavigation();
  const form = useRef(null);
  const alert = useRef(null);
  const { secondsLeft: wait, over: waitOver } = useRetryWait("signup-wait", result);
  const problem = problemOf(result);
  const fieldError = (name) => (result?.field === name ? fieldMessage(result) : undefined);

  // After a failed try, take the reader to the message, or to the field it is about.
  useEffect(() => {
    if (!result || result.ok) return;
    if (result.field) form.current?.elements[result.field]?.focus();
    else alert.current?.focus();
  }, [result]);

  if (result?.ok) {
    return (
      <div className="wrap">
        <EmptyState icon={MailCheck} as="h1" title="Check your email." action={<Link to={`/verify-email/resend?email=${encodeURIComponent(result.email)}`} className="link">Send the link again</Link>}>
          We sent a link to {result.data?.email ?? result.email}. Open it within 24 hours to verify your email and set your password.
        </EmptyState>
      </div>
    );
  }

  // The message goes beside the form (AuthLayout `status`), so it never moves the form.
  return (
    <AuthLayout
      title="Create an account."
      lead="Use one account to buy from all shops on ShopZilla. You can also open your own shop."
      status={problem && !waitOver && (
        <Alert ref={alert} panel tone={problem.tone} title={problem.title} action={problem.action}>{problem.body}</Alert>
      )}
    >
      <Form ref={form} method="post" className="flex flex-col gap-3">
        <Field label="Name" name="name" autoComplete="name" required minLength={3} maxLength={50} defaultValue={result?.name} error={fieldError("name")} reserve />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={result?.email} error={fieldError("email")} reserve />
        <PasswordField isNew error={fieldError("password")} />
        <button className="btn btn--primary btn--lg" aria-busy={state === "submitting"} disabled={wait > 0}>
          <Icon as={wait > 0 ? Clock : UserPlus} size={18} />
          {wait > 0 ? `Try again in ${formatWait(wait)}` : "Create account"}
        </button>
      </Form>
      <a href={googleSignInUrl} className="btn btn--ghost btn--lg">Sign up with Google</a>
      <p className="text-label">
        Have an account? <Link className="link" to="/signin">Sign in</Link>
      </p>
    </AuthLayout>
  );
};
