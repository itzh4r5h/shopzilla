/** Auth pages: a pink sticker panel with the promise, the form card beside it. */
export const AuthLayout = ({ title, lead, children, aside }) => (
  <div className="wrap py-10 md:py-16 grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 items-start">
    <section className="card card--primary -rotate-1 p-8 md:p-10 flex flex-col gap-4 md:sticky md:top-24">
      <h1 className="text-section md:text-display">{title}</h1>
      {lead && <p className="text-lead">{lead}</p>}
      {aside}
    </section>
    <div className="card p-6 md:p-8 flex flex-col gap-6">{children}</div>
  </div>
);
