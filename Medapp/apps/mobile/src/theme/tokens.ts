// Wall Calendar world: the Kalnirnay-style two-colour print calendar on an Indian
// kitchen wall. Print black ink and Sunday red on calendar white; every entry and the
// primary action in ballpoint blue; almanac saffron for attention. Status is always
// a drawn glyph plus a word, never colour alone.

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
  saffron: string; // attention
  saffronTint: string;
  onSaffron: string;
  scrim: string;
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
  saffron: "#F0A202",
  saffronTint: "#FDF1D6",
  onSaffron: "#161616",
  scrim: "rgba(22,22,22,0.45)",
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
  saffron: "#F5B53A",
  saffronTint: "#3A2C10",
  onSaffron: "#161616",
  scrim: "rgba(0,0,0,0.6)",
};

export const color = { light, dark };

// Member Mode: AAA body contrast, 1.4x type, 64pt primary targets.
export const memberMode = {
  fontScale: 1.4,
  light: { ...light, inkMuted: "#3B3A37", rule: "#BDBAB4", blue: "#163C85" },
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
export const radius = { input: 10, sheet: 20, pill: 999 };
export const minTouch = 44;
export const memberTouch = 64;

// Avatar discs: inks from the calendar's own print, never status colours.
// Identity tones for people. Kept clear of the status colours (red, ballpoint blue, saffron)
// so a person's disc never reads as an alert or an action. All carry white text at 4.5:1+.
export const avatarInks = ["#161616", "#6B4A2B", "#2F5D50", "#74365C", "#46566A", "#8A5A12"];
