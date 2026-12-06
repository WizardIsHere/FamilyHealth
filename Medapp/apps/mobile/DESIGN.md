---
name: FamilyHealth
description: A family's medicines, lab reports and vaccines kept on one wall calendar, for caregivers and the parents they look after.
colors:
  calendar-white: "#FFFFFF"
  paper-sunk: "#F4F3F1"
  print-black: "#161616"
  pencil-grey: "#62605C"
  hairline: "#E4E1DC"
  placeholder-grey: "#A19E98"
  sunday-red: "#D7261E"
  sunday-red-tint: "#FCE8E6"
  ballpoint-blue: "#1F4FA8"
  ballpoint-blue-tint: "#E8EEF9"
  saffron: "#F0A202"
  saffron-tint: "#FDF1D6"
  night-paper: "#141414"
  night-paper-sunk: "#1E1E1E"
  night-ink: "#F2F0EC"
  night-pencil: "#A9A6A0"
  night-hairline: "#2E2D2B"
  night-red: "#FF6A5E"
  night-blue: "#93B2FF"
  night-saffron: "#F5B53A"
  member-pencil: "#3B3A37"
  member-hairline: "#BDBAB4"
  member-blue: "#163C85"
typography:
  numeral:
    fontFamily: "Barlow Condensed"
    fontSize: "112px"
    fontWeight: 800
    lineHeight: 0.86
    letterSpacing: "-2px"
  display:
    fontFamily: "Barlow Condensed"
    fontSize: "40px"
    fontWeight: 700
    lineHeight: 1.05
  title:
    fontFamily: "Barlow"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.2px"
  heading:
    fontFamily: "Barlow Condensed"
    fontSize: "14px"
    fontWeight: 700
    letterSpacing: "2px"
  body:
    fontFamily: "Barlow"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
  entry:
    fontFamily: "Barlow"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.2
  small:
    fontFamily: "Barlow"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.35
  caption:
    fontFamily: "Barlow Condensed"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "1.4px"
  status:
    fontFamily: "Barlow Condensed"
    fontSize: "14px"
    fontWeight: 700
    letterSpacing: "1.2px"
    fontFeature: "tnum"
rounded:
  input: "10px"
  sheet: "20px"
  pill: "999px"
spacing:
  unit: "4px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  gutter: "20px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ballpoint-blue}"
    textColor: "{colors.calendar-white}"
    typography: "{typography.entry}"
    rounded: "{rounded.pill}"
    height: "50px"
    padding: "0 20px"
  button-secondary:
    backgroundColor: "{colors.calendar-white}"
    textColor: "{colors.print-black}"
    rounded: "{rounded.pill}"
    height: "50px"
    padding: "0 20px"
  button-danger:
    backgroundColor: "{colors.calendar-white}"
    textColor: "{colors.sunday-red}"
    rounded: "{rounded.pill}"
    height: "50px"
  button-member:
    backgroundColor: "{colors.ballpoint-blue}"
    textColor: "{colors.calendar-white}"
    rounded: "{rounded.pill}"
    height: "64px"
  take-pill:
    backgroundColor: "{colors.ballpoint-blue}"
    textColor: "{colors.calendar-white}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 12px"
  chip:
    backgroundColor: "{colors.calendar-white}"
    textColor: "{colors.print-black}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 16px"
  chip-selected:
    backgroundColor: "{colors.print-black}"
    textColor: "{colors.calendar-white}"
    rounded: "{rounded.pill}"
    height: "44px"
  date-cell-selected:
    backgroundColor: "{colors.print-black}"
    textColor: "{colors.calendar-white}"
    height: "62px"
  field:
    backgroundColor: "{colors.calendar-white}"
    textColor: "{colors.print-black}"
    height: "48px"
  notice:
    backgroundColor: "{colors.ballpoint-blue-tint}"
    textColor: "{colors.print-black}"
    rounded: "{rounded.input}"
    padding: "16px"
  sheet:
    backgroundColor: "{colors.calendar-white}"
    rounded: "{rounded.sheet}"
    padding: "0 20px"
---

# Design System: FamilyHealth

<!-- impeccable:design-map -->
Name: FamilyHealth
Colors: primary: ballpoint-blue #1F4FA8; secondary: sunday-red #D7261E; tertiary: saffron #F0A202; neutral: calendar-white #FFFFFF; primary: ballpoint-blue-tint #E8EEF9; primary: night-blue #93B2FF (+17 more in the sidecar)
Fonts: Barlow Condensed (numeral, display, heading, caption, status); Barlow (title, body, entry, small)
Spacing: unit 4px, xs 4px, sm 8px, md 12px, lg 16px, gutter 20px, xl 24px, 2xl 32px
Radius: input 10px, sheet 20px, pill 999px
North Star: "The Family Wall Calendar"
Rules:
- The Three Inks Rule. Blue, red and saffron each have one meaning.
- The Not By Colour Alone Rule. Every state that has a colour also has a word and a drawn glyph: Taken with a check, Missed with a cross inside a pen ring, Due with a clock.
- The Tabular Rule. Times, counts and dates always use tabular figures so columns line up.
- The Member Scale Rule. Member Mode multiplies every text role by 1.4 and raises touch targets to 64pt; nothing else about the page changes.
- The Ledger Rule. Lists are ruled lines on the page.
- The Paper Rule. If it is part of the calendar page, it is flat.
Don't:
- Don't wrap content in white cards, shadows or tinted panels; use the rules.
- Don't put a small label above a heading; section heads sit on their own rule.
- Don't use emoji or text characters as icons; draw them in the single-stroke set.
- Don't add progress rings, gauges or sparklines as decoration; show numbers as numbers.
- Don't set text in saffron, or use red for anything that is neither a Sunday nor urgent.
- Don't ask anyone to type a date in YYYY-MM-DD.
Do:
- Do head any screen about a day with the date numeral and keep the selected day inked black.
- Do write medicine names in Ballpoint Blue and keep blue for things a person wrote or can tap.
- Do pair every status colour with a word and a drawn glyph from the single-stroke icon set.
- Do use chips, steppers and the month-page picker for every date, time, day and count.
- Do keep placeholders in Placeholder Grey so they never read as entered values.
- Do scale type by 1.4 and targets to 64pt in Member Mode.
Full: .impeccable/design-full.md (read a section when you need its detail)
