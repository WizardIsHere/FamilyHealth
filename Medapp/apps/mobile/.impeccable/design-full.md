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
  done-green: "#18723F"
  done-green-tint: "#DDF3E4"
  night-green: "#6FD596"
  marker-coral: "#A93A1F"
  marker-coral-tint: "#FFE3DC"
  marker-teal: "#0D6B5E"
  marker-teal-tint: "#D4F2EC"
  marker-violet: "#5B33B8"
  marker-violet-tint: "#E9E1FF"
  marker-marigold: "#855300"
  marker-marigold-tint: "#FFEDC7"
  marker-sky: "#14609C"
  marker-sky-tint: "#DAEEFF"
  marker-rose: "#A42C63"
  marker-rose-tint: "#FFE0EE"
  marker-leaf: "#386F1C"
  marker-leaf-tint: "#E0F3D6"
  marker-indigo: "#3E4C8A"
  marker-indigo-tint: "#E2E6F5"
  morning-ink: "#7A4A00"
  morning-tint: "#FFF1CC"
  afternoon-ink: "#135A8F"
  afternoon-tint: "#DDF0FF"
  evening-ink: "#963A17"
  evening-tint: "#FFE2D3"
  night-slot-ink: "#3F3A99"
  night-slot-tint: "#E5E3FA"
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
  card: "16px"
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
    backgroundColor: "{colors.ballpoint-blue-tint}"
    textColor: "{colors.ballpoint-blue}"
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
  status-taken:
    backgroundColor: "{colors.done-green-tint}"
    textColor: "{colors.done-green}"
    rounded: "{rounded.pill}"
    height: "28px"
  slot-head:
    backgroundColor: "{colors.morning-tint}"
    textColor: "{colors.morning-ink}"
    rounded: "{rounded.card}"
    height: "48px"
  tear-off-leaf:
    backgroundColor: "{colors.calendar-white}"
    textColor: "{colors.print-black}"
    rounded: "{rounded.card}"
  sheet:
    backgroundColor: "{colors.calendar-white}"
    rounded: "{rounded.sheet}"
    padding: "0 20px"
---

# Design System: FamilyHealth

## Overview

**Creative North Star: "The Family Wall Calendar"**

FamilyHealth is the calendar that hangs in the kitchen, the one everyone in the house writes on. Each dated screen is headed by a tear-off leaf: a red month band with two binding holes over a big condensed numeral. Below it, ruled entries are filled in with a ballpoint pen. A missed dose gets circled by hand in red pen, the way a parent would mark it on the real thing.

It is a family calendar, so it is marked up in many colours. Every person writes in their own marker colour, and their 3D portrait sits on a disc of it everywhere they appear: a caregiver can tell Amma's rows from Appa's before reading a word. Each part of the day has its own light, as a tinted band with a 3D sunrise, sun, sunset or moon. Status keeps fixed inks: blue for what you can act on, green for done, saffron for watch, red for urgent.

Structure still comes from rules and hairlines, not card stacks. Tints are reserved for things that are one thing: a person's header, a part of the day, the next dose, a tally. Dark mode is the same calendar at night, with its own deep tints and lifted inks rather than an inversion.

**Key Characteristics:**
- A tear-off calendar leaf heads every dated page; the selected day in the strip is inked solid black.
- Every person has a marker colour and a 3D portrait, used on every screen they appear on.
- Parts of the day are tinted bands with their own sun or moon.
- Blue means "tap to act"; green means done; saffron means watch; red means urgent or Sunday.
- Status is always a word plus a drawn glyph, never colour alone.
- Every date, time and count is chosen by tapping, never typed.

## Colors

Calendar paper and print black, four status inks with fixed meanings, eight marker colours for people, and four lights for the parts of the day.

### Primary
- **Ballpoint Blue** (ballpoint-blue): medicine names, the primary action, links, the Take pill, selected chips, the active tab. If something is blue, a person wrote it or can tap it.

### Secondary
- **Sunday Red** (sunday-red): the tear-off leaf's month band, Sundays, urgent alerts, missed doses, critical lab values and destructive actions. Passes 4.5:1 on white.

### Tertiary
- **Saffron** (saffron): attention that is not yet urgent: low supply, values outside range, vaccines due soon. A glyph fill or a pale tint; never text on white.
- **Done Green** (done-green): taken doses, given vaccines, values in range, "On track". Text in green passes 4.5:1 on white and on its tint.

