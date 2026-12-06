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

## Overview

**Creative North Star: "The Family Wall Calendar"**

FamilyHealth is the printed calendar that hangs in the kitchen, the one everyone in the house writes on. Each screen is a calendar page: a huge condensed date numeral, the day and month printed in tracked capitals, and below it ruled entries filled in with a ballpoint pen. Sundays and anything that cannot wait are printed in red. A missed dose gets circled by hand in red pen, the way a parent would mark it on the real thing.

The system is flat and typographic. Structure comes from black section rules and grey hairlines, not from cards, shadows or tinted panels. Colour is rationed: black print carries the page, blue ink marks what a person wrote or can act on, red marks Sundays and urgency, and saffron marks things to keep an eye on. The density is that of a well-kept ledger, rows of time, person, medicine and state, scannable in one pass by a tired caregiver or a parent in reading glasses.

It refuses the generic health-app look: white cards on grey, a single blue accent everywhere, progress rings and pastel gradients. Dark mode is the same calendar at night, not a different product.

**Key Characteristics:**
- A giant date numeral heads every dated page; the selected day is inked solid black.
- Ruled lists with a time column, never card stacks.
- Blue means "written in" or "tap to act"; red means Sunday or urgent; saffron means watch.
- Status is always a word plus a drawn glyph, never colour alone.
- Every date, time and count is chosen by tapping, never typed.

## Colors

Print on calendar paper: one near-black, one paper white, and three inks with fixed meanings.

### Primary
- **Ballpoint Blue** (ballpoint-blue): the ink of entries. Medicine names, the primary action, links and the Take pill. If something is blue, a person wrote it or can tap it.

### Secondary
- **Sunday Red** (sunday-red): Sundays on every date surface, the month line under the numeral, urgent alerts, missed doses, critical lab values, destructive actions and the active-tab tick. On a white ground it passes 4.5:1 for text.

### Tertiary
- **Saffron** (saffron): attention that is not yet urgent: low supply, values outside range, vaccines due soon. Used only as a glyph fill (the printed warning triangle carries a black mark) or a pale tint; never as text on white.

### Neutral
- **Print Black** (print-black): body text, rules, the inked selected day, selected chips.
- **Calendar White** (calendar-white): the page.
- **Paper Sunk** (paper-sunk): pressed states and loading placeholders only.
- **Pencil Grey** (pencil-grey): secondary text, meta, captions.
- **Hairline** (hairline): row dividers and unselected chip outlines.
- **Placeholder Grey** (placeholder-grey): example text inside empty fields, deliberately lighter than any real value so an empty field never looks filled.
- **Night set** (night-paper, night-ink, night-red, night-blue, night-saffron): the same roles at night, with lifted red and blue for contrast on the dark page.
- **Member set** (member-pencil, member-hairline, member-blue): Member Mode's higher-contrast overrides for older eyes, aiming at AAA.

### Named Rules
**The Three Inks Rule.** Blue, red and saffron each have one meaning. Never use red for decoration, blue for a status, or saffron for text.

**The Not By Colour Alone Rule.** Every state that has a colour also has a word and a drawn glyph: Taken with a check, Missed with a cross inside a pen ring, Due with a clock.

## Typography

**Display Font:** Barlow Condensed (800 for numerals, 700 for display and headings)
**Body Font:** Barlow (400 to 700)

**Character:** The pairing of a printed calendar: compressed, heavy numerals and tracked capitals for the furniture of the page, and an open, friendly sans for everything a person reads.

### Hierarchy
- **Numeral** (800, 112px, 0.86): the date at the head of Today. Smaller siblings appear at 80 to 96px on the report and Member Mode, and 26 to 30px in date columns.
- **Display** (700, 40px, 1.05): a person's name on their profile; medicine name in Member Mode.
- **Title** (Barlow 700, 26px, 1.15): page titles (32px on tab roots) and sheet headlines.
- **Heading** (700, 14px, 2px tracking, uppercase): section heads sitting on a black rule.
- **Body** (400, 16px, 1.4): sentences; report summaries at 17px with 26px leading.
- **Entry** (Barlow 600, 16px): medicine names in Ballpoint Blue.
- **Small** (400, 13px): row subtitles, hints, meta.
- **Caption** (600, 11px, 1.4px tracking, uppercase): field labels and small date-column month lines.
- **Status** (700, 14px, 1.2px tracking, uppercase): status words (Taken, Missed, Upcoming).

### Named Rules
**The Tabular Rule.** Times, counts and dates always use tabular figures so columns line up.

**The Member Scale Rule.** Member Mode multiplies every text role by 1.4 and raises touch targets to 64pt; nothing else about the page changes.

## Layout

A single column with a 20px gutter, capped at 640px wide and centred on large screens. Spacing steps in 4px units. Every dated list uses a fixed 64px time or date column with a hairline on its right, then the entry, then the state, right-aligned. Rows are at least 56 to 60px tall.

