import { Alert } from "./Alert";

/** Beside the sign-in and sign-up forms when the browser blocks cookies (lib/storage `siteDataBlocked`). */
export const SiteDataBlockedAlert = () => (
  <Alert panel tone="warning" title="Your browser is blocking cookies for ShopZilla.">
    Signing in needs them. Allow cookies for this site in your browser's site settings, or open the page in Chrome or Safari if you came from another app.
  </Alert>
);
