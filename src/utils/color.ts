// Built-in WCAG color contrast calculator — no external dependencies

export interface ContrastResult {
  ratio: number;
  passesNormalText: boolean; // >= 4.5:1
  passesLargeText: boolean; // >= 3:1
  passesUIElement: boolean; // >= 3:1
}

// Named CSS colors (subset covering common ones)
const NAMED_COLORS: Record<string, [number, number, number]> = {
  black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], green: [0, 128, 0],
  blue: [0, 0, 255], yellow: [255, 255, 0], gray: [128, 128, 128], grey: [128, 128, 128],
  silver: [192, 192, 192], maroon: [128, 0, 0], olive: [128, 128, 0], lime: [0, 255, 0],
  aqua: [0, 255, 255], teal: [0, 128, 128], navy: [0, 0, 128], fuchsia: [255, 0, 255],
  purple: [128, 0, 128], orange: [255, 165, 0], pink: [255, 192, 203],
  brown: [165, 42, 42], coral: [255, 127, 80], crimson: [220, 20, 60],
  darkblue: [0, 0, 139], darkgray: [169, 169, 169], darkgreen: [0, 100, 0],
  darkred: [139, 0, 0], gold: [255, 215, 0], indigo: [75, 0, 130],
  ivory: [255, 255, 240], khaki: [240, 230, 140], lavender: [230, 230, 250],
  lightblue: [173, 216, 230], lightgray: [211, 211, 211], lightgreen: [144, 238, 144],
  linen: [250, 240, 230], magenta: [255, 0, 255], mintcream: [245, 255, 250],
  mistyrose: [255, 228, 225], moccasin: [255, 228, 181], navajowhite: [255, 222, 173],
  oldlace: [253, 245, 230], orchid: [218, 112, 214], salmon: [250, 128, 114],
  sienna: [160, 82, 45], skyblue: [135, 206, 235], slategray: [112, 128, 144],
  snow: [255, 250, 250], steelblue: [70, 130, 180], tan: [210, 180, 140],
  thistle: [216, 191, 216], tomato: [255, 99, 71], turquoise: [64, 224, 208],
  violet: [238, 130, 238], wheat: [245, 222, 179], whitesmoke: [245, 245, 245],
  yellowgreen: [154, 205, 50], transparent: [0, 0, 0],
};

function parseColor(value: string): [number, number, number] | null {
  const v = value.trim().toLowerCase();

  // Named color
  if (NAMED_COLORS[v]) return NAMED_COLORS[v];

  // #RGB
  let m = v.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (m) return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];

  // #RRGGBB
  m = v.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/);
  if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];

  // #RRGGBBAA
  m = v.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/);
  if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];

  // rgb(r, g, b) or rgba(r, g, b, a)
  m = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [parseInt(m[1]), parseInt(m[2]), parseInt(m[3])];

  return null;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r / 255, g / 255, b / 255].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function calculateContrast(foreground: string, background: string): ContrastResult | null {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (!fg || !bg) return null;

  const l1 = relativeLuminance(...fg);
  const l2 = relativeLuminance(...bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const ratio = Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;

  return {
    ratio,
    passesNormalText: ratio >= 4.5,
    passesLargeText: ratio >= 3,
    passesUIElement: ratio >= 3,
  };
}

export function isLargeText(fontSizePx: number, isBold: boolean): boolean {
  if (isBold) return fontSizePx >= 18.66;
  return fontSizePx >= 24;
}

export function parseFontSize(value: string): number | null {
  const match = value.match(/^([\d.]+)\s*(px|pt|rem|em)$/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  const unit = match[2];
  switch (unit) {
    case 'px': return num;
    case 'pt': return num * 1.333;
    case 'rem':
    case 'em': return num * 16;
    default: return null;
  }
}

export function isCssColor(value: string): boolean {
  return parseColor(value) !== null;
}
