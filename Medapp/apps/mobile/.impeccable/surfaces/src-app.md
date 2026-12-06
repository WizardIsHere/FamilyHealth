---
version: 1
slug: "src-app"
primary_target: "src/app"
related_targets: []
---

# FamilyHealth app (all screens)

Scope: every screen of the Expo app (auth, Today, Family, member detail, medications, lab reports, vaccinations, Member Mode, Settings). Visitor mode: Operate. Phone first, iOS and Android; web is a preview.

Audience and job: caregivers checking whether everyone in the family is okay today and acting in a few taps; elderly members marking today's doses in Member Mode.

Constraints: native controls and navigation (bottom tab bar: Today, Family, Reports, Settings; stack pushes and sheets on top); dates, times, days and quantities are picked, never typed; status is never color alone; 44pt targets, 64pt in Member Mode; dark mode first-class.

## Direction contract

THESIS: The family's health written onto the wall calendar every Indian kitchen already checks. Refuses the category default of white cards, a blue accent and progress rings: the day is a printed page, not a dashboard.

OWN-WORLD: Kalnirnay-style two-colour print. Calendar white ground, print black #161616 ink, Sunday red #D7261E for urgency and Sundays, ballpoint blue #1F4FA8 for every entry and the primary action, almanac saffron #F0A202 for attention. Barlow Condensed numerals and tracked caps headings over Barlow text. Ruled hairlines and black section rules instead of cards; avatars are flat coloured discs. Dark: the same calendar read at night, ink ground with paper text.

STORY: The caregiver opens on today: sees the date, how many doses are done, what needs attention, and each time slot's entries; taps a day to look back or ahead; taps an alert or a member to act. A parent in Member Mode sees only the next thing to take and one big blue button.

FIRST VIEWPORT: Huge condensed date numeral at top left beside "Today / SATURDAY / DECEMBER 2026", a taken tally at right, a black rule; a seven-day ruled strip with the selected day inked black and Sundays red; "Needs attention" rows with drawn red and saffron glyphs; then Morning / Afternoon / Night ruled lists of blue-ink doses with Take buttons; tab bar with a red tick over the active tab.

FORM: Wall Calendar, position 1 of the ordered list (IMPECCABLE’S PICK), seed:efbb203f20c52eea. Signature move: missed entries are circled by a hand-drawn red pen ring, and the selected day is inked like a marked calendar date. Raises kept: one type family on strict scale steps; severity on a fixed size and weight ramp; an 8pt cell grid.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
