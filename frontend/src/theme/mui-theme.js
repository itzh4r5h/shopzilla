import { createTheme } from "@mui/material/styles";

/*
 * MUI theme built from the design tokens in src/css/tokens.css.
 * MUI 7.2 computes hover/ripple shades itself and can't parse oklch() or
 * var(), so palette colours are read from the live tokens and converted to
 * rgb() once at startup. Everything else (borders, radii, shadows, fonts)
 * references the CSS variables directly.
 */

const OKLCH = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)/i;

const toSrgb = (c) => {
  const v = Math.max(0, Math.min(1, c));
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
};

const oklchToRgb = (value) => {
  const m = OKLCH.exec(value);
  if (!m) return value.trim();
  const L = m[2] ? Number(m[1]) / 100 : Number(m[1]);
  const C = Number(m[3]);
  const h = (Number(m[4]) * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const r = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_;
  const g = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_;
  const bl = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_;
  return `rgb(${toSrgb(r)}, ${toSrgb(g)}, ${toSrgb(bl)})`;
};

const token = (name) => {
  if (typeof document === "undefined") return "";
  return oklchToRgb(getComputedStyle(document.documentElement).getPropertyValue(name));
};

export const createAppTheme = () => {
  const c = {
    bg: token("--sz-color-bg"),
    surface: token("--sz-color-surface"),
    fg: token("--sz-color-fg"),
    fgSoft: token("--sz-color-fg-soft"),
    muted: token("--sz-color-fg-muted"),
    rule: token("--sz-color-rule"),
    primary: token("--sz-color-primary"),
    primaryHover: token("--sz-color-primary-hover"),
    onPrimary: token("--sz-color-on-primary"),
    highlight: token("--sz-color-highlight"),
    onHighlight: token("--sz-color-on-highlight"),
    inverse: token("--sz-color-inverse"),
    onInverse: token("--sz-color-on-inverse"),
    success: token("--sz-color-success"),
    danger: token("--sz-color-danger"),
    info: token("--sz-color-info"),
    warning: token("--sz-color-warning"),
  };

  return createTheme({
    palette: {
      mode: "light",
      primary: { main: c.primary, dark: c.primaryHover, contrastText: c.onPrimary },
      secondary: { main: c.highlight, contrastText: c.onHighlight },
      success: { main: c.success },
      error: { main: c.danger },
      info: { main: c.info },
      warning: { main: c.warning },
      text: { primary: token("--sz-color-body"), secondary: c.muted },
      background: { default: c.bg, paper: c.surface },
      divider: c.rule,
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: "var(--sz-font-body)",
      button: { fontWeight: 700, textTransform: "none" },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: "var(--sz-radius-pill)", fontWeight: 700 },
          containedPrimary: { boxShadow: "var(--button-primary-shadow)" },
        },
      },
      MuiPaper: {
        styleOverrides: {
          rounded: { borderRadius: "var(--sz-radius-card)" },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            background: "var(--dialog-bg)",
            border: "var(--dialog-border)",
            borderRadius: "var(--dialog-radius)",
            boxShadow: "var(--dialog-shadow)",
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: { root: { backgroundColor: "var(--dialog-scrim)" } },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: { background: "var(--sz-color-bg)" },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: "var(--input-radius)",
            background: "var(--input-bg)",
            "& .MuiOutlinedInput-notchedOutline": {
              borderWidth: "var(--primitive-border-rule)",
              borderColor: "var(--sz-color-line)",
            },
          },
        },
      },
      MuiPaginationItem: {
        styleOverrides: {
          root: {
            fontWeight: 700,
            color: "var(--pagination-fg)",
            borderColor: "var(--pagination-ring)",
            borderWidth: "var(--primitive-border-rule)",
            "&.Mui-selected, &.Mui-selected:hover": {
              backgroundColor: "var(--pagination-selected-bg)",
              color: "var(--pagination-selected-fg)",
              borderColor: "var(--sz-color-line)",
            },
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            background: "var(--menu-bg)",
            border: "var(--menu-border)",
            borderRadius: "var(--menu-radius)",
            boxShadow: "var(--menu-shadow)",
            marginTop: 8,
          },
          list: { padding: 8 },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            borderRadius: "var(--sz-radius-inner)",
            fontWeight: 700,
            minHeight: 44,
            gap: 12,
            "&:hover, &.Mui-focusVisible": { backgroundColor: "var(--menu-item-hover-bg)" },
            "&.Mui-selected, &.Mui-selected:hover": {
              backgroundColor: "var(--sz-color-selected)",
              color: "var(--sz-color-on-selected)",
            },
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: "none", fontWeight: 700, color: c.muted, "&.Mui-selected": { color: c.fg } },
        },
      },
      MuiTabs: {
        styleOverrides: { indicator: { backgroundColor: c.highlight, height: 4 } },
      },
      MuiRating: {
        styleOverrides: { iconFilled: { color: c.primary } },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { backgroundColor: c.rule, borderRadius: 999 },
          bar: { backgroundColor: c.primary },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { backgroundColor: c.inverse, color: c.onInverse, fontWeight: 600 },
        },
      },
    },
  });
};
