import { Form, Link, useActionData, useNavigation } from "react-router";
import { MailCheck, UserPlus } from "lucide-react";
import { googleSignInUrl, signUp } from "../../api/auth";
import { attempt, readBody } from "../../lib/actions";
import { invalid, passwordProblem } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { AuthLayout } from "../../ui/AuthLayout";
import { Field } from "../../ui/Field";
import { PasswordField } from "../../ui/PasswordField";
import { EmptyState } from "../../ui/EmptyState";
import { Icon } from "../../ui/Icon";

export const action = async ({ request }) => {
  const { name, email, password } = await readBody(request);
  const problem = passwordProblem(password);
  if (problem) return { ...invalid(`Password: ${problem}`, "password"), name, email };
  const result = await attempt(request, () => signUp({ name, email, password }));
  return { ...result, name, email };
};

export const Component = () => {
  const result = useActionData();
  const { state } = useNavigation();
  useActionToast(result, { quietSuccess: true });

  if (result?.ok) {
    return (
      <div className="wrap">
        <EmptyState icon={MailCheck} as="h1" title="Check your email." action={<Link to="/verify-email/resend" className="link">Send the link again</Link>}>
          We sent a link to {result.data?.email ?? result.email}. Open it within 24 hours to verify your email and set your password.
        </EmptyState>
      </div>
    );
  }

  return (
    <AuthLayout title="Create an account." lead="Use one account to buy from all shops on ShopZilla. You can also open your own shop.">
      <Form method="post" className="flex flex-col gap-5">
        <Field label="Name" name="name" autoComplete="name" required minLength={3} maxLength={50} defaultValue={result?.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={result?.email} />
        <PasswordField isNew error={result?.field === "password" ? result.message.replace(/^Password: /, "") : undefined} />
        <button className="btn btn--primary btn--lg" aria-busy={state === "submitting"}>
          <Icon as={UserPlus} size={18} />
          Create account
        </button>
      </Form>
      <a href={googleSignInUrl} className="btn btn--ghost btn--lg">Sign up with Google</a>
      <p className="text-label">
        Have an account? <Link className="link" to="/signin">Sign in</Link>
      </p>
    </AuthLayout>
  );
};
