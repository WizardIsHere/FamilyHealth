// Palette: Indigo + Emerald — modern, premium, trustworthy (the health/fintech-adjacent
// direction users actually responded to, after warm terracotta/orange read as off-brand
// for a health app). Indigo is the one interactive accent; green/amber/red are
// semantic-only (dose/lab/vaccine status), never decorative, and status is always
// icon + text label, never color alone.
export const color = {
  light: {
    bg: "#FAFAFA",
    surface: "#FFFFFF",
    text: "#18181B",
    textMuted: "#71717A",
    border: "#E4E4E7",
    accent: "#4F46E5",
    accentText: "#FFFFFF",
    secondary: "#059669",
    secondaryText: "#FFFFFF",
    danger: "#DC2626",
    warning: "#D97706",
    success: "#059669",
  },
  dark: {
    bg: "#121214",
    surface: "#1C1C1F",
    text: "#F4F4F5",
    textMuted: "#A1A1AA",
    border: "#2E2E33",
    accent: "#818CF8",
    accentText: "#1E1B4B",
    secondary: "#34D399",
    secondaryText: "#042F2E",
    danger: "#F87171",
    warning: "#FBBF24",
    success: "#34D399",
  },
};

export type Theme = typeof color.light;

// Member Mode: AAA body-text contrast + 1.4x type scale + darker accent (stronger button contrast).
export const memberMode = {
  fontScale: 1.4,
  light: { ...color.light, text: "#000000", textMuted: "#27272A", border: "#7A7A7A", accent: "#3730A3" },
  dark: { ...color.dark, text: "#FFFFFF", textMuted: "#E4E4E7", border: "#8A8A8A", accent: "#A5B4FC", accentText: "#1E1B4B" },
};

// Lexend for headings (researched for reading proficiency — matters for Member Mode's
// older users), Source Sans 3 for body copy.
export const font = {
  regular: "SourceSans3_400Regular",
  medium: "SourceSans3_500Medium",
  semibold: "SourceSans3_600SemiBold",
  bold: "SourceSans3_700Bold",
  heading: "Lexend_700Bold",
  headingSemibold: "Lexend_600SemiBold",
};

export const radius = { card: 16, pill: 999 };
export const space = (n: number) => n * 4;
export const minTouch = 44;

// Subtle elevation so cards read as raised surfaces, not flat outlines.
export const shadow = {
  card: {
    shadowColor: "#18181B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  raised: {
    shadowColor: "#18181B",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
};
