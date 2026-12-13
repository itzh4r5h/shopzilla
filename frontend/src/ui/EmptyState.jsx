import { Icon } from "./Icon";

/**
 * Nothing to show: one icon on a lime sticker, a line, an optional action.
 * Pass `as="h1"` when the empty state is the whole page.
 */
export const EmptyState = ({ icon, title, children, action, as: Heading = "h2" }) => (
  <div className="flex flex-col items-center text-center gap-4 py-14 px-4">
    {icon && (
      <span className="avatar avatar--lg -rotate-3" aria-hidden="true">
        <Icon as={icon} size={32} />
      </span>
    )}
    <Heading className="h-heading">{title}</Heading>
    {children && <p className="max-w-[42ch] text-body">{children}</p>}
    {action}
  </div>
);