Sections stack with 24px above each section head. A page head ends in a 2px black rule. Bottom tabs (Today, Family, Reports, Settings) sit under a 1px black rule. Forms keep their primary action in a footer pinned above the keyboard.

### Named Rules
**The Ledger Rule.** Lists are ruled lines on the page. Do not wrap rows in cards, tint their backgrounds or float them on shadows.

## Elevation & Depth

Flat. Nothing at rest casts a shadow. Depth appears only where something sits on top of the page: bottom sheets slide up over a 45% black scrim with 20px top corners. Pressed states darken to Paper Sunk or drop opacity; buttons scale to 0.98 while pressed.

### Named Rules
**The Paper Rule.** If it is part of the calendar page, it is flat. Only a sheet laid over the page may separate from it.

## Shapes

Square-cut page furniture (rules, date cells, time columns) against fully round touch shapes (pills for buttons, chips and the segmented control, circles for avatars and stepper buttons). Inputs carry no box, just a ruled underline. The only intermediate radii are 10px for notices and weekday keys and 20px for sheet tops.

The one irregular shape is the pen ring: a hand-drawn, slightly unclosed red loop around Missed and Overdue.

## Components

### Buttons
- **Shape:** full pill (999px), 50px tall; 64px in Member Mode and for big actions.
- **Primary:** Ballpoint Blue fill, white label in Barlow 600, optional leading line icon.
- **Secondary:** 1.5px black outline on the page, black label.
- **Danger:** 1.5px red outline, red label, used only after a confirming sheet.
- **Quiet:** blue label with no frame, for secondary links such as Forgot password.
- **Take pill:** a compact 36px blue pill with a check, inline in dose rows (64px in Member Mode).

### Chips
- **Style:** 44px pills, 1.5px hairline outline, black label.
- **State:** selected chips are inked solid black with a white check, like a marked date. Used for relations, forms, preset times, how-to-take notes and the report filter.

### Cards / Containers
There are no cards. Grouping comes from section heads and rules. The one tinted container is the **Notice**: a 10px-rounded tint (blue for information, saffron for attention, red for urgent) with a leading glyph, for disclaimers and confirmations.

### Inputs / Fields
- **Style:** caption label above; 18px Barlow 500 value on a 1px black underline; no box.
- **Focus:** underline thickens to 2px Ballpoint Blue.
- **Error:** underline turns red and a red glyph plus sentence appears below.
- **Picker fields:** look like fields but open a sheet: calendar, time or year grid. Nothing date-shaped is typed.

### Navigation
- **Tab bar:** four line icons with labels; the active tab is ink with a bolder stroke and a 28 by 3px red tick above it, the way you would mark today on the calendar.
- **Stack screens:** a back arrow and an inline title; forms open as modals.

### Date Header (signature)
The 112px numeral, with a title (Today, Yesterday, Tomorrow, or Looking back / Coming up), the weekday and the month in tracked capitals beside it, and an optional taken tally on the right behind a hairline. Sundays print the numeral red.

### Date Strip (signature)
Seven ruled day cells with chevrons to page by week. The selected day is inked black, Sundays are red, today is underlined, and a small dot marks a day with missed doses. Under it: Back to today and Pick a date, which opens the month page.

### Month Page Picker (signature)
A bottom sheet styled as the calendar's month page: red month title (tap for a 12-year grid), weekday initials with Sunday in red, ruled day cells, Today and Yesterday shortcuts, and Done.

### Dose Row with Pen Ring (signature)
Time column, person avatar (on shared lists), medicine in blue with the person below, and the state on the right: a Take pill when due, a status word otherwise, and a red pen ring around Missed. Tapping a row opens a sheet to take it, take it late or skip it.

### Avatars
Flat discs with a two-letter monogram in identity tones kept clear of the three inks. Family and profile screens use the 3D figures instead.

## Do's and Don'ts

### Do:
- **Do** head any screen about a day with the date numeral and keep the selected day inked black.
- **Do** write medicine names in Ballpoint Blue and keep blue for things a person wrote or can tap.
- **Do** pair every status colour with a word and a drawn glyph from the single-stroke icon set.
- **Do** use chips, steppers and the month-page picker for every date, time, day and count.
- **Do** keep placeholders in Placeholder Grey so they never read as entered values.
- **Do** scale type by 1.4 and targets to 64pt in Member Mode.

### Don't:
- **Don't** wrap content in white cards, shadows or tinted panels; use the rules.
- **Don't** put a small label above a heading; section heads sit on their own rule.
- **Don't** use emoji or text characters as icons; draw them in the single-stroke set.
- **Don't** add progress rings, gauges or sparklines as decoration; show numbers as numbers.
- **Don't** set text in saffron, or use red for anything that is neither a Sunday nor urgent.
- **Don't** ask anyone to type a date in YYYY-MM-DD.
