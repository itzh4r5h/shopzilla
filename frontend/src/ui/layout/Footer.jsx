import { Link } from "react-router";

/** Ink footer with the big wordmark, as in the approved preview. */
export const Footer = ({ user }) => (
  <footer className="on-color bg-inverse text-on-inverse mt-16">
    <div className="wrap py-12 md:py-16 flex flex-wrap items-end justify-between gap-8">
      <p className="font-display text-display md:text-hero leading-none">ShopZilla</p>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
        <li><Link className="link" to="/products">All products</Link></li>
        <li><Link className="link" to="/orders">Your orders</Link></li>
        {(!user || user.role === "user") && <li><Link className="link" to="/sell">Sell on ShopZilla</Link></li>}
      </ul>
    </div>
  </footer>
);