### Marker colours (people)
- **Coral, Teal, Violet, Marigold, Sky, Rose, Leaf, Indigo** (marker-*): one per person, assigned in family order so people in one family never share one. The tint sits behind their 3D portrait and fills their profile header; the ink writes their name. They identify people and never carry status.

### Lights of the day
- **Morning, Afternoon, Evening, Night** (morning-*, afternoon-*, evening-*, night-slot-*): sunrise amber, midday sky, dusk coral, night indigo. Tinted section bands on Today and the next-dose card in Member Mode; secondary text on them uses the band's own ink, never grey.

### Neutral
- **Print Black** (print-black): body text, section rules, the inked selected day.
- **Calendar White** (calendar-white): the page.
- **Paper Sunk** (paper-sunk): resting status pills (Later, Skipped), segmented track, pressed states, placeholders.
- **Pencil Grey** (pencil-grey): secondary text, meta, captions.
- **Hairline** (hairline): row dividers and unselected outlines.
- **Placeholder Grey** (placeholder-grey): example text in empty fields, lighter than any real value.
- **Night set** (night-*): the same roles at night, with deep tints and lifted inks.
- **Member set** (member-*): Member Mode's higher-contrast overrides for older eyes.

### Named Rules
**The Inks Have Jobs Rule.** Blue acts, green is done, saffron watches, red is urgent or Sunday. Marker colours name people; lights name parts of the day. No colour does two of these jobs.

**The Not By Colour Alone Rule.** Every state that has a colour also has a word and a drawn glyph: Taken with a check, Missed with a cross inside a pen ring, Later with a clock.

## Typography

**Display Font:** Barlow Condensed (800 for numerals, 700 for display and headings)
**Body Font:** Barlow (400 to 700)

**Character:** The pairing of a printed calendar: compressed, heavy numerals and tracked capitals for the furniture of the page, and an open, friendly sans for everything a person reads.

### Hierarchy
- **Numeral** (800): the date on the tear-off leaf (about 60px on Today, scaled with the leaf), and 26 to 30px in date columns.
- **Display** (700, 40px, 1.05): a person's name on their profile; medicine name in Member Mode.
- **Title** (Barlow 700, 26px, 1.15): page titles (30 to 32px on tab roots) and sheet headlines.
- **Heading** (700, 14px, 2px tracking, uppercase): section heads on a black rule, and slot bands in the band's ink.
- **Body** (400, 16px, 1.4): sentences; report summaries at 17px.
- **Entry** (Barlow 600, 16px): medicine names in Ballpoint Blue.
- **Small** (400, 13px): row subtitles, hints, meta. A person's name in a subtitle is set 600 in their marker ink.
- **Caption** (600, 11px, 1.4px tracking, uppercase): field labels and date-column month lines.
- **Status** (700, 14px, 1px tracking, uppercase): status pills (Taken, Missed, Later).

### Named Rules
**The Tabular Rule.** Times, counts and dates always use tabular figures so columns line up.

**The Member Scale Rule.** Member Mode multiplies every text role by 1.4 and raises touch targets to 64pt; rows drop their small pictures so names keep their width.

## Layout

A single column with a 20px gutter, capped at 640px and centred on large screens. Spacing steps in 4px units. Dated lists use a fixed 64px time or date column with a hairline on its right, then a 38px portrait or medicine picture, the entry, and the state pill on the right. Rows are at least 56 to 60px tall.

Sections stack with 24px above each head. Bottom tabs (Today, Family, Reports, Settings) sit under a hairline. Forms keep their primary action in a footer pinned above the keyboard.

