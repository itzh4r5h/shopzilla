/*
 * Mock mode: an axios adapter that answers every API call from mock-data.js,
 * in the envelope and shapes of backend/docs/api-guide.md. Turned on by
 * VITE_MOCK_API=true (`npm run dev:mock`, which loads .env.mock).
 * Writes change the in-memory data until the page reloads. Payments are
 * refused on purpose.
 */
import * as db from "./mock-data";

export const isMockMode = import.meta.env.VITE_MOCK_API === "true";

// ---------- session ----------
const startRole = import.meta.env.VITE_MOCK_ROLE ?? "admin";
let sessionId = db.users.find((u) => u.role === startRole && u.email.endsWith("@shopzilla.example"))?._id ?? null;
const me = () => db.users.find((u) => u._id === sessionId) ?? null;
const carts = { [db.buyer._id]: [] };
const myCart = () => (carts[sessionId] ??= []);
// Two things already in the buyer's cart, and the admin's, so the badge shows.
for (const id of [db.buyer._id, db.admin._id]) {
  carts[id] = [
    { variant: db.products[0].variants[1]._id, quantity: 1, addedAt: new Date().toISOString() },
    { variant: db.products[1].variants[0]._id, quantity: 2, addedAt: new Date().toISOString() },
    { variant: db.products[8].variants[0]._id, quantity: 1, addedAt: new Date().toISOString() },
  ];
}

// ---------- helpers ----------
class MockError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new MockError(status, message);
};
const ok = (data, message = null, status = 200) => ({ data, message, status });
const requireUser = () => me() ?? fail(401, "please sign in");
const requireRole = (...roles) => {
  const u = requireUser();
  if (!roles.includes(u.role)) fail(404, "invalid url");
  return u;
};
const NOTE = " (mock mode, nothing was sent)";

const userPayload = (u = me()) => ({
  user: { ...u, shippingAddress: db.addresses[u._id] ?? [] },
  isPasswordExists: true,
});

const pageOf = (list, q, defLimit = 20) => {
  const page = Math.max(1, Number(q.page) || 1);
  const limit = Math.min(50, Number(q.limit) || defLimit);
  const total = list.length;
  return { items: list.slice((page - 1) * limit, page * limit), page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
};
const spread = (key, list, q, lim) => {
  const { items, ...p } = pageOf(list, q, lim);
  return { [key]: items, ...p };
};
const nested = (key, list, q, lim) => {
  const { items, ...pagination } = pageOf(list, q, lim);
  return { [key]: items, pagination };
};

const findProduct = (id) => db.products.find((p) => p._id === id || p.slug === id) ?? fail(404, "product not found");
const activeVariants = (p) => p.variants.filter((v) => v.isActive).sort((a, b) => a.price - b.price);
const imageOf = (p) => p.media.find((m) => m.images.length)?.images[0]?.url ?? null;
const priceRange = (p) => {
  const prices = activeVariants(p).map((v) => v.price);
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : { min: 0, max: 0 };
};
const inStock = (p) => activeVariants(p).some((v) => v.stock > 0);
const card = (p) => ({
  _id: p._id, name: p.name, slug: p.slug, brand: p.brand, priceRange: priceRange(p),
  inStock: inStock(p), rating: p.rating, createdAt: p.createdAt, image: imageOf(p),
});
const manageCard = (p) => ({ ...card(p), status: p.status, seller: p.seller, category: p.category, subcategory: p.subcategory });
const fullProduct = (p) => {
  const { variants: _v, shop: _s, ...rest } = p;
  return { ...rest, priceRange: priceRange(p), inStock: inStock(p) };
};

const variantById = (id) => db.variants.find((v) => v._id === id);
const productOfVariant = (v) => db.products.find((p) => p._id === v.product);

const cartPayload = () => {
  const items = myCart()
    .map((it) => {
      const v = variantById(it.variant);
      if (!v) return null;
      const p = productOfVariant(v);
      const short = v.stock < it.quantity;
      const available = p.status === "active" && v.isActive && v.stock > 0 && !short;
      return {
        variant: v._id,
        product: { _id: p._id, name: p.name, slug: p.slug, brand: p.brand },
        optionValues: v.optionValues, sku: v.sku, image: imageOf(p),
        price: v.price, mrp: v.mrp, stock: v.stock, quantity: it.quantity, lineTotal: v.price * it.quantity,
        available,
        message: v.stock === 0 ? "out of stock" : short ? `only ${v.stock} left in stock` : null,
        addedAt: it.addedAt,
      };
    })
    .filter(Boolean);
  const counted = items.filter((i) => i.available);
  const subtotal = counted.reduce((s, i) => s + i.lineTotal, 0);
  const mrpTotal = counted.reduce((s, i) => s + (i.mrp ?? i.price) * i.quantity, 0);
  return {
    cart: {
      items,
      summary: {
        itemsCount: counted.length,
        totalQuantity: counted.reduce((s, i) => s + i.quantity, 0),
        subtotal, mrpTotal, savings: mrpTotal - subtotal,
      },
    },
  };
};

const shopOf = (userId) => db.shops.find((s) => s.user === userId);
const ownsProduct = (scope, p) => scope === "admin" || p.seller._id === sessionId;
const scopeUser = (scope) => (scope === "admin" ? requireRole("admin") : requireRole("seller", "admin"));

const listProductsFor = (scope, q) => {
  let list = db.products.filter((p) => ownsProduct(scope, p));
  if (q.seller) list = list.filter((p) => p.seller._id === q.seller);
  if (q.status) list = list.filter((p) => p.status === q.status);
  if (q.inStock) list = list.filter((p) => inStock(p) === (q.inStock === "true"));
  if (q.q) list = list.filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(q.q.toLowerCase()));
  return list;
};

