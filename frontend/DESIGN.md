# ShopZilla design system: Candy Counter

Every screen follows this file. It is a locked system: new pages reuse these tokens and classes, never new colours, fonts or shadows.

The look is a sweet shop's counter. Warm cream paper, cocoa-brown ink (never pure black), Chubbo display over General Sans. Candy fills: yellow for the action, pink for highlights, cobalt for what is selected. Every raised surface has a 2px cocoa outline on a hard shadow that drops straight down. Depth is printed (a hard offset, never a blur), and colours are solid fills.

References: the Pillow Snacks candy shop (palette, outlines) and an ecommerce home and category page (the home layout: promo banner with two tiles, service strip, category tiles, tabbed shelf).

## Files

| File | What it is | Edit it? |
| --- | --- | --- |
| `design-system/tokens.json` | Source of truth: primitive, semantic and component tokens | Yes, then run `npm run tokens` |
| `src/css/tokens.css` | Generated custom properties | Never by hand |
| `src/css/theme.css` | Tailwind utilities over the semantic tokens | When a semantic token is added |
| `src/css/components.css` | Component classes (`.btn`, `.card`, ...) | When a component spec changes |
| `src/theme/mui-theme.js` | MUI theme read from the live tokens | When MUI needs a new override |
| `src/css/index.css` | Entry: imports, base rules | Rarely |
| `index.html` | Font links (Fontshare) | When a face or weight changes |

## Token layers

```
primitive  --primitive-color-yellow-400: oklch(87% 0.165 90)        raw values, never used in components
    ↓
semantic   --sz-color-primary: var(--primitive-color-yellow-400)    what a value is for
    ↓
component  --button-primary-bg: var(--sz-color-primary)            one component's slot
```

Components read component tokens. Pages read semantic tokens through Tailwind utilities. Nothing reads primitives except the semantic layer and the few spacing and weight primitives in `components.css`.

## Colour: yellow acts, pink highlights, cobalt selects, cocoa frames

| Role | Semantic token | Tailwind | Use for |
| --- | --- | --- | --- |
| Page ground | `--sz-color-bg` (cream) | `bg-paper` | `body`, the top bar |
| Band | `--sz-color-bg-band` | `bg-band` | a quieter section band, hover on ghost buttons |
| Surface | `--sz-color-surface` | `bg-surface` | cards, inputs, dialogs |
| Outline | `--sz-color-edge` / `--sz-color-line` (cocoa) | `border-edge`, `border-line` | the 2px outline on raised surfaces, inputs, chips |
| Heading | `--sz-color-heading` (cocoa) | via `h1`/`h2`/`.h-*` | page and section titles. Never a Tailwind utility: `text-heading` is the type size |
| Body | `--sz-color-body` | `text-body` | paragraphs, the default text colour |
| Link | `--sz-color-link` (cobalt) | `.link` | underlined links |
| Ink | `--sz-color-fg` | `text-ink` | `h3`, item names, prices |
| Soft text | `--sz-color-fg-soft` | `text-ink-soft` | secondary paragraphs |
| Muted text | `--sz-color-fg-muted` | `text-muted` | labels, captions, brands, struck MRP |
| Divider | `--sz-color-rule` | `border-rule` | the dashed rule between rows |
| **Primary (yellow)** | `--sz-color-primary`, `-soft` | `bg-primary`, `bg-primary-soft` | the one action per screen (cocoa text), the home banner. Soft: chip and menu hover |
| **Highlight (pink)** | `--sz-color-highlight`, `-soft` | `bg-highlight` | count badges, summary cards, the seller hub band |
| **Selected (cobalt)** | `--sz-color-selected` / `--sz-shadow-selected` | `bg-selected`, `shadow-selected` | every active or selected state: tab, chip, pagination, nav item, picked icon. White text, cocoa outline, small hard shadow |
| Accent (cobalt fill) | `--sz-color-accent`, `--sz-color-on-accent` | `bg-accent`, `text-on-accent` | one promo tile, one icon tint per rotation. Never a state |
| Inverse (cocoa) | `--sz-color-inverse` | `bg-inverse` | the footer, the phone bottom bar, the admin title card, the dark button |
| Picture slot | `--sz-color-slot` | `bg-slot` | behind product images while they load |
| Status | `--sz-color-success`/`danger`/`info`/`warning` (+`-soft`) | `text-success`, `bg-danger-soft`, ... | order status, stock, form errors |