### Named Rules
**The Ledger Rule.** Lists are ruled lines on the page. Tints belong to things that are one thing (a person's header, a part of the day, the next dose, a tally), never to every row.

## Elevation & Depth

Nearly flat. The tear-off leaf is the one object that rests on the page, with a soft shadow (4px down, 10px blur, 10% black). Otherwise depth appears only where something sits on top: bottom sheets over a 45% scrim with 20px top corners. Buttons scale to 0.98 while pressed.

### Named Rules
**The Paper Rule.** If it is part of the calendar page, it is flat. Only the tear-off leaf and sheets laid over the page may separate from it.

## Shapes

Square-cut page furniture (rules, date cells, time columns) against round touch shapes (pills for buttons, chips, status and the segmented control; circles for portraits and steppers). Tinted containers use 16px corners (24 to 28px for the profile header and the Member Mode card). Inputs carry no box, just a ruled underline.

The one irregular shape is the pen ring: a hand-drawn, slightly unclosed red loop around Missed.

## Components

### Buttons
- **Shape:** full pill (999px), 50px tall; 64px in Member Mode and for big actions.
- **Primary:** Ballpoint Blue fill, white label in Barlow 600, optional leading line icon.
- **Secondary:** 1.5px black outline, black label.
- **Danger:** 1.5px red outline, red label, only after a confirming sheet.
- **Quiet:** blue label with no frame.
- **Take pill:** a compact 36px blue pill with a check, inline in dose rows (64px in Member Mode).

### Chips
- **Style:** 44px pills, 1.5px hairline outline, black label.
- **Selected:** Ballpoint Blue outline on a blue tint with a blue check. Person chips carry the portrait at their leading edge.

### Status pills
Tinted pills with glyph and word: Taken (green), Missed (red word inside the pen ring, no pill), Due (saffron tint), Later, Skipped and Planned (paper sunk).

### Containers
- **Notice:** a 16px-rounded tint (blue information, green success, saffron attention, red urgent) with a leading glyph or a 3D picture.
- **Slot band:** the part of the day as a 48px tinted band with its 3D sun or moon, the name in tracked caps and a tally, all in the band's ink.
- **Profile header:** the member's marker tint, 24px corners, their 100px portrait in a white ring with an edit badge for admins.
- **Tally tiles:** report counts as three tinted tiles: Critical red, Outside range saffron, In range green.

### Inputs / Fields
- **Style:** caption label above; 18px Barlow 500 value on a 1px black underline; no box.
- **Focus:** underline thickens to 2px Ballpoint Blue. **Error:** red underline plus a red glyph and sentence.
- **Picker fields:** open a calendar, time or year sheet. Nothing date-shaped is typed.
- **Steppers:** blue-tint discs with blue plus and minus.

### Navigation
- **Tab bar:** four line icons with labels; the active tab sits in a 60 by 32px blue-tint pill with a blue icon and label.
- **Stack screens:** a back arrow and an inline title; forms open as modals.

### Tear-off Leaf and Date Header (signature)
A 92px calendar leaf: red month band with two binding holes, the numeral (red on Sundays), and the weekday. Beside it, the title (Today, Yesterday, Tomorrow, Looking back, Coming up), the full date, and the day's tally as a count plus one segment per dose: green taken, red missed, grey open.

### Date Strip (signature)
Seven ruled day cells with chevrons to page by week. The selected day is inked black, Sundays are red, today is underlined, a dot marks a day with missed doses. Under it: Back to today and Pick a date.

### Month Page Picker (signature)
A bottom sheet styled as the month page: red month title (tap for a 12-year grid), weekday initials with Sunday in red, ruled day cells, Today and Yesterday shortcuts, and Done.

### Dose Row with Pen Ring (signature)
Time column, the person's portrait on shared lists (or the medicine's 3D picture on one person's list), the medicine in blue with the person's name in their marker ink, and the state on the right: Take pill when due, a status pill otherwise, and the red pen ring around Missed. Tapping opens a sheet to take it, take it late or skip it.

### Portraits and 3D pictures
- **Portraits:** Microsoft Fluent Emoji 3D people (MIT), 14 figures in 6 skin tones, chosen per person and stored as `figure:tone`; "Automatic" follows age and sex. Always on a disc of the person's marker tint; alerts add a red or saffron badge.
- **3D pictures:** the medicine's form (pill, spoon for syrup, droplet, lungs for inhalers, syringe), the parts of the day, and done or empty states (party popper, house, test tube). They illustrate content and are never used as controls.
- **Icon tiles:** settings and action rows lead with a white line icon on a solid rounded tile.

## Do's and Don'ts

### Do:
- **Do** head any screen about a day with the tear-off leaf and keep the selected day inked black.
- **Do** show each person with their portrait and marker colour wherever they appear.
- **Do** write medicine names in Ballpoint Blue and keep blue for things a person wrote or can tap.
- **Do** pair every status colour with a word and a drawn glyph.
- **Do** use chips, steppers and the month-page picker for every date, time, day and count.
- **Do** scale type by 1.4 and targets to 64pt in Member Mode.

### Don't:
- **Don't** tint every row or stack content in cards; tints are for a person, a part of the day, the next dose or a tally.
- **Don't** put a small label above a heading; section heads sit on their own rule.
- **Don't** use 3D pictures or emoji characters as controls; controls use the single-stroke icon set.
- **Don't** let a marker colour carry status, or a status ink identify a person.
- **Don't** set text in saffron, or grey text on a tinted surface; use the surface's own ink.
- **Don't** ask anyone to type a date in YYYY-MM-DD.