const productStats = (list) => ({
  products: {
    draft: list.filter((p) => p.status === "draft").length,
    active: list.filter((p) => p.status === "active").length,
    archived: list.filter((p) => p.status === "archived").length,
    total: list.length,
  },
  variants: {
    total: list.flatMap((p) => p.variants).length,
    inStock: list.flatMap((p) => p.variants).filter((v) => v.stock > 0).length,
    outOfStock: list.flatMap((p) => p.variants).filter((v) => v.stock === 0).length,
  },
});

const earnings = (q, scale) => {
  const by = q.by ?? "month";
  const year = Number(q.year) || new Date().getFullYear();
  const month = Number(q.month) || new Date().getMonth() + 1;
  const periods = db.earningsRows(by, year, scale);
  const total = periods.reduce(
    (t, r) => ({ orders: t.orders + r.orders, sales: t.sales + r.sales, commission: t.commission + r.commission, sellerEarnings: t.sellerEarnings + r.sellerEarnings }),
    { orders: 0, sales: 0, commission: 0, sellerEarnings: 0 }
  );
  return { commissionPercent: 10, by, ...(by !== "year" ? { year } : {}), ...(by === "day" ? { month } : {}), total, periods };
};

const orderListItem = (o) => ({
  _id: o._id, seller: o.seller, shopName: o.shopName,
  items: o.items.map((i) => ({ name: i.name, image: i.image, quantity: i.quantity })),
  totalPrice: o.totalPrice, status: o.status, isPaid: o.isPaid, createdAt: o.createdAt,
});

const allCategories = () => db.categories;
const findCategory = (id) => {
  for (const c of db.categories) {
    if (c._id === id) return c;
    const s = c.subcategories.find((x) => x._id === id);
    if (s) return s;
  }
  return fail(404, "category not found");
};
const activeTree = () =>
  db.categories.filter((c) => c.isActive).map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => s.isActive) }));

const filesFrom = (body) => (body instanceof FormData ? body.getAll("images").concat(body.getAll("image")) : []);