Rules:
- One yellow primary action per screen. On a yellow surface the action is `.btn--dark`.
- **Only cobalt means selected.** Yellow, pink and cocoa never mark state.
- Fills rotate in this order wherever tiles repeat (category tiles, icon circles, picture slots): yellow, pink, cobalt, band.
- On a coloured surface (`.band--*`, `.card--primary/highlight/accent/inverse`, or any element with `.on-color`), headings, body and links switch to that surface's own text colour.
- Status colours only mean status, never decoration.

## Type

Both faces come from Fontshare (free for commercial use), loaded in `index.html`: Chubbo 700, General Sans 400/500/600/700. `font-synthesis: none`.

| Role | Face | Size token | Tailwind / class |
| --- | --- | --- | --- |
| Hero (home banner only) | Chubbo 700 | `--sz-text-hero` 4.5rem | `text-display md:text-hero` |
| Display | Chubbo 700 | `--sz-text-display` 3.25rem | `text-display` (PageHeader, section heads on md+) |
| Section head | Chubbo 700 | `--sz-text-section` 2.25rem | `.h-section` |
| Heading | Chubbo 700 | `--sz-text-heading` 1.75rem | `.h-heading`, promo tile titles |
| Title (product name) | General Sans 600 | `--sz-text-title`, `--sz-text-lead` | `font-semibold` |
| Body | General Sans 400 | `--sz-text-body` 1rem, line-height 1.5 | default |
| Label, caption, table head | General Sans 600/700, a step smaller, `text-muted` | `--sz-text-label` | `text-label text-muted` |
| Price, count, figure | Chubbo 700, tabular | any | `.price-tag`, `.figure`, `.stat__value` |

- `h1`, `h2`, `h3` are Chubbo by default; `.font-display` gets weight 700 everywhere. Write headings in sentence case.
- Chubbo is never a paragraph, a button or a label.
- Labels are never uppercase, letter-spaced or small caps. No eyebrow text above headings.
- At most one giant figure per screen.

## Surfaces

| Surface | Class | Spec |
| --- | --- | --- |
| Outlined card | `.card` | surface bg, 2px cocoa border, `--card-radius` 20px, hard shadow `0 4px 0` cocoa |
| Fill card | `.card .card--primary` / `--highlight` / `--accent` / `--inverse` | same outline, solid yellow, pink, cobalt or cocoa fill |
| Quiet card (dashboard lists) | `.card .card--flat` | 2px rule border, no shadow |
| Add row (end of an editable list) | `.add-row` | dashed 2px rule, full width, after the last row; the new row takes focus and scrolls into view |
| Selected card (bulk selection) | `.card[data-selected]` | cobalt selected ring; a "Select" chip beside the card link (never inside it) and a cream action bar pinned at the bottom while anything is selected, e.g. product limits on `/admin/sellers` |
| Photo swatch (pick a colour by its photo) | `.swatch` | a 4:5 photo tile of the value's first photo, as on Myntra; cobalt inset ring when picked, greyed when sold out, name in the option heading and `aria-label`. Only for values of the photo option (`product.photoOption`, set per subcategory with the "Has photos" toggle) that have their own photos; others stay chips |
| Colour from photo (seller upload review) | `.swatch-dot` + `Select field` per photo | each chosen photo is read with Color Thief and named from our shopping palette (`src/lib/colour.js`); the seller sees thumbnail, colour dot and the name, can change it or pick General, then adds all at once. The photo option has no fixed values |
| Photo | `.card__photo` | inner radius 14px, slot tint behind |
| Edge only | `.diecut` | outline, radius and shadow on any element |
| Dialog | MUI `Dialog` via `src/ui/Dialog.jsx` | outlined, padding `space-5` |
| Confirm dialog | `useConfirm()` from `src/hooks/useConfirm.js`, mounted by `ConfirmProvider` (`src/ui/ConfirmDialog.jsx`) in the root | every delete asks here, never the browser `confirm()`: an `alertdialog` with a red trash badge, the question as title, the consequence as body, Cancel (focused first) and a red Delete. `confirm(opts)` for scripted submits, `guard(opts)` on a submit button. Cart "Remove" does not ask |
| Divider | `border-t-2 border-dashed border-rule` | 2px dashed rule |
| Table | `.table` | square, dashed row rules, muted heads, no outline |
| Sticky side panel | `sticky top-24 self-start max-h-[calc(100dvh-7.5rem)] overflow-y-auto` | the product filters on lg: they stay in view while the grid scrolls |

