/** Placeholders shown while a streamed section loads. */
export const SkeletonLines = ({ lines = 3 }) => (
  <div className="flex flex-col gap-3" aria-hidden="true">
    {Array.from({ length: lines }, (_, i) => (
      <div key={i} className="skeleton h-4" style={{ width: `${90 - i * 15}%` }} />
    ))}
  </div>
);

export const SkeletonCards = ({ count = 4, className = "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6" }) => (
  <div className={className} aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="skeleton aspect-[3/4] rounded-card" />
    ))}
  </div>
);

export const SkeletonBlock = ({ className = "h-40" }) => <div className={`skeleton rounded-card ${className}`} aria-hidden="true" />;


/** List or table rows: orders, users, applications. */
export const SkeletonRows = ({ rows = 6, className = "h-16" }) => (
  <div className="flex flex-col gap-3" aria-hidden="true">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className={`skeleton rounded-card ${className}`} />
    ))}
  </div>
);

/** A row of dashboard stat tiles (ui/Stat). */
export const SkeletonStats = ({ count = 4 }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="skeleton rounded-card h-28" />
    ))}
  </div>
);
