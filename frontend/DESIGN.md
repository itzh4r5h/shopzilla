# ShopZilla design system: Sticker

Every screen follows this file. It is a locked system: new pages reuse these tokens and classes, never new colours, fonts or shadows.

The look is a print shop's sheet. Warm off-white paper and warm black ink. Bowlby One SC capitals over Sofia Sans. Hot-pink and lime fills. Every raised surface has a thick white die-cut edge on a hard offset shadow. Depth is printed (a hard offset, never a blur), and colours are solid fills, never tints.

Preview: https://claude.ai/artifact/BkbiABNvLsZL7mAW6ojo3y

## Files

| File | What it is | Edit it? |
| --- | --- | --- |
| `design-system/tokens.json` | Source of truth: primitive, semantic and component tokens | Yes, then run `npm run tokens` |
| `src/css/tokens.css` | Generated custom properties | Never by hand |
| `src/css/theme.css` | Tailwind utilities over the semantic tokens | When a semantic token is added |
| `src/css/components.css` | Component classes (`.btn`, `.card`, ...) | When a component spec changes |
| `src/theme/mui-theme.js` | MUI theme read from the live tokens | When MUI needs a new override |
| `src/css/index.css` | Entry: imports, base rules, legacy aliases | Rarely |

## Token layers

```
primitive  --primitive-color-pink-500: oklch(56% 0.225 2)      raw values, never used in components
    ↓
semantic   --sz-color-primary: var(--primitive-color-pink-500)  what a value is for
    ↓
component  --button-primary-bg: var(--sz-color-primary)         one component's slot
```

Components read component tokens. Pages read semantic tokens through Tailwind utilities. Nothing reads primitives except the semantic layer and the few spacing and weight primitives in `components.css`.

## Colour: pink acts and titles, lime marks state, ink frames

| Role | Semantic token | Tailwind | Use for |
| --- | --- | --- | --- |
| Page ground | `--sz-color-bg` | `bg-paper` | `body`, page background |
| Band | `--sz-color-bg-band` | `bg-band` | a quieter section band, hover on ghost buttons |
| Surface | `--sz-color-surface` | `bg-surface` | cards, inputs, dialogs |
| Die-cut edge | `--sz-color-edge` | `border-edge` | the white border on raised surfaces only |
| Heading | `--sz-color-heading` (pink 600) | via `h1`/`h2`/`.h-*` | page and section titles on paper. Never a Tailwind utility: `text-heading` is the type size |
| Body | `--sz-color-body` (ink 800) | `text-body` | paragraphs, the default text colour |
| Link | `--sz-color-link` (pink 600) | `.link` | underlined links |
| Ink | `--sz-color-fg` | `text-ink` | `h3`, item names, table text that must be darkest |
| Soft text | `--sz-color-fg-soft` | `text-ink-soft` | secondary paragraphs |
| Muted text | `--sz-color-fg-muted` | `text-muted` | labels, captions, struck MRP |
| Divider | `--sz-color-rule` | `border-rule` | the dashed rule between rows |
| Line | `--sz-color-line` | `border-line` | 2px input and chip outlines |
| **Primary (pink)** | `--sz-color-primary` | `bg-primary` | the one action, prices. A **fill** with white text, never pink text on paper |
| **Highlight (lime)** | `--sz-color-highlight` | `bg-highlight` | counts, tags, highlight bands and cards |
| **Selected (lime)** | `--sz-color-selected` / `--sz-shadow-selected` | `bg-selected`, `shadow-selected` | every active or selected state: nav item, tab, chip, pagination, menu item, picked icon. Ink text, a 3px white ring and a small hard shadow |
| Inverse (ink) | `--sz-color-inverse` | `bg-inverse` | the header, footer and bottom bar, admin title band, one fill card |
| Picture slot | `--sz-color-slot` | `bg-slot` | behind product images while they load |
| Status | `--sz-color-success`/`danger`/`info`/`warning` (+`-soft`) | `text-success`, `bg-danger-soft`, ... | order status, stock, form errors |

Rules:
- One pink primary action per screen.
- **No black fill means state.** Active and selected are always lime.
- Colour blocks carry the page: an ink header and footer, a band per area (`.band--pink` for the seller hub, `.band--ink` for admin, `.band--lime` for calls to sell), and stat cards that rotate pink, lime, ink and paper.
- On a coloured surface (`.band--*`, `.card--primary/highlight/inverse`, or any element with `.on-color`), headings, body and links switch to that surface's own text colour. Put `.on-color` on any custom coloured container.
- Status colours only mean status, never decoration.

## Type

