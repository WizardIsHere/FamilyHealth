// Wall Calendar world: a family calendar on an Indian kitchen wall, marked up by
// everyone in the house. Print black and Sunday red on calendar white; the primary
// action in ballpoint blue; almanac saffron for attention; green when a dose is taken.
// Each person writes in their own marker colour, and each part of the day has its own
// tint. Status is always a drawn glyph plus a word, never colour alone.

export type Theme = {
  paper: string; // ground
  paperSunk: string; // inputs, sheets' inner wells
  ink: string; // primary text, rules
  inkMuted: string; // secondary text
  placeholder: string; // example text inside empty fields; lighter than any real value
  rule: string; // hairlines
  red: string; // urgent, missed, Sundays
  redTint: string;
  blue: string; // entries + primary action
  blueTint: string;
  onBlue: string;
  onRed: string; // text on a red fill
  saffron: string; // attention
  saffronTint: string;
  onSaffron: string;
  green: string; // taken, done, in range
  greenTint: string;
  scrim: string;
  shadow: string;
  // Two chart series (top/bottom blood pressure, fasting/after-meal sugar). Checked for
  // colour-blind separation and contrast against paper; never used for status.
  seriesA: string;
  seriesB: string;
};

const light: Theme = {
  paper: "#FFFFFF",
  paperSunk: "#F4F3F1",
  ink: "#161616",
  inkMuted: "#62605C",
  placeholder: "#A19E98",
  rule: "#E4E1DC",
  red: "#D7261E",
  redTint: "#FCE8E6",
  blue: "#1F4FA8",
  blueTint: "#E8EEF9",
  onBlue: "#FFFFFF",
  onRed: "#FFFFFF",
  saffron: "#F0A202",
  saffronTint: "#FDF1D6",
  onSaffron: "#161616",
  green: "#18723F",
  greenTint: "#DDF3E4",
  scrim: "rgba(22,22,22,0.45)",
  shadow: "#161616",
  seriesA: "#1F4FA8",
  seriesB: "#0D8F7A",
};

// The same calendar read at night: ink ground, paper text, inks lifted for contrast.
const dark: Theme = {
  paper: "#141414",
  paperSunk: "#1E1E1E",
  ink: "#F2F0EC",
  inkMuted: "#A9A6A0",
  placeholder: "#6F6C67",
  rule: "#2E2D2B",
  red: "#FF6A5E",
  redTint: "#3A1C1A",
  blue: "#93B2FF",
  blueTint: "#1B2540",
  onBlue: "#0B1A3A",
  onRed: "#1A0A08",
  saffron: "#F5B53A",
  saffronTint: "#3A2C10",
  onSaffron: "#161616",
  green: "#6FD596",
  greenTint: "#15301F",
  scrim: "rgba(0,0,0,0.6)",
  shadow: "#000000",
  seriesA: "#7393EA",
  seriesB: "#2FAE8F",
};

export const color = { light, dark };

// Member Mode: AAA body contrast, 1.4x type, 64pt primary targets.
export const memberMode = {
  fontScale: 1.4,
  light: { ...light, inkMuted: "#3B3A37", rule: "#BDBAB4", blue: "#163C85", green: "#17683A" },
  dark: { ...dark, inkMuted: "#D6D3CD", rule: "#55524D" },
};

export const font = {
  regular: "Barlow_400Regular",
  medium: "Barlow_500Medium",
  semibold: "Barlow_600SemiBold",
  bold: "Barlow_700Bold",
  // Condensed: numerals, dates, tracked caps headings, status words
  cMedium: "BarlowCondensed_500Medium",
  cSemibold: "BarlowCondensed_600SemiBold",
  cBold: "BarlowCondensed_700Bold",
  cBlack: "BarlowCondensed_800ExtraBold",
};

// One type family, strict scale steps (the specimen's discipline).
export const type = {
  numeral: 112, // the calendar date
  display: 40, // big counts and member-mode time
  title: 26,
  heading: 14, // tracked condensed caps section heads
  body: 16,
  small: 13,
  caption: 11,
};

// 8pt cell grid; space(1) = 4 for hairline tweaks, space(2) = one cell.
export const space = (n: number) => n * 4;
export const gutter = 20;
export const radius = { input: 10, card: 16, sheet: 20, pill: 999 };
export const minTouch = 44;
export const memberTouch = 64;

// Marker colours, one per person in the family (assigned in family order). The tint
// sits behind their 3D portrait; the ink writes their name and passes 4.5:1 on paper
// and on its own tint. They identify people only; status keeps its own glyphs and words.
export type Hue = { tint: string; ink: string };
export const memberHues: { light: Hue[]; dark: Hue[] } = {
  light: [
    { tint: "#FFE3DC", ink: "#A93A1F" }, // coral
    { tint: "#D4F2EC", ink: "#0D6B5E" }, // teal
    { tint: "#E9E1FF", ink: "#5B33B8" }, // violet
    { tint: "#FFEDC7", ink: "#855300" }, // marigold
    { tint: "#DAEEFF", ink: "#14609C" }, // sky
    { tint: "#FFE0EE", ink: "#A42C63" }, // rose
    { tint: "#E0F3D6", ink: "#386F1C" }, // leaf
    { tint: "#E2E6F5", ink: "#3E4C8A" }, // indigo
  ],
  dark: [
    { tint: "#3D221C", ink: "#FFA894" },
    { tint: "#10302B", ink: "#6FD8C6" },
    { tint: "#2A2142", ink: "#BCA6FF" },
    { tint: "#3A2A0E", ink: "#F7C661" },
    { tint: "#132B40", ink: "#8CC8FF" },
    { tint: "#3D1C2B", ink: "#FF9CC6" },
    { tint: "#1D3018", ink: "#A3D98A" },
    { tint: "#1F2440", ink: "#A8B4F0" },
  ],
};

// The four parts of the day, each with its own light: sunrise, midday sky, dusk, night.
export const slotHues: Record<"Morning" | "Afternoon" | "Evening" | "Night", { light: Hue; dark: Hue }> = {
  Morning: { light: { tint: "#FFF1CC", ink: "#7A4A00" }, dark: { tint: "#3A2C0C", ink: "#F6C65B" } },
  Afternoon: { light: { tint: "#DDF0FF", ink: "#135A8F" }, dark: { tint: "#12293D", ink: "#8DC6F5" } },
  Evening: { light: { tint: "#FFE2D3", ink: "#963A17" }, dark: { tint: "#3B2016", ink: "#FFAE8A" } },
  Night: { light: { tint: "#E5E3FA", ink: "#3F3A99" }, dark: { tint: "#221F45", ink: "#B5B0FF" } },
};

// Solid tiles behind white line icons on settings and action rows (white passes 4.5:1 on each).
export const tiles = {
  blue: "#1F4FA8",
  violet: "#5B33B8",
  teal: "#0D6B5E",
  coral: "#A93A1F",
  marigold: "#855300",
  rose: "#A42C63",
  leaf: "#386F1C",
  slate: "#4A4F5C",
  red: "#C42019",
};