Never put a card inside a card. Never use a blurred shadow or a gradient. Nothing is rotated.

## Components and states

### Button (`.btn` + variant + size)

| Property | Default | Hover | Active (press) | Focus-visible | Disabled | Loading (`aria-busy`) |
| --- | --- | --- | --- | --- | --- | --- |
| `--primary` bg | yellow 400, cocoa text | yellow 500 | yellow 400 | yellow 400 | `--sz-color-disabled` | 0.7 opacity |
| `--primary` shadow | 2px cocoa ring + 4px drop | same | ring + 1px drop, moves 3px down | + 3px cobalt outline | none | same |
| `--ghost` (default) | transparent, 2px cocoa inset ring | band bg | 1px down | outline | disabled bg, no ring | 0.7 opacity |
| `--dark` | cocoa bg, cream text | ink-soft | 1px down | outline | disabled | 0.7 opacity |
| `--danger` | danger bg, white text | same | 1px down | outline | disabled | 0.7 opacity |

Sizes: `--sm` 36px, default 44px, `--lg` 52px tall. Every button is a pill. `.btn--block` fills the width. Primary = the one action that moves the order forward (Add to cart, Checkout, Pay, Save). Everything else is ghost or dark.

### Chip (`.chip`)

Pill with a 2px cocoa inset ring; hover fills soft yellow. Selected (`aria-pressed`, `aria-selected` or `aria-current="true"`, or wrapping a checked `<input>`): cobalt fill, white text, cocoa ring plus hard shadow. Use for filters, variant options, on/off switches, segmented choices and the home shelf tabs (links with `aria-current`). Chip and tag text is capitalised in JS (`sentence()` in `src/lib/format.js`).

### Select (`src/ui/Select.jsx`, `.select`)

The app's only select. Never use a native `<select>` or an MUI Select. Three shapes:
- **Pill** (default): chip ring, 44px; the product sort.
- **Small pill** (`size="sm"`, 36px): dense table rows and dashboard filters (user role, earnings year and month).
- **Field** (`field`): a labelled form field with the `.input` shape, full width, with `hint` and `error`; every form select (addresses, product editor, category specs).

Behaviour:
- Pointer cursor; soft-yellow hover and open state; the chevron turns over when open.
- The list is an outlined card, fixed-positioned so tables and dialogs never cut it off. It opens upward when there is no room below, is at most 18rem tall and scrolls.
- Options are soft yellow when highlighted, cobalt with a check when selected.
- Keyboard works like a native select: Enter, Space, arrows, Page Up/Down, Home, End, typing a name ("ka" jumps to Karnataka), Escape and Tab. A click outside closes it.
- Forms: give it a `name` (and `required`); a hidden input carries the value, so `FormData` and the browser's required check work. An empty required select shows the danger outline and "Select an option."
- Controlled (`value` + `onChange(value)`) or uncontrolled (`defaultValue`). `placeholder` shows while the value is "". An optional choice offers an explicit "None" option.