| Role | Face | Size token | Tailwind / class |
| --- | --- | --- | --- |
| Hero (storefront only) | Bowlby One SC 400 | `--sz-text-hero` 4.5rem | `font-display text-hero` |
| Display | Bowlby One SC 400 | `--sz-text-display` 3.25rem | `text-display` (PageHeader on md+) |
| Section head | Bowlby One SC 400 | `--sz-text-section` 2.25rem | `.h-section` |
| Heading | Bowlby One SC 400 | `--sz-text-heading` 1.75rem | `.h-heading` |
| Title (card, product name) | Sofia Sans 700 | `--sz-text-title` | `text-title font-bold` |
| Body | Sofia Sans 400 | `--sz-text-body` 1rem, line-height 1.5 | default |
| Label, caption, table head | Sofia Sans 700, a step smaller, `text-muted` | `--sz-text-label` | `text-label text-muted` |
| Price, count, step number | Bowlby One SC, tabular | any | `.figure`, `.price-tag` |

- `h1`, `h2`, `h3` are Bowlby by default. `h1`/`h2` are pink on paper, `h3` is ink. It is capitals by design, so write headings in sentence case in the JSX.
- Bowlby is never a paragraph, a button or a label.
- Labels are never uppercase, letter-spaced or small caps. No eyebrow text above headings.
- At most one giant figure per screen.

## Surfaces

| Surface | Class | Spec |
| --- | --- | --- |
| Die-cut card | `.card` | surface bg, 6px white border, `--card-radius` 18px, hard shadow `5px 6px 0` ink |
| Fill card | `.card .card--primary` / `--highlight` / `--inverse` | same edge, solid pink, lime or ink fill |
| Quiet card (dashboard lists) | `.card .card--flat` | 2px rule border, no shadow |
| Photo | `.card__photo` | inner radius 12px, slot tint behind |
| Edge only | `.diecut` | border, radius and shadow on any element |
| Dialog | MUI `Dialog` via `ui/Dialog.jsx` (themed by the `--dialog-*` tokens) | die-cut, padding `space-5` |
| Divider | `border-t-2 border-dashed border-rule` | 2px dashed rule |
| Table | `.table` | square, dashed row rules, muted heads, no die-cut |

Never put a card inside a card. Never use a blurred shadow or a gradient. The die-cut border is always white and always 6px (4px on toasts).

## Components and states

### Button (`.btn` + variant + size)

| Property | Default | Hover | Active (press) | Focus-visible | Disabled | Loading (`aria-busy`) |
| --- | --- | --- | --- | --- | --- | --- |
| `--primary` bg | pink 500 | pink 600 | pink 500 | pink 500 | `--sz-color-disabled` | pink 500 at 0.7 opacity |
| `--primary` shadow | 5px white ring + hard 5/6px | same | ring + 1px press, moves 4px/5px onto its shadow | + 3px pink outline | none | same |
| `--ghost` (default) | transparent, 2px ink inset ring | band bg | 1px down | outline | disabled bg, no ring | 0.7 opacity |
| `--dark` | ink bg, paper text | ink-soft | 1px down | outline | disabled | 0.7 opacity |
| `--danger` | danger bg, white text | same | 1px down | outline | disabled | 0.7 opacity |

Sizes: `--sm` 36px, default 44px, `--lg` 52px tall. Every button is a pill. `.btn--block` fills the width. Primary = the one action that moves the order forward (Add to basket, Checkout, Pay, Save). Everything else is ghost or dark.

### Chip (`.chip`)

Pill with a 2px ink inset ring. Selected (`aria-pressed="true"`, `aria-selected="true"`, or wrapping a checked `<input>`): lime fill, ink text, white ring plus hard shadow. Use for filters, variant options (size, colour), on/off switches (a chip around a hidden checkbox) and segmented choices. Chip and tag text is capitalised in JS (`sentence()` in `lib/format.js`), since `::first-letter` does nothing on inline-flex.

### Input (`.field` > `.field__label` + `.input` + `.field__error`)

Surface bg, 2px ink border, 12px radius, 44px min height. Invalid: `aria-invalid="true"` turns the border danger, and the error text sits below in `.field__error`. Disabled: disabled bg and text. `.input--pill` is for search only. Labels sit above the input, never only as placeholder.

### Price (`.price-tag` + `.price-mrp`)

A pink pill with the price in Bowlby, white. Struck MRP beside it in muted. Out-of-stock replaces the price tag with `.tag.tag--neutral`.

### Badge and tag

- `.count-badge`: lime circle for counts, pinned to an `.icon-btn` (the cart).
- `.tag`: lime pill by default; `.tag--success` / `--danger` / `--info` / `--warning` / `--neutral` for status.
- Order status → tag: confirmed `info`, processing `warning`, shipped / dispatched / out for delivery `highlight` (plain `.tag`), delivered `success`, cancelled `danger`, pending `neutral`.