// ---------- products: shared by /seller and /admin ----------
const manageRoutes = (scope) => {
  const P = `^${scope}/products`;
  return [
    ["get", new RegExp(`${P}$`), ({ q }) => (scopeUser(scope), ok(spread("products", listProductsFor(scope, q).map(manageCard), q)))],
    ["get", new RegExp(`${P}/stats$`), () => (scopeUser(scope), ok(productStats(listProductsFor(scope, {}))))],
    ...(scope === "seller"
      ? [["post", new RegExp(`${P}$`), ({ body }) => {
          // Admins may create too, with no limit (seller-admin-controller createProduct).
          const u = requireRole("seller", "admin");
          const limit = shopOf(u._id)?.maxProducts ?? db.settings.maxProductsPerSeller;
          if (u.role !== "admin" && db.products.filter((p) => p.seller._id === u._id).length >= limit)
            fail(403, `you can have at most ${limit} products, delete one or ask an admin for a higher limit`);
          const top = findCategory(body.category);
          const subc = findCategory(body.subcategory);
          const shop = shopOf(u._id);
          const p = {
            _id: db.oid(), name: body.name, slug: body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            description: body.description, brand: body.brand ?? "",
            category: { _id: top._id, name: top.name, slug: top.slug },
            subcategory: { _id: subc._id, name: subc.name, slug: subc.slug, specs: subc.specs },
            seller: { _id: u._id, name: u.name },
            shop: shop ? { shopName: shop.shopName, shopSlug: shop.shopSlug, address: { city: shop.address.city, state: shop.address.state } } : null,
            options: body.options ?? [], specs: body.specs ?? [], media: [],
            rating: { average: 0, count: 0 }, status: "draft", createdAt: new Date().toISOString(), variants: [],
          };
          db.products.unshift(p);
          return ok({ product: fullProduct(p) }, "product created as a draft" + NOTE, 201);
        }]]
      : []),
    ["get", new RegExp(`${P}/([^/]+)$`), ({ m }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      if (!ownsProduct(scope, p)) fail(404, "product not found");
      return ok({ product: fullProduct(p), variants: p.variants });
    }],
    ["patch", new RegExp(`${P}/([^/]+)$`), ({ m, body }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      Object.assign(p, body);
      return ok({ product: fullProduct(p) }, "product saved" + NOTE);
    }],
    ["patch", new RegExp(`${P}/([^/]+)/status$`), ({ m, body }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      if (body.status === "active") {
        if (!p.variants.some((v) => v.isActive)) fail(400, "add at least one active variant before publishing");
        if (!p.media.some((g) => g.images.length)) fail(400, "add at least one image before publishing");
      }
      p.status = body.status;
      return ok({ product: fullProduct(p) }, `product ${body.status === "active" ? "published" : body.status === "archived" ? "archived" : "moved to drafts"}` + NOTE);
    }],
    ["delete", new RegExp(`${P}/([^/]+)$`), ({ m }) => {
      scopeUser(scope);
      const i = db.products.findIndex((p) => p._id === m[1]);
      if (i < 0) fail(404, "product not found");
      db.products.splice(i, 1);
      return ok(null, "product deleted" + NOTE);
    }],
    ["post", new RegExp(`${P}/([^/]+)/images$`), ({ m, body }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      const files = filesFrom(body);
      const count = p.media.reduce((s, g) => s + g.images.length, 0);
      if (count + files.length > 10) fail(400, `a product can have at most 10 images, you can add ${10 - count} more`);
      const optionValue = (body instanceof FormData && body.get("optionValue")) || null;
      let group = p.media.find((g) => g.optionValue === optionValue);
      if (!group) p.media.push((group = { optionValue, images: [] }));
      for (const f of files) group.images.push({ url: URL.createObjectURL(f), fileId: db.oid() });
      return ok({ media: p.media }, "images uploaded" + NOTE, 201);
    }],
    ["delete", new RegExp(`${P}/([^/]+)/images/([^/]+)$`), ({ m }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      for (const g of p.media) g.images = g.images.filter((im) => im.fileId !== m[2]);
      p.media = p.media.filter((g) => g.images.length);
      return ok({ media: p.media }, "image deleted" + NOTE);
    }],
    ["get", new RegExp(`${P}/([^/]+)/variants$`), ({ m }) => (scopeUser(scope), ok({ variants: findProduct(m[1]).variants }))],
    ["post", new RegExp(`${P}/([^/]+)/variants$`), ({ m, body }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      const key = body.optionValues.map((o) => o.value).join("|");
      if (p.variants.some((v) => v.optionKey === key)) fail(409, "a variant with these options already exists");
      if (body.mrp != null && Number(body.mrp) < Number(body.price)) fail(400, "mrp can't be less than the price");
      const v = {
        _id: db.oid(), product: p._id, seller: p.seller._id, optionValues: body.optionValues, optionKey: key,
        sku: body.sku || `${p.brand.slice(0, 3).toUpperCase()}-${p._id.slice(-4)}-${p.variants.length + 1}`,
        price: Number(body.price), mrp: body.mrp != null && body.mrp !== "" ? Number(body.mrp) : null,
        stock: Number(body.stock ?? 0), isActive: body.isActive ?? true,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      p.variants.push(v);
      db.variants.push(v);
      return ok({ variant: v }, "variant added" + NOTE, 201);
    }],
    ["patch", new RegExp(`${P}/([^/]+)/variants/([^/]+)/stock$`), ({ m, body }) => {
      scopeUser(scope);
      const v = findProduct(m[1]).variants.find((x) => x._id === m[2]) ?? fail(404, "variant not found");
      v.stock = Number(body.stock);
      return ok({ variant: v }, "stock updated" + NOTE);
    }],
    ["patch", new RegExp(`${P}/([^/]+)/variants/([^/]+)$`), ({ m, body }) => {
      scopeUser(scope);
      const v = findProduct(m[1]).variants.find((x) => x._id === m[2]) ?? fail(404, "variant not found");
      Object.assign(v, body, { updatedAt: new Date().toISOString() });
      return ok({ variant: v }, "variant saved" + NOTE);
    }],
    ["delete", new RegExp(`${P}/([^/]+)/variants/([^/]+)$`), ({ m }) => {
      scopeUser(scope);
      const p = findProduct(m[1]);
      if (p.status === "active" && p.variants.filter((v) => v.isActive && v._id !== m[2]).length === 0)
        fail(400, "an active product must keep at least one active variant");
      p.variants = p.variants.filter((v) => v._id !== m[2]);
      return ok(null, "variant deleted" + NOTE);
    }],
    ["get", new RegExp(`^${scope}/variants/out-of-stock$`), ({ q }) => {
      scopeUser(scope);
      const list = listProductsFor(scope, {}).flatMap((p) =>
        p.variants.filter((v) => v.stock === 0).map((v) => ({ ...v, product: { _id: p._id, name: p.name, slug: p.slug, status: p.status } }))
      );
      return ok(spread("variants", list, q));
    }],
  ];
};

// ---------- route table: [method, pattern, handler({ m, q, body })] ----------
const routes = [
  // auth
  ["post", /^users\/signup$/, ({ body }) => ok({ email: body.email, retryAfter: 60 }, "check your email for the verification link" + NOTE, 201)],
  ["post", /^users\/verify-email$/, () => {
    sessionId = db.buyer._id;
    return ok(userPayload(), "email verified, you're signed in" + NOTE);
  }],
  ["post", /^users\/verify-email\/resend$/, ({ body }) => ok({ email: body.email, retryAfter: 60 }, "if that account exists, a new link is on its way" + NOTE)],
  ["post", /^users\/signin$/, ({ body }) => {
    const u = db.users.find((x) => x.email === String(body.email).toLowerCase()) ?? fail(401, "invalid credentials");
    sessionId = u._id;
    return ok(userPayload(u), "signed in" + NOTE);
  }],
  ["post", /^users\/signout$/, () => {
    sessionId = null;
    return ok(null, "signed out");
  }],
  ["post", /^users\/password\/forgot$/, ({ body }) => ok({ email: body.email, retryAfter: 60 }, "we've emailed you a 6-digit code" + NOTE)],
  ["patch", /^users\/password\/reset$/, ({ body }) => {
    if (!/^\d{6}$/.test(body.otp ?? "")) fail(400, "invalid otp, 4 attempts left");
    return ok(null, "password reset, please sign in" + NOTE);
  }],
  ["get", /^users\/me$/, () => (requireUser(), ok(userPayload()))],

  // profile
  ["patch", /^users\/name$/, ({ body }) => {
    requireUser().name = body.name;
    return ok({ user: userPayload().user }, "name updated" + NOTE);
  }],
  ["post", /^users\/email\/change$/, ({ body }) => (requireUser(), ok({ email: body.newEmail, retryAfter: 60 }, `we've sent a code to ${body.newEmail}` + NOTE))],
  ["patch", /^users\/email$/, ({ body }) => {
    const u = requireUser();
    if (!/^\d{6}$/.test(body.otp ?? "")) fail(400, "invalid otp, 4 attempts left");
    u.email = u.pendingEmail ?? u.email;
    return ok({ user: userPayload().user }, "email changed" + NOTE);
  }],
  ["delete", /^users\/email\/change$/, () => ok(null, "email change cancelled")],
  ["patch", /^users\/profile-pic$/, ({ body }) => {
    const u = requireUser();
    const [file] = filesFrom(body);
    if (file) u.profilePic = { url: URL.createObjectURL(file), fileId: db.oid() };
    return ok(userPayload(), "profile picture updated" + NOTE);
  }],
  ["patch", /^users\/password$/, () => (requireUser(), ok(userPayload(), "password changed, other sessions were signed out" + NOTE))],
  ["patch", /^users\/password\/new$/, () => (requireUser(), ok(userPayload(), "password created" + NOTE))],

  // addresses
  ["get", /^users\/address$/, () => ok({ addresses: db.addresses[requireUser()._id] ?? [] })],
  ["post", /^users\/address$/, ({ body }) => {
    const list = (db.addresses[requireUser()._id] ??= []);
    if (list.length >= 5) fail(400, "you can save at most 5 addresses");
    const address = { _id: db.oid(), ...body, isDefault: list.length === 0 };
    list.push(address);
    return ok({ address }, "address added" + NOTE, 201);
  }],
  ["patch", /^users\/address\/([^/]+)\/default$/, ({ m }) => {
    const list = db.addresses[requireUser()._id] ?? [];
    list.forEach((a) => (a.isDefault = a._id === m[1]));
    return ok({ addresses: list }, "default address changed" + NOTE);
  }],
  ["patch", /^users\/address\/([^/]+)$/, ({ m, body }) => {
    const a = (db.addresses[requireUser()._id] ?? []).find((x) => x._id === m[1]) ?? fail(404, "address not found");
    Object.assign(a, body);
    return ok({ address: a }, "address saved" + NOTE);
  }],
  ["delete", /^users\/address\/([^/]+)$/, ({ m }) => {
    const u = requireUser();
    let list = db.addresses[u._id] ?? [];
    const wasDefault = list.find((a) => a._id === m[1])?.isDefault;
    list = db.addresses[u._id] = list.filter((a) => a._id !== m[1]);
    if (wasDefault && list[0]) list[0].isDefault = true;
    return ok({ addresses: list }, "address deleted" + NOTE);
  }],

  // cart
  ["get", /^users\/cart$/, () => (requireUser(), ok(cartPayload()))],
  ["post", /^users\/cart\/items$/, ({ body }) => {
    requireUser();
    const v = variantById(body.variantId) ?? fail(404, "variant not found");
    if (productOfVariant(v).seller._id === sessionId) fail(400, "you can't buy your own product");
    const cart = myCart();
    const line = cart.find((i) => i.variant === v._id);
    const qty = (line?.quantity ?? 0) + Number(body.quantity ?? 1);
    if (qty > 10) fail(400, "you can add at most 10 of one item");
    if (line) line.quantity = qty;
    else cart.push({ variant: v._id, quantity: qty, addedAt: new Date().toISOString() });
    return ok(cartPayload(), "added to your cart" + NOTE);
  }],
  ["patch", /^users\/cart\/items\/([^/]+)$/, ({ m, body }) => {
    requireUser();
    const line = myCart().find((i) => i.variant === m[1]) ?? fail(404, "that item isn't in your cart");
    line.quantity = Math.min(10, Math.max(1, Number(body.quantity)));
    return ok(cartPayload(), "quantity updated" + NOTE);
  }],
  ["delete", /^users\/cart\/items\/([^/]+)$/, ({ m }) => {
    requireUser();
    carts[sessionId] = myCart().filter((i) => i.variant !== m[1]);
    return ok(cartPayload(), "removed from your cart" + NOTE);
  }],
  ["delete", /^users\/cart$/, () => {
    requireUser();
    carts[sessionId] = [];
    return ok(cartPayload(), "cart emptied" + NOTE);
  }],

  // catalog
  ["get", /^categories$/, () => ok({ categories: activeTree() })],
  ["get", /^categories\/([^/]+)$/, ({ m }) => ok({ category: findCategory(m[1]) })],
  ["get", /^products$/, ({ q }) => {
    let list = db.products.filter((p) => p.status === "active");
    if (q.q) {
      const words = q.q.toLowerCase().split(/\s+/);
      list = list.filter((p) => words.every((w) => `${p.name} ${p.brand} ${p.category.name} ${p.subcategory.name}`.toLowerCase().includes(w)));
    }
    if (q.category) list = list.filter((p) => p.category._id === q.category);
    if (q.subcategory) list = list.filter((p) => p.subcategory._id === q.subcategory);
    if (q.brand) list = list.filter((p) => q.brand.split(",").includes(p.brand));
    if (q.minPrice) list = list.filter((p) => priceRange(p).max >= Number(q.minPrice));
    if (q.maxPrice) list = list.filter((p) => priceRange(p).min <= Number(q.maxPrice));
    if (q.inStock === "true") list = list.filter(inStock);
    if (q.rating) list = list.filter((p) => p.rating.average >= Number(q.rating));
    for (const [k, v] of Object.entries(q)) {
      if (k.startsWith("spec.")) list = list.filter((p) => v.split(",").includes(String(p.specs.find((s) => s.name === k.slice(5))?.value)));
      if (k.startsWith("option."))
        list = list.filter((p) => p.variants.some((vr) => vr.stock > 0 && v.split(",").includes(vr.optionValues.find((o) => o.name === k.slice(7))?.value)));
    }
    const sorters = {
      price_asc: (a, b) => priceRange(a).min - priceRange(b).min,
      price_desc: (a, b) => priceRange(b).min - priceRange(a).min,
      rating: (a, b) => b.rating.average - a.rating.average,
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    };
    list = [...list].sort(sorters[q.sort] ?? sorters.newest);
    return ok(spread("products", list.map(card), q));
  }],
  ["get", /^products\/filters$/, ({ q }) => {
    let list = db.products.filter((p) => p.status === "active");
    if (q.category) list = list.filter((p) => p.category._id === q.category);
    if (q.subcategory) list = list.filter((p) => p.subcategory._id === q.subcategory);
    if (q.q) list = list.filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(q.q.toLowerCase()));
    const count = (vals) => Object.entries(vals.reduce((m, v) => ((m[v] = (m[v] ?? 0) + 1), m), {})).map(([value, c]) => ({ value, count: c }));
    const prices = list.flatMap((p) => activeVariants(p).map((v) => v.price));
    const subc = q.subcategory ? findCategory(q.subcategory) : null;
    return ok({
      filters: {
        brands: count(list.map((p) => p.brand)),
        price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
        specs: subc
          ? subc.specs.filter((s) => s.filterable).map((s) => ({ name: s.name, type: s.type, unit: s.unit, values: count(list.map((p) => String(p.specs.find((x) => x.name === s.name)?.value ?? "")).filter(Boolean)) }))
          : [],
        options: subc
          ? subc.options.map((o) => ({ name: o.name, values: count(list.flatMap((p) => p.variants.filter((v) => v.stock > 0).map((v) => v.optionValues.find((x) => x.name === o.name)?.value)).filter(Boolean)) }))
          : [],
      },
    });
  }],
  ["get", /^products\/reviews\/([^/]+)$/, ({ m }) => {
    requireUser();
    const o = db.orders.find((x) => x._id === m[1]) ?? fail(404, "order not found");
    return ok({
      orderedProductReviews: o.items.map((i) => {
        const review = db.reviews.find((r) => r.product === i.product && r.user._id === sessionId) ?? null;
        return { productId: i.product, isReviewed: Boolean(review), review };
      }),
    });
  }],
  ["get", /^products\/([^/]+)\/reviews\/me$/, ({ m }) => (requireUser(), ok({ review: db.reviews.find((r) => r.product === m[1] && r.user._id === sessionId) ?? null }))],
  ["get", /^products\/([^/]+)\/reviews$/, ({ m, q }) => {
    let list = db.reviews.filter((r) => r.product === m[1]);
    const all = list;
    if (q.rating) list = list.filter((r) => r.rating === Number(q.rating));
    const sorters = { newest: (a, b) => b.createdAt.localeCompare(a.createdAt), highest: (a, b) => b.rating - a.rating, lowest: (a, b) => a.rating - b.rating };
    list = [...list].sort(sorters[q.sort] ?? sorters.newest);
    const p = findProduct(m[1]);
    const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    all.forEach((r) => breakdown[r.rating]++);
    // Pad the breakdown so it matches the product's published count.
    const extra = Math.max(0, p.rating.count - all.length);
    breakdown[5] += Math.round(extra * 0.6);
    breakdown[4] += Math.round(extra * 0.3);
    breakdown[3] += extra - Math.round(extra * 0.6) - Math.round(extra * 0.3);
    return ok({ ...nested("reviews", list, q, 10), rating: { average: p.rating.average, count: p.rating.count, breakdown } });
  }],
  ["patch", /^products\/([^/]+)\/reviews$/, ({ m, body }) => {
    const u = requireUser();
    if (!u.orderedProducts.includes(m[1])) fail(403, "you can review a product once it's delivered to you");
    let r = db.reviews.find((x) => x.product === m[1] && x.user._id === u._id);
    if (r) Object.assign(r, { rating: Number(body.rating), comment: body.comment ?? "", updatedAt: new Date().toISOString() });
    else db.reviews.unshift((r = { _id: db.oid(), product: m[1], user: { _id: u._id, name: u.name, profilePic: u.profilePic }, rating: Number(body.rating), comment: body.comment ?? "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
    return ok({ review: r }, "review saved" + NOTE);
  }],
  ["delete", /^products\/([^/]+)\/reviews$/, ({ m }) => {
    const i = db.reviews.findIndex((x) => x.product === m[1] && x.user._id === requireUser()._id);
    if (i >= 0) db.reviews.splice(i, 1);
    return ok(null, "review deleted" + NOTE);
  }],
  ["get", /^products\/([^/]+)$/, ({ m }) => {
    const p = findProduct(m[1]);
    if (p.status !== "active") fail(404, "product not found");
    return ok({
      product: fullProduct(p),
      variants: activeVariants(p).map(({ _id, optionValues, sku, price, mrp, stock }) => ({ _id, optionValues, sku, price, mrp, stock })),
      shop: p.shop,
    });
  }],

  // checkout and orders
  ["post", /^orders$/, () => (requireUser(), fail(503, "payments are off in mock mode, so no order was placed"))],
  ["post", /^payments\/verify$/, () => fail(503, "payments are off in mock mode")],
  ["delete", /^payments\/([^/]+)$/, () => ok(null, "checkout closed, the stock was released")],
  ["get", /^orders$/, ({ q }) => {
    requireUser();
    let list = db.orders.filter((o) => o.user === sessionId || me().role === "admin");
    if (q.status) list = list.filter((o) => o.status === q.status);
    return ok(nested("orders", list.map(orderListItem), q, 10));
  }],
  ["get", /^orders\/([^/]+)$/, ({ m }) => (requireUser(), ok({ order: db.orders.find((o) => o._id === m[1]) ?? fail(404, "order not found") }))],

  // becoming a seller
  ["post", /^sellers\/apply$/, ({ body }) => {
    const u = requireUser();
    if (u.role !== "user") fail(400, "you are already a seller");
    const existing = shopOf(u._id);
    if (existing?.status === "pending") fail(409, "your application is already under review");
    const shop = { _id: existing?._id ?? db.oid(), user: u._id, ...body, shopSlug: body.shopName.toLowerCase().replace(/[^a-z0-9]+/g, "-"), status: "pending", rejectionReason: null, reviewedAt: null, maxProducts: null, createdAt: new Date().toISOString() };
    if (existing) Object.assign(existing, shop);
    else db.shops.push(shop);
    return ok({ seller: shop }, "application sent, we'll email you once an admin reviews it" + NOTE, 201);
  }],
  ["get", /^sellers\/me$/, () => ok({ seller: shopOf(requireUser()._id) ?? null })],

  // seller dashboard
  ...manageRoutes("seller"),
  ["get", /^seller\/orders$/, ({ q }) => {
    requireRole("seller", "admin");
    let list = db.orders.filter((o) => o.seller === sessionId || me().role === "admin");
    if (q.status) list = list.filter((o) => o.status === q.status);
    const withBuyer = list.map((o) => ({ ...orderListItem(o), user: { name: db.users.find((u) => u._id === o.user)?.name }, shippingAddress: { city: o.shippingAddress.city } }));
    return ok(nested("orders", withBuyer, q, 10));
  }],
  ["get", /^seller\/orders\/stats$/, () => {
    requireRole("seller", "admin");
    const list = db.orders.filter((o) => o.seller === sessionId || me().role === "admin");
    const byStatus = Object.fromEntries([...db.STATUS_FLOW, "cancelled"].map((s) => [s, list.filter((o) => o.status === s).length]));
    return ok({ totalOrders: list.length, byStatus, sales: list.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.totalPrice, 0) });
  }],
  ["get", /^seller\/orders\/([^/]+)$/, ({ m }) => {
    requireRole("seller", "admin");
    const o = db.orders.find((x) => x._id === m[1]) ?? fail(404, "order not found");
    const u = db.users.find((x) => x._id === o.user);
    return ok({ order: { ...o, user: { name: u.name, email: u.email } } });
  }],
  ["patch", /^seller\/orders\/([^/]+)\/status$/, ({ m, body }) => {
    requireRole("seller", "admin");
    const o = db.orders.find((x) => x._id === m[1]) ?? fail(404, "order not found");
    const from = db.STATUS_FLOW.indexOf(o.status);
    const to = db.STATUS_FLOW.indexOf(body.status);
    if (to <= from) fail(400, "an order's status can't go back");
    if (to !== from + 1) fail(400, `the order must be ${db.STATUS_FLOW[from + 1]} first`);
    o.status = body.status;
    o.statusHistory.push({ status: body.status, at: new Date().toISOString() });
    return ok({ order: o }, `order marked ${body.status}` + NOTE);
  }],
  ["get", /^seller\/earnings$/, ({ q }) => (requireRole("seller"), ok(earnings(q, 1)))],

  // admin
  ["get", /^admin\/users$/, ({ q }) => {
    requireRole("admin");
    let list = db.users;
    if (q.role) list = list.filter((u) => u.role === q.role);
    if (q.search) list = list.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.search.toLowerCase()));
    return ok(spread("users", list.map(({ _id, name, email, role, profilePic, createdAt }) => ({ _id, name, email, role, profilePic, createdAt })), q, 10));
  }],
  ["get", /^admin\/users\/total$/, () => (requireRole("admin"), ok({ totalUsers: db.users.length }))],
  ["delete", /^admin\/users\/([^/]+)$/, ({ m }) => {
    requireRole("admin");
    const u = db.users.find((x) => x._id === m[1]) ?? fail(404, "user not found");
    if (u.role === "admin") fail(403, "admin accounts can't be deleted");
    if (db.orders.some((o) => (o.user === u._id || o.seller === u._id) && !["delivered", "cancelled"].includes(o.status)))
      fail(409, "they have orders that aren't delivered yet");
    db.users.splice(db.users.indexOf(u), 1);
    return ok(null, "user deleted" + NOTE);
  }],
  ["patch", /^admin\/users\/([^/]+)\/role$/, ({ m, body }) => {
    requireRole("admin");
    const u = db.users.find((x) => x._id === m[1]) ?? fail(404, "user not found");
    if (u.role === "admin") fail(403, "an admin's role can't be changed");
    if (body.role === "seller") {
      const shop = shopOf(u._id) ?? fail(409, "they have to apply to become a seller first");
      shop.status = "approved";
    }
    u.role = body.role;
    return ok({ user: { _id: u._id, name: u.name, email: u.email, role: u.role } }, `role changed to ${body.role}` + NOTE);
  }],
  ["get", /^admin\/sellers$/, ({ q }) => {
    requireRole("admin");
    let list = db.shops.filter((s) => s.status === "approved");
    if (q.search) list = list.filter((s) => s.shopName.toLowerCase().includes(q.search.toLowerCase()));
    const rows = list.map((s, i) => {
      const u = db.users.find((x) => x._id === s.user);
      const e = earnings({ by: "year" }, 0.6 + i * 0.3).total;
      return { ...s, user: { _id: u._id, name: u.name, email: u.email, profilePic: u.profilePic }, products: db.products.filter((p) => p.seller._id === u._id).length, productLimit: s.maxProducts ?? db.settings.maxProductsPerSeller, earnings: e };
    });
    return ok(spread("sellers", rows, q));
  }],
  ["get", /^admin\/sellers\/([^/]+)\/earnings$/, ({ q }) => (requireRole("admin"), ok(earnings(q, 0.8)))],
  ["patch", /^admin\/sellers\/([^/]+)\/product-limit$/, ({ m, body }) => {
    requireRole("admin");
    const s = shopOf(m[1]) ?? fail(404, "seller not found");
    s.maxProducts = body.maxProducts;
    return ok({ seller: { user: s.user, shopName: s.shopName, maxProducts: s.maxProducts }, productLimit: s.maxProducts ?? db.settings.maxProductsPerSeller }, "product limit saved" + NOTE);
  }],
  ["get", /^admin\/seller-applications$/, ({ q }) => {
    requireRole("admin");
    const status = q.status || "pending";
    const list = db.shops.filter((s) => s.status === status).map((s) => {
      const u = db.users.find((x) => x._id === s.user);
      return { ...s, user: { name: u?.name, email: u?.email } };
    });
    return ok(nested("sellers", list, q));
  }],
  ["get", /^admin\/seller-applications\/([^/]+)$/, ({ m }) => {
    requireRole("admin");
    const s = db.shops.find((x) => x._id === m[1]) ?? fail(404, "application not found");
    const u = db.users.find((x) => x._id === s.user);
    return ok({ seller: { ...s, user: { _id: u._id, name: u.name, email: u.email }, reviewedBy: s.reviewedAt ? { name: db.admin.name } : null } });
  }],
  ["patch", /^admin\/seller-applications\/([^/]+)$/, ({ m, body }) => {
    requireRole("admin");
    const s = db.shops.find((x) => x._id === m[1]) ?? fail(404, "application not found");
    if (s.status !== "pending") fail(409, "this application was already decided");
    s.status = body.status;
    s.rejectionReason = body.reason ?? null;
    s.reviewedAt = new Date().toISOString();
    if (body.status === "approved") db.users.find((u) => u._id === s.user).role = "seller";
    return ok({ seller: s }, `application ${body.status}, the applicant was emailed` + NOTE);
  }],
  ...manageRoutes("admin"),
  ["get", /^admin\/categories$/, () => (requireRole("admin"), ok({ categories: allCategories() }))],
  ["post", /^admin\/categories$/, ({ body }) => {
    requireRole("admin");
    const c = { _id: db.oid(), name: body.name, slug: body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), icon: body.icon, parent: null, isActive: true, options: [], specs: [], subcategories: [] };
    db.categories.push(c);
    return ok({ category: c }, "category created" + NOTE, 201);
  }],
  ["post", /^admin\/categories\/([^/]+)\/subcategories$/, ({ m, body }) => {
    requireRole("admin");
    const parent = findCategory(m[1]);
    const s = { _id: db.oid(), name: body.name, slug: body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), icon: body.icon, parent: parent._id, isActive: true, options: body.options ?? [], specs: body.specs ?? [] };
    parent.subcategories.push(s);
    return ok({ category: parent }, "subcategory created" + NOTE, 201);
  }],
  ["patch", /^admin\/categories\/([^/]+)$/, ({ m, body }) => {
    requireRole("admin");
    const c = findCategory(m[1]);
    Object.assign(c, body);
    return ok({ category: c }, "category saved" + NOTE);
  }],
  ["delete", /^admin\/categories\/([^/]+)$/, ({ m }) => {
    requireRole("admin");
    const c = findCategory(m[1]);
    const used = db.products.some((p) => p.category._id === c._id || p.subcategory._id === c._id);
    if (used || c.subcategories?.length) fail(409, "only empty categories can be deleted, deactivate this one instead");
    for (const top of db.categories) top.subcategories = top.subcategories.filter((s) => s._id !== c._id);
    const i = db.categories.indexOf(c);
    if (i >= 0) db.categories.splice(i, 1);
    return ok(null, "category deleted" + NOTE);
  }],
  ["get", /^admin\/earnings$/, ({ q }) => (requireRole("admin"), ok(earnings(q, 3.2)))],
  ["get", /^admin\/settings$/, () => (requireRole("admin"), ok({ settings: db.settings }))],
  ["patch", /^admin\/settings$/, ({ body }) => {
    requireRole("admin");
    db.settings.maxProductsPerSeller = Number(body.maxProductsPerSeller);
    return ok({ settings: db.settings }, "settings saved" + NOTE);
  }],
];

