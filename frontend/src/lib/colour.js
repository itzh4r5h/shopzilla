// Name a product's colour from its photo, so sellers never type colour names.
// Color Thief finds the dominant colour; our own table names it in shopping
// terms ("Navy", "Olive"), not the thousands of decorative names that colour
// naming packages use ("Bleached Cedar").
import { getColorSync, getPaletteSync } from "colorthief";

/** Shopping colour names and a typical shade of each. */
export const COLOUR_NAMES = [
  ["Black", "#1c1c1e"],
  ["Charcoal", "#3b4049"],
  ["Grey", "#8d9096"],
  ["Silver", "#c4c7cc"],
  ["White", "#f6f6f4"],
  ["Cream", "#f2e8d0"],
  ["Beige", "#d9c6a5"],
  ["Khaki", "#b5a66f"],
  ["Tan", "#c19a6b"],
  ["Brown", "#6f4a2f"],
  ["Walnut", "#5a3b29"],
  ["Navy", "#1f2b4a"],
  ["Blue", "#2f63c8"],
  ["Sky blue", "#88bfe8"],
  ["Teal", "#13777a"],
  ["Turquoise", "#3cc4c0"],
  ["Green", "#2f8a4c"],
  ["Mint", "#a6dcc0"],
  ["Olive", "#6b7135"],
  ["Yellow", "#f3d23b"],
  ["Mustard", "#cfa125"],
  ["Gold", "#c8a24a"],
  ["Orange", "#ef7f22"],
  ["Peach", "#f5b993"],
  ["Coral", "#f07462"],
  ["Red", "#cf2b2b"],
  ["Maroon", "#6b1d2a"],
  ["Pink", "#f2a0bd"],
  ["Magenta", "#c0287a"],
  ["Rose gold", "#b9787a"],
  ["Lavender", "#b8a7de"],
  ["Purple", "#6a3a9e"],
].map(([name, hex]) => ({ name, hex, lab: oklab(hexToRgb(hex)) }));

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** sRGB (0–255) to OKLab, where straight-line distance matches how different two colours look. */
function oklab([r, g, b]) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [lr, lg, lb] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** The nearest shopping colour name for an [r, g, b] colour. */
export const nameColour = (rgb) => {
  const lab = oklab(rgb);
  let best = COLOUR_NAMES[0];
  let bestDistance = Infinity;
  for (const entry of COLOUR_NAMES) {
    const d = Math.hypot(lab[0] - entry.lab[0], lab[1] - entry.lab[1], lab[2] - entry.lab[2]);
    if (d < bestDistance) [best, bestDistance] = [entry, d];
  }
  return best.name;
};

// The product usually fills the middle of a photo; the edges are background.
const MIDDLE = { x: 0.2, y: 0.15, width: 0.6, height: 0.7 };
const NEAR_WHITE = 235;

/**
 * Reads a photo file and returns `{ name, hex }` for the product's colour.
 * White backgrounds are skipped; a photo that is nearly all white is a white product.
 */
export const detectColour = async (file) => {
  const bitmap = await createImageBitmap(file);
  try {
    const all = getPaletteSync(bitmap, { colorCount: 5, region: MIDDLE, ignoreWhite: false, quality: 4 }) ?? [];
    const white = all.filter((c) => c.array().every((v) => v >= NEAR_WHITE)).reduce((sum, c) => sum + c.proportion, 0);
    const colour = white < 0.8 ? getColorSync(bitmap, { region: MIDDLE, ignoreWhite: true, whiteThreshold: NEAR_WHITE, quality: 4 }) : null;
    const rgb = colour ? colour.array() : [246, 246, 244];
    return { name: nameColour(rgb), hex: colour ? colour.hex() : "#f6f6f4" };
  } finally {
    bitmap.close();
  }
};
