// Each page file's chunk, by path. The router loads one on navigation; prefetchPages loads them early.
const modules = import.meta.glob(["../routes/**/*.{js,jsx}", "!../routes/root.jsx"]);
export const pageModule = (name) => {
  const load = modules[`../routes/${name}.jsx`] ?? modules[`../routes/${name}.js`];
  if (!load) throw new Error(`No route module ${name}`);
  return load;
};

/**
 * Downloads page chunks while the browser is idle, so a click only waits for data (and pages
 * show a skeleton for that). Shopper pages for everyone; the seller and admin hubs only for those roles.
 */
export const prefetchPages = (role) => {
  const wanted = (path) =>
    path.includes("/admin/") ? role === "admin"
    : path.includes("/seller/") || path.includes("/manage/") ? role === "seller" || role === "admin"
    : true;
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500));
  idle(() => {
    for (const [path, load] of Object.entries(modules)) if (wanted(path)) load().catch(() => {});
  });
};
