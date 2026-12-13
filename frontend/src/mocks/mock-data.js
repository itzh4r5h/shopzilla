/*
 * Seed data for mock mode, in the shapes of backend/docs/api-guide.md.
 * Everything here is fiction made for the preview: no real shops or people.
 *
 * Mock accounts. Sign in with one of these emails and any password; the
 * email decides the role. VITE_MOCK_ROLE (.env.mock) picks who is signed in
 * when the app starts ("user", "seller", "admin" or "none").
 *   buyer@shopzilla.example   role user
 *   seller@shopzilla.example  role seller (shop: Chai & Chill Store)
 *   admin@shopzilla.example   role admin
 */

let seq = 0x100;
export const oid = () => (seq++).toString(16).padStart(24, "0");
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// ---------- Categories (icons are Lucide names) ----------
const cat = (name, icon, subcategories) => {
  const _id = oid();
  return {
    _id,
    name,
    slug: slugify(name),
    icon,
    parent: null,
    isActive: true,
    options: [],
    specs: [],
    subcategories: subcategories.map((s) => ({
      _id: oid(),
      slug: slugify(s.name),
      parent: _id,
      isActive: true,
      options: [],
      specs: [],
      ...s,
    })),
  };
};

export const categories = [
  cat("Fashion", "shirt", [
    {
      name: "Hoodies",
      icon: "shirt",
      options: [
        { name: "Color", values: ["Pink", "Ink"] },
        { name: "Size", values: ["S", "M", "L", "XL"] },
      ],
      specs: [{ name: "Material", type: "select", values: ["Cotton", "Fleece"], unit: null, required: true, filterable: true }],
    },
    {
      name: "Sneakers",
      icon: "footprints",
      options: [
        { name: "Color", values: ["White", "Lime"] },
        { name: "Size", values: ["UK 7", "UK 8", "UK 9", "UK 10"] },
      ],
      specs: [{ name: "Sole", type: "text", values: [], unit: null, required: false, filterable: true }],
    },
  ]),
  cat("Electronics", "laptop", [
    {
      name: "Headphones",
      icon: "headphones",
      options: [{ name: "Color", values: ["Ink", "Paper"] }],
      specs: [
        { name: "Battery", type: "number", values: [], unit: "hours", required: true, filterable: true },
        { name: "Wireless", type: "boolean", values: [], unit: null, required: true, filterable: true },
      ],
    },
    {
      name: "Phones",
      icon: "smartphone",
      options: [
        { name: "Color", values: ["Black", "Mint"] },
        { name: "Storage", values: ["128 GB", "256 GB"] },
      ],
      specs: [{ name: "Screen", type: "number", values: [], unit: "inch", required: true, filterable: true }],
    },
  ]),
  cat("Home", "sofa", [
    {
      name: "Kitchen",
      icon: "cooking-pot",
      options: [{ name: "Color", values: ["Steel", "Pink"] }],
      specs: [{ name: "Capacity", type: "number", values: [], unit: "L", required: false, filterable: true }],
    },
    { name: "Furniture", icon: "armchair", options: [], specs: [{ name: "Wood", type: "text", values: [], unit: null, required: false, filterable: true }] },
  ]),
  cat("Groceries", "apple", [
    { name: "Fruit", icon: "cherry", options: [{ name: "Weight", values: ["500 g", "1 kg"] }], specs: [] },
    {
      name: "Staples",
      icon: "wheat",
      options: [{ name: "Weight", values: ["1 kg", "5 kg"] }],
      specs: [{ name: "Organic", type: "boolean", values: [], unit: null, required: false, filterable: true }],
    },
  ]),
];

const sub = (top, name) => {
  const t = categories.find((c) => c.name === top);
  return { top: t, sub: t.subcategories.find((s) => s.name === name) };
};

