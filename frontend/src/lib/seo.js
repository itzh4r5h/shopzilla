/**
 * Search and link-preview tags for each page.
 *
 * index.html holds the site-wide defaults. A public page exports
 * `handle.seo({ data, params, location })` and returns what it wants to say about
 * itself; <RouteSeo /> (src/router/RouteSeo.jsx) calls it after every navigation and
 * writes the result into <head>. Pages without one (cart, seller hub, sign in, errors)
 * get the defaults with `noindex`, so search engines leave them out.
 */

export const SITE_NAME = "ShopZilla";
export const DEFAULT_TITLE = "ShopZilla: many shops, one cart";
export const DEFAULT_DESCRIPTION =
  "Shop phones, fashion, home, grocery and more from independent shops across India. One cart, one payment, real reviews and free shipping over ₹500.";
const DEFAULT_IMAGE = "/brand/og-image.png";

/** "Red Block Heels" -> "Red Block Heels | ShopZilla". */
export const pageTitle = (title) => (title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE);

/** Squeezes text into one line of at most `max` characters, cut at a word. */
export const snippet = (text, max = 160) => {
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length)}…`;
};

const absolute = (url) => new URL(url, window.location.origin).href;

// <meta name|property="key"> is updated in place, or added once.
const setMeta = (attr, key, content) => {
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
};

const setCanonical = (href) => {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = href;
};

// The page's own structured data sits next to the site-wide block from index.html.
const setJsonLd = (data) => {
  let script = document.getElementById("page-jsonld");
  if (!data) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "page-jsonld";
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
};

/**
 * Writes one page's tags.
 * @param {object} seo { title, description, path, image, type, noindex, jsonLd }
 *   path: the canonical path (with any query that changes the content), defaults to the current path.
 */
export const applySeo = (seo, location) => {
  const title = pageTitle(seo.title);
  const description = seo.description || DEFAULT_DESCRIPTION;
  const url = absolute(seo.path ?? location.pathname);
  const image = absolute(seo.image || DEFAULT_IMAGE);

  document.title = title;
  setMeta("name", "description", description);
  setMeta("name", "robots", seo.noindex ? "noindex, follow" : "index, follow");
  setCanonical(url);

  setMeta("property", "og:type", seo.type ?? "website");
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", url);
  setMeta("property", "og:image", image);
  setMeta("property", "og:image:alt", seo.title || SITE_NAME);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", image);

  setJsonLd(seo.jsonLd ?? null);
};

/** What a page without its own `handle.seo` says: the defaults, kept out of search results. */
export const PRIVATE_PAGE = { noindex: true };

/** schema.org BreadcrumbList from [name, path] pairs. */
export const breadcrumbs = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: absolute(path),
  })),
});

export { absolute as absoluteUrl };