Motion: the list grows from the trigger (`scale 0.96` + fade, `--select-enter` 160ms on the `--primitive-easing-snap` curve) and leaves faster (`--select-exit` 120ms). Opened from the keyboard it appears at once. Reduced motion keeps only the fade.

### Input (`.field` > `.field__label` + `.input` + `.field__error`)

Surface bg, 2px cocoa border, 14px radius, 44px min height. Invalid: `aria-invalid="true"` turns the border danger, and the error text sits below in `.field__error`. `.input--pill` is for search only. Labels sit above the input, never only as placeholder.

### Product card (`src/ui/ProductCard.jsx`)

One link. The photo on a tinted panel (`PictureSlot` rotates the tints) with a rating pill on its top-left corner, the brand in muted, the name in General Sans 600, then the price in Chubbo (with a small "from" above it when the variants differ) and a round yellow arrow that only shows the card is a link. Out of stock replaces the price with `.tag.tag--neutral`.

### Price (`.price-tag` + `.price-mrp`)

Chubbo, cocoa, tabular, no fill. Struck MRP beside it in muted. On a photo or a coloured panel it may sit on a cocoa pill (`rounded-pill bg-inverse text-on-inverse`).

### Badge and tag

- `.count-badge`: pink circle for counts, pinned to an `.icon-btn` (the cart).
- `.tag`: pink pill by default; `.tag--success` / `--danger` / `--info` / `--warning` / `--neutral` for status.
- Order status → tag: confirmed `info`, processing `warning`, shipped / dispatched / out for delivery `highlight` (plain `.tag`), delivered `success`, cancelled `danger`, pending `neutral`.

### Navigation

- **Top bar:** cream, sticky, a 2px cocoa rule below. The Chubbo "ShopZilla" wordmark, a pill search field, then (md and up) the cart and the avatar.
- **Cart:** an icon only (`.icon-btn`, `aria-label="Cart, N items"`) with a pink `.count-badge`.
- **Avatar menu (`.avatar` button + MUI Menu):** the profile picture, or Lucide `CircleUserRound` on yellow. It holds Home, Orders, Profile, Sell on ShopZilla / Seller hub, Admin and Sign out. The current page's item is cobalt.
- **Bottom bar (below md only):** an outlined cocoa pill with the cart and the avatar.
- **Area tabs (`.tab` links in `src/ui/AreaLayout.jsx`):** inside the seller (pink) and admin (cocoa) title card, an outlined card within the page width with even padding round the title and tabs. Tabs scroll sideways on phones and wrap from md up. A tab with nothing behind it is left out ("Out of stock" appears once the area has a product). Surface pills; the current one is cobalt.
- **Footer:** a slim cocoa bar in three columns (one centred stack below md): the Chubbo wordmark on the left, "Made by Harsh" in the centre, and GitHub, X and LinkedIn icon links on the right. Brand marks are inline SVGs (Simple Icons paths) because Lucide has no brand logos; each link has an `aria-label`.

### Home page (`src/routes/home.jsx`)

1. Promo stage: a yellow banner (8 of 12 columns) with the headline, two actions and the newest product that has a photo; beside it two tiles, pink (top rated) and cobalt (sell, seller hub or admin, by role).
2. Service strip: four outlined tiles, each a fact the backend enforces (free shipping over ₹500, one payment, Razorpay, reviews only from buyers).
3. Shop by category: an icon tile per active category.
4. New products: chips as tabs (`?shelf=<category id>`), five columns on lg.
5. Rated highest by buyers: shown only when something has ratings.

### Icon (`src/ui/Icon.jsx`, Lucide only)

