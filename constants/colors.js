
export const Colors = {
  primary: "#4E6E4D",
  primaryDark: "#1B3A1A",
  primaryLight: "#A8CBA0",
  background: "#F0F0F0",
  surface: "#FFFFFF",
  text: "#2C2C2C",
  secondaryText: "#4E6E4D",
  border: "#A8CBA0",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
  low: "#22C55E",
  medium: "#F59E0B",
  high: "#EF4444",
};

export const DarkColors = {
  ...Colors,
  primary: "#A8CBA0",
  primaryDark: "#D1E7CC",
  primaryLight: "#354D38",
  background: "#151A16",
  surface: "#242C26",
  text: "#F2F5F2",
  secondaryText: "#B3CBB1",
  border: "#49604A",
};

export const DEFAULT_ACCENT = "#4E6E4D";

export const ACCENT_PRESETS = [
  { name: "Default Green", value: DEFAULT_ACCENT },
  { name: "Ocean Blue", value: "#2563EB" },
  { name: "Royal Purple", value: "#7C3AED" },
  { name: "Rose Pink", value: "#DB2777" },
  { name: "Sunset Orange", value: "#EA580C" },
  { name: "Crimson Red", value: "#DC2626" },
  { name: "Teal", value: "#0D9488" },
  { name: "Slate Gray", value: "#475569" },
];

export function normalizeAccent(value) {
  if (typeof value !== "string") return null;

  const hex = value.trim().replace(/^#/, "");

  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return null;
  }

  return `#${hex.toUpperCase()}`;
}

function mixColors(first, second, amount) {
  const a = first.replace("#", "");
  const b = second.replace("#", "");

  const channels = [0, 2, 4].map((index) => {
    const x = parseInt(a.slice(index, index + 2), 16);
    const y = parseInt(b.slice(index, index + 2), 16);

    return Math.round(x + (y - x) * amount)
      .toString(16)
      .padStart(2, "0");
  });

  return `#${channels.join("")}`.toUpperCase();
}

function luminance(hex) {
  const channels = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;

    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });

  return (
    channels[0] * 0.2126 +
    channels[1] * 0.7152 +
    channels[2] * 0.0722
  );
}

function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);

  return (Math.max(x, y) + 0.05) /
    (Math.min(x, y) + 0.05);
}

function ensureContrast(color, background, target) {
  let result = color;

  for (let i = 0; i < 30; i++) {
    if (contrast(result, background) >= 4.5) break;
    result = mixColors(result, target, 0.15);
  }

  return result;
}

export function createThemeColors(isDark, accentColor) {
  const accent = normalizeAccent(accentColor) || DEFAULT_ACCENT;
  const base = isDark ? DarkColors : Colors;

  if (accent === DEFAULT_ACCENT) {
    return {
      ...base,
      onPrimary: isDark ? "#151A16" : "#FFFFFF",
      tabActiveBackground: "#A8CBA0",
      tabActiveText: "#1B3A1A",
      tabBackground: isDark ? "#202E23" : "#2C2C2C",
      tabInactive: isDark ? "#B4C8B6" : "#D0D0D0",
      tabBorder: isDark ? "#3E5743" : "transparent",
    };
  }

  const lightPrimary = ensureContrast(
    accent,
    "#F0F0F0",
    "#000000"
  );

  const darkPrimary = ensureContrast(
    mixColors(accent, "#FFFFFF", 0.45),
    "#242C26",
    "#FFFFFF"
  );

  const primary = isDark ? darkPrimary : lightPrimary;

  const tabActiveBackground = mixColors(
    accent,
    "#FFFFFF",
    0.55
  );

  return {
    ...base,

    primary,

    primaryDark: isDark
      ? mixColors(accent, "#FFFFFF", 0.75)
      : mixColors(lightPrimary, "#000000", 0.4),

    primaryLight: isDark
      ? mixColors(accent, "#202020", 0.78)
      : mixColors(accent, "#FFFFFF", 0.78),

    background: isDark ? "#151515" : "#F0F0F0",

    surface: isDark ? "#242424" : "#FFFFFF",

    text: isDark ? "#F2F2F2" : "#2C2C2C",

    secondaryText: primary,

    border: isDark
      ? mixColors(accent, "#303030", 0.65)
      : mixColors(accent, "#FFFFFF", 0.55),

    onPrimary: contrast(primary, "#FFFFFF") >= 4.5
      ? "#FFFFFF"
      : "#000000",

    tabActiveBackground,

    tabActiveText: ensureContrast(
      mixColors(accent, "#000000", 0.65),
      tabActiveBackground,
      "#000000"
    ),

    tabBackground: isDark
      ? mixColors(accent, "#202020", 0.85)
      : "#2C2C2C",

    tabInactive: "#D0D0D0",

    tabBorder: isDark
      ? mixColors(accent, "#303030", 0.65)
      : "transparent",
  };
}
