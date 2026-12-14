/**
 * Auth pages: a sticker panel with the promise, the form card beside it. `status` is the form's
 * message (an `<Alert panel>`). It sits under the panel, beside the form; on a phone it takes the
 * panel's place in the same cell (`.auth-side`). Either way a message never pushes the form down.
 */
export const AuthLayout = ({ title, lead, children, aside, status }) => (
  <div className="wrap py-10 md:py-16 grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 items-start">
    <div className="auth-side md:sticky md:top-24">
      <section className="card card--primary p-8 md:p-10 flex flex-col gap-4">
        <h1 className="text-section md:text-display">{title}</h1>
        {lead && <p className="text-lead">{lead}</p>}
        {aside}
      </section>
      {status}
    </div>
    <div className="card p-6 md:p-8 flex flex-col gap-6">{children}</div>
  </div>
);
