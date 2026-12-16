const { Product } = require("../models/product/product-model");
const { Category } = require("../models/product/category-model");
const { FRONTEND_URL } = require("../config/env");
const asyncHandler = require("../utils/async-handler");

// sitemap.xml for search engines: the public pages of the frontend, built from the database so a
// new product shows up without a deploy. nginx forwards /sitemap.xml here; robots.txt points to it.
// only what a visitor can open: active products, and the categories that have at least one of them.

// one sitemap file may hold 50,000 addresses
const MAX_URLS = 50000;

const escapeXml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

const day = (date) => new Date(date).toISOString().slice(0, 10);

const urlEntry = ({ path, lastmod, image, title }) =>
  [
    "  <url>",
    `    <loc>${escapeXml(FRONTEND_URL + path)}</loc>`,
    lastmod ? `    <lastmod>${day(lastmod)}</lastmod>` : null,
    image ? `    <image:image><image:loc>${escapeXml(image)}</image:loc><image:title>${escapeXml(title)}</image:title></image:image>` : null,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");

// first photo of a product: a general photo if it has one, else the first colour's
const firstPhoto = (media = []) =>
  (media.find((group) => !group.optionValue) ?? media[0])?.images?.[0]?.url ?? null;

exports.getSitemap = asyncHandler(async (req, res) => {
  const [products, categories] = await Promise.all([
    Product.find({ status: "active" })
      .select("name slug media category subcategory updatedAt")
      .sort({ updatedAt: -1 })
      .limit(MAX_URLS - 1000)
      .lean(),
    Category.find({ isActive: true }).select("parent updatedAt").lean(),
  ]);

  // a category page is only listed when it has products, and when its parent is still active
  const activeIds = new Set(categories.map((c) => String(c._id)));
  const newestIn = new Map();
  for (const product of products) {
    for (const id of [product.category, product.subcategory].map(String)) {
      if (!newestIn.has(id) || product.updatedAt > newestIn.get(id)) newestIn.set(id, product.updatedAt);
    }
  }
  const categoryEntries = categories
    .filter((c) => newestIn.has(String(c._id)) && (!c.parent || activeIds.has(String(c.parent))))
    .map((c) => ({
      path: c.parent ? `/products?category=${c.parent}&subcategory=${c._id}` : `/products?category=${c._id}`,
      lastmod: newestIn.get(String(c._id)),
    }));

  const newest = products[0]?.updatedAt;
  const entries = [
    { path: "/", lastmod: newest },
    { path: "/products", lastmod: newest },
    ...categoryEntries,
    ...products.map((p) => ({ path: `/products/${p.slug}`, lastmod: p.updatedAt, image: firstPhoto(p.media), title: p.name })),
    { path: "/privacy" },
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries.map(urlEntry),
    "</urlset>",
  ].join("\n");

  res.set("Content-Type", "application/xml; charset=utf-8");
  // crawlers may keep it for an hour; new products show up within that
  res.set("Cache-Control", "public, max-age=3600");
  res.status(200).send(xml);
});
