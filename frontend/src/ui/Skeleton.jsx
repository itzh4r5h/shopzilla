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