// ---------- Users and shops ----------
export const users = [
  { _id: oid(), name: "Aarav Mehta", email: "buyer@shopzilla.example", role: "user", profilePic: null, isVerified: true, orderedProducts: [], createdAt: daysAgo(120) },
  { _id: oid(), name: "Ishita Rao", email: "seller@shopzilla.example", role: "seller", profilePic: null, isVerified: true, orderedProducts: [], createdAt: daysAgo(300) },
  { _id: oid(), name: "Kabir Admin", email: "admin@shopzilla.example", role: "admin", profilePic: null, isVerified: true, orderedProducts: [], createdAt: daysAgo(500) },
  { _id: oid(), name: "Priya Shah", email: "priya@shopzilla.example", role: "user", profilePic: null, isVerified: true, orderedProducts: [], createdAt: daysAgo(40) },
  { _id: oid(), name: "Rohan Das", email: "rohan@shopzilla.example", role: "seller", profilePic: null, isVerified: true, orderedProducts: [], createdAt: daysAgo(210) },
  { _id: oid(), name: "Meera Iyer", email: "meera@shopzilla.example", role: "user", profilePic: null, isVerified: true, orderedProducts: [], createdAt: daysAgo(9) },
];
export const [buyer, seller, admin] = users;
const rohan = users[4];

export const shops = [
  {
    _id: oid(), user: seller._id, shopName: "Chai & Chill Store", shopSlug: "chai-and-chill-store",
    description: "Hoodies, kettles and good snacks, packed by hand in Pune.",
    address: { address: "Koregaon Park", city: "Pune", state: "Maharashtra", country: "India", pinCode: "411001" },
    phone: "9000000001", status: "approved", rejectionReason: null, reviewedAt: daysAgo(290), maxProducts: null, createdAt: daysAgo(295),
  },
  {
    _id: oid(), user: rohan._id, shopName: "Bandra Gadget Bazaar", shopSlug: "bandra-gadget-bazaar",
    description: "Headphones and phones, tested before they ship.",
    address: { address: "Hill Road", city: "Mumbai", state: "Maharashtra", country: "India", pinCode: "400050" },
    phone: "9000000002", status: "approved", rejectionReason: null, reviewedAt: daysAgo(200), maxProducts: 25, createdAt: daysAgo(205),
  },
  {
    _id: oid(), user: users[3]._id, shopName: "Priya's Pickles", shopSlug: "priyas-pickles",
    description: "Small-batch mango and lime pickles from my grandmother's recipe book.",
    address: { address: "Navrangpura", city: "Ahmedabad", state: "Gujarat", country: "India", pinCode: "380009" },
    phone: "9000000003", status: "pending", rejectionReason: null, reviewedAt: null, maxProducts: null, createdAt: daysAgo(2),
  },
];

export const addresses = {
  [buyer._id]: [
    { _id: oid(), address: "12 Carter Road, Bandra West", city: "Mumbai", state: "Maharashtra", country: "India", pinCode: "400050", mobileNumber: "9000000010", isDefault: true },
    { _id: oid(), address: "4th Cross, Indiranagar", city: "Bengaluru", state: "Karnataka", country: "India", pinCode: "560038", mobileNumber: "9000000011", isDefault: false },
  ],
};

// ---------- Products and variants ----------
const combos = (options) =>
  options.reduce((acc, o) => acc.flatMap((prev) => o.values.map((v) => [...prev, { name: o.name, value: v }])), [[]]);

const product = ({ name, brand, top, subName, owner, price, mrp, stock = 12, specs = [], description, rating, age = 5, status = "active" }) => {
  const { top: t, sub: s } = sub(top, subName);
  const _id = oid();
  const shop = shops.find((x) => x.user === owner._id);
  const vs = combos(s.options).map((optionValues, i) => ({
    _id: oid(),
    product: _id,
    seller: owner._id,
    optionValues,
    optionKey: optionValues.map((o) => o.value).join("|"),
    sku: `${brand.slice(0, 3).toUpperCase()}-${_id.slice(-4)}-${i + 1}`,
    price: price + i * Math.round(price * 0.04),
    mrp: mrp ? mrp + i * Math.round(mrp * 0.04) : null,
    stock: typeof stock === "function" ? stock(i) : stock,
    isActive: true,
    createdAt: daysAgo(age),
    updatedAt: daysAgo(age),
  }));
  return {
    _id,
    name,
    slug: slugify(name),
    description,
    brand,
    category: { _id: t._id, name: t.name, slug: t.slug },
    subcategory: { _id: s._id, name: s.name, slug: s.slug, specs: s.specs },
    seller: { _id: owner._id, name: owner.name },
    shop: { shopName: shop.shopName, shopSlug: shop.shopSlug, address: { city: shop.address.city, state: shop.address.state } },
    options: s.options,
    specs,
    media: [],
    rating: rating ?? { average: 0, count: 0 },
    status,
    createdAt: daysAgo(age),
    variants: vs,
  };
};

