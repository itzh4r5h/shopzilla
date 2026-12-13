import { isRouteErrorResponse, Link, useRevalidator, useRouteError } from "react-router";
import { RotateCw, SearchX, TriangleAlert } from "lucide-react";
import { EmptyState } from "../EmptyState";
import { Icon } from "../Icon";

/** What a route shows when its loader fails: 404s get a way home, others a retry. */
export const ErrorPage = () => {
  const error = useRouteError();
  const { revalidate, state } = useRevalidator();
  const status = isRouteErrorResponse(error) ? error.status : error?.status;
  const message = isRouteErrorResponse(error) ? error.data : error?.message;

  if (status === 404) {
    return (
      <div className="wrap">
        <EmptyState
          icon={SearchX}
          title="This page does not exist."
          action={<Link to="/" className="btn btn--primary">Go to the shop</Link>}
        >
          The link is possibly old, or the seller removed the item.
        </EmptyState>
      </div>
    );
  }

  if (import.meta.env.DEV && !(error?.name === "ApiError")) console.error(error);

  return (
    <div className="wrap">
      <EmptyState
        icon={TriangleAlert}
        title="An error occurred."
        action={
          <button type="button" className="btn btn--primary" onClick={() => revalidate()} aria-busy={state === "loading"}>
            <Icon as={RotateCw} size={16} />
            Try again
          </button>
        }
      >
        {typeof message === "string" && message ? message : "This page did not load. Try again after some seconds."}
      </EmptyState>
    </div>
  );
};
