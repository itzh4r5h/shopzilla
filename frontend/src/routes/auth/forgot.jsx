import { useEffect } from "react";
import { Form, Link, redirect, useActionData, useNavigation, useSearchParams } from "react-router";
import { KeyRound, Send } from "lucide-react";
import { forgotPassword, resetPassword } from "../../api/auth";
import { attempt, readBody, unknownIntent } from "../../lib/actions";
import { invalid, passwordProblem } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { useSyncedCountdown } from "../../hooks/useSyncedCountdown";
import { AuthLayout } from "../../ui/AuthLayout";
import { Field } from "../../ui/Field";
import { PasswordField } from "../../ui/PasswordField";
import { Icon } from "../../ui/Icon";

/** Step 1 emails a 6-digit code; step 2 sets the new password with it. */
export const action = async ({ request }) => {
  const body = await readBody(request);
  if (body.intent === "send-code") {
    const result = await attempt(request, () => forgotPassword(body.email));
    return { ...result, step: result.ok ? 2 : 1, email: body.email };
  }
  if (body.intent === "reset") {
    const problem = passwordProblem(body.password);
    if (problem) return { ...invalid(`Password: ${problem}`, "password"), step: 2, email: body.email };
    const result = await attempt(request, () => resetPassword({ email: body.email, otp: body.otp, password: body.password }));
    if (result.ok) return redirect("/signin?reset=done");
    return { ...result, step: 2, email: body.email };
  }
  return unknownIntent(body.intent);
};

export const Component = () => {
  const result = useActionData();
  const [params] = useSearchParams();
  const { state } = useNavigation();
  const wait = useSyncedCountdown("sz-forgot-password");
  useActionToast(result);
  const step = result?.step ?? 1;

  useEffect(() => {
    const secs = result?.data?.retryAfter ?? result?.retryAfter;
    if (secs) wait.reset(new Date(Date.now() + secs * 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  return (
    <AuthLayout
      title={step === 1 ? "Reset your password." : "Check your inbox."}
      lead={step === 1 ? "We send a 6-digit code to your email. Use the code to set a new password." : `Type the code we sent to ${result?.email}. It works for 10 minutes.`}
    >
      {step === 1 ? (
        <Form method="post" className="flex flex-col gap-5">
          <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={result?.email ?? params.get("email") ?? ""} />
          <button name="intent" value="send-code" className="btn btn--primary btn--lg" disabled={wait.secondsLeft > 0} aria-busy={state === "submitting"}>
            <Icon as={Send} size={18} />
            {wait.secondsLeft > 0 ? `Send again in ${wait.secondsLeft}s` : "Send code"}
          </button>
        </Form>
      ) : (
        <Form method="post" className="flex flex-col gap-5">
          <input type="hidden" name="email" value={result.email} />
          <Field label="6-digit code" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
          <PasswordField label="New password" isNew error={result?.field === "password" ? result.message.replace(/^Password: /, "") : undefined} />
          <button name="intent" value="reset" className="btn btn--primary btn--lg" aria-busy={state === "submitting"}>
            <Icon as={KeyRound} size={18} />
            Set new password
          </button>
          <button name="intent" value="send-code" formNoValidate className="btn btn--ghost" disabled={wait.secondsLeft > 0}>
            {wait.secondsLeft > 0 ? `New code in ${wait.secondsLeft}s` : "Send a new code"}
          </button>
        </Form>
      )}
      <Link className="link text-label" to="/signin">Back to sign in</Link>
    </AuthLayout>
  );
};