export const products = [
  product({
    name: "Heavyweight cotton hoodie", brand: "Loomline", top: "Fashion", subName: "Hoodies", owner: seller,
    price: 1899, mrp: 2499, stock: (i) => (i === 3 ? 0 : 8), specs: [{ name: "Material", value: "Cotton" }],
    description: "A 400 gsm brushed cotton hoodie with a double-layer hood and a kangaroo pocket that keeps its shape.",
    rating: { average: 4.6, count: 38 }, age: 2,
  }),
  product({
    name: "Over-ear wireless headphones", brand: "Sonique", top: "Electronics", subName: "Headphones", owner: rohan,
    price: 4499, mrp: 5999, specs: [{ name: "Battery", value: 40 }, { name: "Wireless", value: true }],
    description: "Forty hours a charge, soft protein-leather cushions and a fold-flat hinge for the bag.",
    rating: { average: 4.3, count: 112 }, age: 4,
  }),
  product({
    name: "Court low sneakers", brand: "Strada", top: "Fashion", subName: "Sneakers", owner: seller,
    price: 2799, mrp: 3299, stock: (i) => (i % 3 === 0 ? 0 : 5), specs: [{ name: "Sole", value: "Rubber cupsole" }],
    description: "Clean leather uppers on a stitched rubber cupsole, made to be worn every day.",
    rating: { average: 4.1, count: 54 }, age: 6,
  }),
  product({
    name: "Electric kettle, 1.5 L", brand: "Brewhaus", top: "Home", subName: "Kitchen", owner: seller,
    price: 1299, mrp: 1799, specs: [{ name: "Capacity", value: 1.5 }],
    description: "Boils a full jug in four minutes and switches itself off when it's dry.",
    rating: { average: 4.4, count: 76 }, age: 8,
  }),
  product({
    name: "Alphonso mangoes", brand: "Ratnagiri Farms", top: "Groceries", subName: "Fruit", owner: seller,
    price: 549, mrp: null, stock: 40, description: "Hand-picked and naturally ripened Alphonsos, packed in hay.",
    rating: { average: 4.8, count: 203 }, age: 1,
  }),
  product({
    name: "Compact phone, 6.1 inch", brand: "Nimbus", top: "Electronics", subName: "Phones", owner: rohan,
    price: 32999, mrp: 36999, stock: (i) => (i === 0 ? 0 : 3), specs: [{ name: "Screen", value: 6.1 }],
    description: "A one-hand phone with a bright OLED screen and a camera that handles low light.",
    rating: { average: 4.2, count: 61 }, age: 11,
  }),
  product({
    name: "Teak reading armchair", brand: "Woodnest", top: "Home", subName: "Furniture", owner: seller,
    price: 14999, mrp: 18999, stock: 2, specs: [{ name: "Wood", value: "Teak" }],
    description: "Solid teak frame, a deep seat and a cushion you can take off and wash.",
    rating: { average: 4.7, count: 19 }, age: 14,
  }),
  product({
    name: "Organic basmati rice", brand: "Doon Valley", top: "Groceries", subName: "Staples", owner: seller,
    price: 189, mrp: 220, stock: 60, specs: [{ name: "Organic", value: true }],
    description: "Long-grain basmati aged for a year, grown without pesticides in the Doon valley.",
    rating: { average: 4.5, count: 340 }, age: 3,
  }),
  product({
    name: "Studio monitor headphones", brand: "Sonique", top: "Electronics", subName: "Headphones", owner: rohan,
    price: 6999, mrp: 7999, stock: 0, specs: [{ name: "Battery", value: 30 }, { name: "Wireless", value: true }],
    description: "Flat, honest sound for mixing, with a coiled cable for the desk.",
    rating: { average: 4.0, count: 22 }, age: 20,
  }),
  product({
    name: "Fleece zip hoodie", brand: "Loomline", top: "Fashion", subName: "Hoodies", owner: seller,
    price: 2199, mrp: 2799, stock: 6, specs: [{ name: "Material", value: "Fleece" }],
    description: "A brushed fleece zip-up for cold mornings, with deep hand-warmer pockets.",
    rating: { average: 0, count: 0 }, age: 1, status: "draft",
  }),
];