One library, one stroke: Lucide at stroke 2.25 (`--icon-stroke`), sizes 16 / 20 / 24 / 32, `currentColor`. Decorative unless given a `label`. Category icons are Lucide names stored in `category.icon`, mapped in `src/ui/category-icons.js` and picked with `src/ui/IconPicker.jsx` (a search box that also matches category words such as "electronics" through `ICON_KEYWORDS`, then 32px icon tiles with their names; the chosen tile is cobalt); unknown names fall back to `Package`. Rating stars are yellow with a cocoa stroke.

### Also

- `.icon-btn`: 44px round icon button; `.active`, `aria-current` or a checked inner radio make it cobalt.
- `.avatar` / `.avatar--lg`: outlined circle.
- `.stat` (`src/ui/Stat.jsx`): one dashboard figure on a fill card; the figure scales with the card (`15cqi`).
- `.band`, `.wrap`: section band and the capped page container (72rem).
- `.skeleton`: pulse block for streamed sections; `.nav-progress`: the cobalt line while a route loads.

### Toast

react-toastify, themed in `src/css/toastifyCustom.css`: outlined with a small hard shadow, status colours from tokens.

### MUI

`ThemeProvider` in `src/main.jsx` applies `createAppTheme()`. Pagination, Tabs, Rating, Dialog, Drawer, Select / TextField, LinearProgress and Tooltip all follow the tokens. Prefer the plain classes above for new UI; keep MUI where it already does real work (Autocomplete, Select, Stepper, Slider, Rating).

## Motion

- Hover on a linked card (`.lift`): moves up 2px, its shadow deepens by 2px and its photo zooms to 1.03 inside the frame, 140ms ease-out. Only on devices that hover.
- Press on the primary button: it moves 3px down onto its shadow.
- Only `transform` / `translate` / `scale`, `opacity`, `box-shadow` and `background-color` animate. Never `transition: all`, never width, height, top or left.
- Nothing animates on scroll. Nothing tilts. `prefers-reduced-motion: reduce` turns every transition off.

## Storefront vs dashboard

| | Storefront (Home, Products, Product, Cart, Checkout, Orders, Profile, auth) | Dashboard (`/admin/...`, seller pages) |
| --- | --- | --- |
| Cards | outlined `.card`, fills allowed, `.lift` on links | `.card--flat` for lists, outlined only for stat cards and dialogs |
| Tables | n/a | `.table` |
| Type | display sizes allowed | headings stop at `.h-section` |
| Colour bands | up to two | the area's title card (pink seller, cocoa admin) |

## Accessibility

- Text contrast at least 4.5:1. Cocoa on yellow, pink and cream passes; white on cobalt passes. Muted text only on paper or surface.
- Every control shows a 3px cobalt focus outline at once (`:focus-visible`).
- Touch targets are at least 44px (the button default). `--sm` controls are for dense dashboard rows only.
- Real `<button>`, `<a href>` and `<label>` elements; icon-only buttons get `aria-label`.
- Everything that acts on a click shows the hand cursor (a base rule in `src/css/index.css` covers buttons, links, tabs, options, menu items and labels around a checkbox, radio or file input). Disabled controls show not-allowed, busy buttons show progress. Plain field labels and text inputs keep their normal cursor.
- Never an emoji as an icon; use Lucide through `src/ui/Icon.jsx`.

## Do not

- Use a hex colour, Tailwind palette colour (`bg-black`, `text-purple-500`, ...) or arbitrary value (`bg-[#...]`) in JSX. Use the utilities above.
- Use a blurred shadow, a gradient, glassmorphism or a purple-to-blue anything.
- Use yellow or pink as text on paper: they are fills. Text is cocoa, muted, or cobalt for links.
- Use pure black anywhere; the ink is cocoa.
- Rotate cards or panels.
- Add a third font.
- Put a card inside a card.
- State a claim on the storefront the backend does not enforce.

## Changing the system

1. Edit `design-system/tokens.json`. Add primitives only when a semantic token needs a value that doesn't exist.
2. `npm run tokens`.
3. A new semantic colour also gets a line in `src/css/theme.css` and a row in the colour table above.
4. A new component gets component tokens, a class in `components.css` and a states table here.
