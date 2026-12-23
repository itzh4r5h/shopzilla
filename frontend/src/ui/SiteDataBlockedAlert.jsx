import { Alert } from "./Alert";

/**
 * Beside the sign-in and sign-up forms when the browser blocks cookies (lib/storage `siteDataBlocked`).
 * A site cannot lift that block itself, so this says where to allow them and reloads to check again.
 */
export const SiteDataBlockedAlert = () => (
  <Alert
    panel
    tone="warning"
    title="Allow cookies to sign in."
    action={<button type="button" className="link" onClick={() => window.location.reload()}>I allowed them, reload</button>}
  >
    Your browser is blocking cookies for ShopZilla, and signing in needs them. Tap the icon left of the address, open the site settings and allow cookies. If you came from another app, open the page in Chrome or Safari.
  </Alert>
);
