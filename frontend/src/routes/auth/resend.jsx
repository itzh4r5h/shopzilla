import { Form, useActionData, useNavigation, useSearchParams } from "react-router";
import { Send } from "lucide-react";
import { resendVerification } from "../../api/auth";
import { attempt, readBody } from "../../lib/actions";
import { useActionToast } from "../../hooks/useActionToast";
import { useSyncedCountdown } from "../../hooks/useSyncedCountdown";
import { AuthLayout } from "../../ui/AuthLayout";
import { Field } from "../../ui/Field";
import { Icon } from "../../ui/Icon";
import { useEffect } from "react";

export const action = async ({ request }) => {
  const { email } = await readBody(request);
  return attempt(request, () => resendVerification(email));
};

export const Component = () => {
  const [params] = useSearchParams();
  const result = useActionData();
  const { state } = useNavigation();
  const wait = useSyncedCountdown("sz-resend-verification");
  useActionToast(result);

  useEffect(() => {
    const secs = result?.data?.retryAfter ?? result?.retryAfter;
    if (secs) wait.reset(new Date(Date.now() + secs * 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  return (
    <AuthLayout title="Send a new link." lead="Type the email that you used to sign up. If the account exists, we send a new verification link.">
      <Form method="post" className="flex flex-col gap-5">
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={params.get("email") ?? ""} />
        <button className="btn btn--primary btn--lg" disabled={wait.secondsLeft > 0} aria-busy={state === "submitting"}>
          <Icon as={Send} size={18} />
          {wait.secondsLeft > 0 ? `Send again in ${wait.secondsLeft}s` : "Send the link"}
        </button>
      </Form>
    </AuthLayout>
  );
};