export const variants = products.flatMap((p) => p.variants);

// ---------- Reviews ----------
const reviewers = [users[3], users[5], buyer];
export const reviews = products.slice(0, 6).flatMap((p, pi) =>
  [
    { rating: 5, comment: "Exactly as described and it arrived two days early." },
    { rating: 4, comment: "Good quality for the price. The box was a bit dented." },
    { rating: 4, comment: "" },
  ].map((r, i) => ({
    _id: oid(),
    product: p._id,
    user: { _id: reviewers[i]._id, name: reviewers[i].name, profilePic: null },
    rating: r.rating - (pi % 2 && i === 2 ? 1 : 0),
    comment: r.comment,
    createdAt: daysAgo(3 + i * 4),
    updatedAt: daysAgo(3 + i * 4),
  }))
);

// ---------- Orders ----------
export const STATUS_FLOW = ["confirmed", "processing", "shipped", "dispatched", "out for delivery", "delivered"];
const { _id: _a, isDefault: _d, ...firstAddress } = addresses[buyer._id][0];
const shipTo = { name: buyer.name, ...firstAddress };

const order = (items, status, age) => {
  const owner = users.find((u) => u._id === items[0].p.seller._id);
  const lines = items.map(({ p, vi = 0, qty = 1 }) => {
    const v = p.variants[vi];
    return {
      variant: v._id, product: p._id, name: p.name, slug: p.slug, optionValues: v.optionValues, sku: v.sku,
      image: null, price: v.price, mrp: v.mrp, quantity: qty, commission: Math.round(v.price * qty * 0.1),
    };
  });
  const itemsPrice = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const shippingPrice = itemsPrice > 500 ? 0 : 79;
  const commission = lines.reduce((s, l) => s + l.commission, 0);
  const upto = status === "cancelled" ? 1 : STATUS_FLOW.indexOf(status) + 1;
  const statusHistory = STATUS_FLOW.slice(0, upto).map((s, i) => ({ status: s, at: daysAgo(age - i * 0.8) }));
  if (status === "cancelled") statusHistory.push({ status: "cancelled", at: daysAgo(age - 1) });
  return {
    _id: oid(), user: buyer._id, seller: owner._id,
    shopName: shops.find((s) => s.user === owner._id).shopName,
    payment: oid(), items: lines, shippingAddress: shipTo,
    itemsPrice, shippingPrice, totalPrice: itemsPrice + shippingPrice, commission,
    sellerEarnings: itemsPrice + shippingPrice - commission,
    status, isPaid: true, statusHistory,
    cancelReason: status === "cancelled" ? "cancelled by the shop: out of stock" : null,
    createdAt: daysAgo(age), updatedAt: daysAgo(Math.max(0, age - upto)),
  };
};

export const orders = [
  order([{ p: products[0], vi: 1, qty: 1 }, { p: products[3] }], "shipped", 4),
  order([{ p: products[1], qty: 1 }], "delivered", 18),
  order([{ p: products[4], qty: 2 }, { p: products[7], qty: 3 }], "processing", 1),
  order([{ p: products[2], vi: 2 }], "cancelled", 25),
  order([{ p: products[6] }], "confirmed", 0.3),
];
// The buyer received the headphones, so they may review them.
buyer.orderedProducts = [products[1]._id];

// ---------- Earnings ----------
export const earningsRows = (by, year, scale = 1) => {
  const make = (key, i) => {
    const sales = Math.round((18000 + ((i * 7919) % 23000)) * scale);
    const commission = Math.round(sales * 0.1);
    return { [key]: i, orders: Math.round(sales / 1450), sales, commission, sellerEarnings: sales - commission };
  };
  if (by === "year") return [2024, 2025, 2026].map((y) => make("year", y));
  if (by === "day") return Array.from({ length: 28 }, (_, i) => make("day", i + 1));
  const upto = Number(year) === new Date().getFullYear() ? new Date().getMonth() + 1 : 12;
  return Array.from({ length: upto }, (_, i) => make("month", i + 1));
};

export const settings = { maxProductsPerSeller: 10 };
