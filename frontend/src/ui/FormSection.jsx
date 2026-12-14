/** One section of a long form: its title and note on the left, its fields on the right; stacked below lg. Sections in one card are split by a dashed rule. */
export const FormSection = ({ id, title, note, children }) => (
  <section aria-labelledby={`${id}-title`} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-10 gap-y-4 py-8 first-of-type:pt-0 last-of-type:pb-0 border-t-2 border-dashed border-line first-of-type:border-t-0">
    <div className="flex flex-col gap-1">
      <h2 id={`${id}-title`} className="h-heading">{title}</h2>
      {note && <p className="text-label text-muted max-w-[40ch]">{note}</p>}
    </div>
    <div className="min-w-0">{children}</div>
  </section>
);