### Navigation

- **Top bar:** ink, sticky, `.on-color`. The Bowlby "ShopZilla" wordmark in paper, a pill search field, then (md and up) the cart and the avatar.
- **Cart:** an icon only (`.icon-btn`, `aria-label="Cart, N items"`) with a lime `.count-badge`. No "Cart" label.
- **Avatar menu (`.avatar` button + MUI Menu):** the profile picture, or Lucide `CircleUserRound` on lime. It holds Home, Orders, Profile, Sell on ShopZilla / Seller hub, Admin and Sign out. There are no Home or Orders links in the bar. The current page's item is lime.
- **Bottom bar (below md only):** a die-cut ink pill with the cart and the avatar.
- **Area tabs (`.tab` links in `ui/AreaLayout.jsx`):** under the seller and admin title bands. Surface pills; the current one is lime (`aria-current`).

### Icon (`ui/Icon.jsx`, Lucide only)

One library, one stroke: Lucide at stroke 2.25 (`--icon-stroke`), sizes 16 / 20 / 24 / 32, `currentColor`. Decorative unless given a `label`. Category icons are Lucide names stored in `category.icon`, mapped in `ui/category-icons.js` and picked with `ui/IconPicker.jsx`; unknown names fall back to `Package`.

### Also

- `.icon-btn`: 44px round icon button; `.active`, `aria-current` or a checked inner radio make it lime.
- `.avatar` / `.avatar--lg`: die-cut circle.
- `.stat` (`ui/Stat.jsx`): one dashboard figure on a fill card; the figure scales with the card (`15cqi`).
- `.band`, `.wrap`: section band and the capped page container.
- `.skeleton`: pulse block for streamed sections; `.nav-progress`: the lime line while a route loads.

### Toast

react-toastify, themed in `src/css/toastifyCustom.css`: die-cut with a 4px edge and a small hard shadow, status colours from tokens.

### MUI

`ThemeProvider` in `src/main.jsx` applies `createAppTheme()`. Pagination, Tabs, Rating, Dialog, Drawer, Select / TextField, LinearProgress and Tooltip all follow the tokens. Prefer the plain classes above for new UI; keep MUI where it already does real work (Autocomplete, Select, Stepper, Slider, Rating).

## Motion

- Hover on a clickable raised surface (`.lift`): moves up 2px and turns 1deg, 140ms ease-out. Only on devices that hover.
- Press on the primary button: it moves onto its shadow.
- Only `transform` / `translate` / `rotate`, `opacity`, `box-shadow` and `background-color` animate. Never `transition: all`, never width, height, top or left.
- Nothing animates on scroll. `prefers-reduced-motion: reduce` turns every transition off.

## Storefront vs dashboard

| | Storefront (Home, Products, Product, Cart, Checkout, Orders, Profile, auth) | Dashboard (`/admin/...`, seller pages) |
| --- | --- | --- |
| Tilt | `.tilt-l` / `.tilt-r` alternating on product and category cards (1deg) | none |
| Cards | die-cut `.card`, fills allowed | `.card--flat` for lists, die-cut only for stat cards and dialogs |
| Tables | n/a | `.table` |
| Type | display sizes allowed | headings stop at `.h-section` |
| Colour bands | up to two | the area's title band (pink seller, ink admin) |

## Accessibility

- Text contrast at least 4.5:1. Muted text on paper passes; never put muted text on band or lime.
- Every control shows a 3px pink focus outline at once (`:focus-visible`).
- Touch targets are at least 44px (the button default). `--sm` controls are for dense dashboard rows only.
- Real `<button>`, `<a href>` and `<label>` elements; icon-only buttons get `aria-label`.
- Never an emoji as an icon; use Lucide through `ui/Icon.jsx`.

## Do not

- Use a hex colour, Tailwind palette colour (`bg-black`, `text-purple-500`, ...) or arbitrary value (`bg-[#...]`) in JSX. Use the utilities above. `node <design-system skill>/scripts/validate-tokens.cjs --dir src/` lists offenders.
- Use a blurred shadow, a gradient, glassmorphism or a purple-to-blue anything.
- Use pink text on paper except for headings and links (pink 600 passes 4.5:1). Body text is never pink.
- Use black (ink) as a fill to mark state.
- Draw stickers, mascots or doodles. The die-cut edges real things only: a product photo, a fact, a control.
- Add a third font.
- Put a card inside a card.

## Changing the system

1. Edit `design-system/tokens.json`. Add primitives only when a semantic token needs a value that doesn't exist.
2. `npm run tokens`.
3. A new semantic colour also gets a line in `src/css/theme.css` and a row in the colour table above.
4. A new component gets component tokens, a class in `components.css` and a states table here.
