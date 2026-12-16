import { Link } from "react-router";
import { PageHeader } from "../ui/PageHeader";

// Written in ASD-STE100 Simplified Technical English: short sentences, one instruction per sentence.
// Every fact here must match what the backend does. When the backend changes, change this page and its date.
const UPDATED = "15 December 2026";

export const handle = {
  seo: () => ({
    title: "Privacy policy",
    description: "Which data ShopZilla keeps, why we keep it, who can see it and how to remove it.",
    path: "/privacy",
  }),
};

const SECTIONS = [
  {
    id: "data",
    title: "The data that we keep",
    items: [
      ["Your account", "We keep your name, your email address and your profile picture, if you add one."],
      ["Your password", "We keep only a scrambled form of your password (a hash). We cannot read your password."],
      ["Google sign-in", "If you sign in with Google, we get your name, your email address and an ID for your Google account. We do not get your Google password."],
      ["Addresses", "We keep the addresses that you add: address, city, state, country, PIN code and mobile number. You can add a maximum of 5."],
      ["Cart and orders", "We keep your cart, your orders and a copy of the shipping address of each order."],
      ["Payments", "We keep the amount and the status of each payment. Razorpay collects your card, UPI or bank details. We do not get these details."],
      ["Reviews", "We keep the rating and the comment that you write for a product."],
      ["Shops", "If you apply to sell, we keep your shop name, the shop description, the shop address and a phone number."],
    ],
  },
  {
    id: "use",
    title: "How we use your data",
    items: [
      ["To sign you in", "We use your email address and your password, or your Google account, to sign you in."],
      ["To send your orders", "We give your shipping address to the shops that you buy from."],
      ["To send emails", "We send emails only for your account: the link to verify your email, codes to reset your password or change your email, and news about your shop application."],
      ["To keep your account safe", "We count failed sign-in attempts. After 5 failed attempts, we lock the account for 15 minutes."],
    ],
    note: "We do not sell your data. We do not send advertising emails.",
  },
  {
    id: "who",
    title: "Who can see your data",
    items: [
      ["Shops", "When you order from a shop, that shop sees your name, your email address and the shipping address of the order."],
      ["All visitors", "Your name, your profile picture and your review are public on the product page."],
      ["Admins", "ShopZilla admins can see account data. They use it to manage users, shops and orders."],
      ["Service providers", "These companies do work for us. They get only the data that they need for that work."],
    ],
    providers: [
      ["Razorpay", "collects your payment."],
      ["Google", "signs you in, if you use Google sign-in."],
      ["Resend", "sends our emails."],
      ["ImageKit", "keeps profile pictures and product photos."],
      ["Cloudflare", "connects your browser to our server."],
      ["Fontshare", "supplies the fonts of the site."],
    ],
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    items: [
      ["One cookie", "We use one cookie to keep you signed in. JavaScript on the page cannot read it. It stops when you sign out, or after a fixed number of days."],
      ["Browser storage", "Your browser keeps some wait times, for example the time before you can ask for a new code."],
    ],
    note: "We do not use cookies for tracking or advertising.",
  },
  {
    id: "keep",
    title: "How long we keep your data",
    items: [
      ["Accounts that are not verified", "We delete an account if its email is not verified in 7 days."],
      ["Links and codes", "A verification link works for 24 hours. A code works for 10 minutes."],
      ["Your account", "We keep your account until it is deleted."],
      ["After deletion", "We delete your account, your addresses, your cart and your reviews. Past orders and payments stay as records, because shops need them."],
    ],
  },
  {
    id: "choices",
    title: "What you can do",
    items: [
      ["Change your data", "Go to your profile. There you can change your name, email address, profile picture, password and addresses."],
      ["Remove a review", "Open the product page and delete your review."],
      ["Delete your account", "Send us a message (see below). We cannot delete an account while it has an order that is not delivered."],
    ],
  },
];

const Row = ([term, text]) => (
  <li key={term} className="flex flex-col gap-1 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
    <span className="font-semibold text-ink">{term}</span>
    <span>{text}</span>
  </li>
);

export const Component = () => (
  <div className="wrap pt-10">
    <PageHeader title="Privacy policy." lead="This page tells you which data ShopZilla keeps, why we keep it and who can see it." />
    <p className="text-label text-muted -mt-3 pb-6">Last change: {UPDATED}</p>

    <div className="grid gap-8 lg:grid-cols-[14rem_1fr] lg:items-start">
      <nav aria-label="On this page" className="lg:sticky lg:top-24">
        <p className="text-label text-muted pb-2">On this page</p>
        <ol className="flex flex-col gap-2">
          {SECTIONS.map((s) => (
            <li key={s.id}><a className="link" href={`#${s.id}`}>{s.title}</a></li>
          ))}
          <li><a className="link" href="#contact">Contact us</a></li>
        </ol>
      </nav>

      <div className="card flex flex-col gap-8 p-5 sm:p-8 max-w-[52rem]">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="flex flex-col gap-4 scroll-mt-24">
            <h2 id={`${s.id}-title`} className="h-heading">{s.title}</h2>
            <ul className="flex flex-col gap-4">{s.items.map(Row)}</ul>
            {s.providers && (
              <ul className="flex flex-col gap-2 border-t-2 border-dashed border-rule pt-4">
                {s.providers.map(([name, job]) => (
                  <li key={name}><span className="font-semibold text-ink">{name}</span> {job}</li>
                ))}
              </ul>
            )}
            {s.note && <p className="font-semibold text-ink">{s.note}</p>}
          </section>
        ))}

        <section id="contact" aria-labelledby="contact-title" className="flex flex-col gap-4 scroll-mt-24 border-t-2 border-dashed border-rule pt-8">
          <h2 id="contact-title" className="h-heading">Contact us</h2>
          <p>
            Do you have a question about your data? Do you want us to delete your account? Send a message to{" "}
            <a className="link" href="https://x.com/itzh4r5h" target="_blank" rel="noreferrer">Harsh on X</a> or{" "}
            <a className="link" href="https://www.linkedin.com/in/itzh4r5h" target="_blank" rel="noreferrer">Harsh on LinkedIn</a>.
          </p>
          <p>When we change this policy, we change the date at the top of this page.</p>
          <Link className="link w-fit" to="/">Go to the home page</Link>
        </section>
      </div>
    </div>
  </div>
);