// ---------- the adapter ----------
const envelope = (config, status, data, message, isError) => ({
  data: { data, message, isError },
  status,
  statusText: String(status),
  headers: isError && status === 429 ? { "retry-after": "60" } : {},
  config,
  request: {},
});

export const mockAdapter = async (config) => {
  const method = (config.method ?? "get").toLowerCase();
  const raw = (config.url ?? "").replace(/^\/+/, "").replace(/^api\/v1\//, "");
  const [path, qs = ""] = raw.split("?");
  const q = Object.fromEntries(new URLSearchParams(qs));
  Object.assign(q, Object.fromEntries(Object.entries(config.params ?? {}).map(([k, v]) => [k, String(v)])));
  let body = config.data;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = undefined;
    }
  }

  await new Promise((r) => setTimeout(r, 300)); // long enough to see the skeletons

  for (const [m, pattern, handler] of routes) {
    const match = method === m && pattern.exec(path);
    if (!match) continue;
    try {
      const { data, message, status } = handler({ m: match, q, body: body ?? {} });
      return envelope(config, status, data, message, false);
    } catch (e) {
      const status = e.status ?? 500;
      const err = new Error(e.message);
      err.response = envelope(config, status, null, e.message ?? "mock error", true);
      err.config = config;
      throw err;
    }
  }

  console.warn(`[mock] no route for ${method.toUpperCase()} /${path}`);
  const err = new Error("not found");
  err.response = envelope(config, 404, null, "invalid url", true);
  throw err;
};
