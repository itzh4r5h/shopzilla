import { Link, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Icon } from "./Icon";

/** Page title (pink h1), an optional back link and actions on the right. */
export const PageHeader = ({ title, back, backLabel = "Back", children, lead }) => {
  const navigate = useNavigate();
  const backClass = "link inline-flex items-center gap-1 w-fit text-label";
  return (
    <header className="flex flex-col gap-3 pb-6">
      {typeof back === "number" ? (
        <button type="button" className={backClass} onClick={() => navigate(back)}>
          <Icon as={ArrowLeft} size={16} />
          {backLabel}
        </button>
      ) : (
        back && (
          <Link to={back} className={backClass}>
            <Icon as={ArrowLeft} size={16} />
            {backLabel}
          </Link>
        )
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-section md:text-display min-w-0">{title}</h1>
        {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
      </div>
      {lead && <p className="text-lead max-w-[60ch]">{lead}</p>}
    </header>
  );
};
