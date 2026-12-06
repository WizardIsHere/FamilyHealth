# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

Phone first, iOS and Android from one Expo (React Native) codebase. One shared brand language on both OSes, with each platform's native affordances respected (safe areas, back gesture, native date/time pickers, haptics, system font scaling). Web (react-native-web) is a secondary preview surface, not a design target.

## Users

Two audiences, weighted equally:

- **Caregivers**: adults (typically 30 to 45) in India managing the health of several family members at once, most often elderly parents and young children, frequently remotely and in short bursts between work and home duties. Their job: know at a glance who needs attention today (a missed dose, a low refill, an abnormal lab value, a vaccine coming due) and act on it in a few taps.
- **Members in Member Mode**: elderly parents (60+) who take medication daily and may have reduced vision, dexterity, and familiarity with apps. Their job: see what to take now and mark it taken, with nothing else in the way.

## Product Purpose

FamilyHealth is remote health monitoring for families. Caregivers track medications and dose adherence, lab reports, and childhood vaccinations for each family member; elderly members get a simplified daily view. Success: a caregiver can tell within seconds whether everyone is okay today, and a parent never misses a dose because the app was confusing.

## Positioning

One family, many people, one glance: it is built around the caregiver's view across several members (parents and kids together), not a single patient's self-tracking. Lab reports are read by AI into plain language with server-computed flags, and the elderly member gets their own deliberately simple mode rather than a cut-down copy of the caregiver app.

## Operating Context

- Caregivers check in on a phone, often outdoors or on the move, sometimes at night; notifications (missed dose, refill low, vaccine due) bring them in.
- Members use a phone at home at fixed times of day (morning and evening doses), sometimes with a caregiver beside them.
- Real-world artifacts: printed lab reports (PDF or photo), medicine strips with pill counts, the IAP/NIS childhood vaccination card.
- India-first: dates, family relations (Mother, Father, Son, Daughter, Grandparent), Indian time zone by default.

## Capabilities and Constraints

- Families with roles: ADMIN, CAREGIVER, MEMBER. Admins add members (with an explicit consent step) and can invite a person to log in to their own profile only.
- Medications: name, strength, form, instructions, times of day, days of week, quantity per dose, pills remaining, refill-by date. Daily doses are generated per member time zone; doses can be marked taken or skipped; missed after 60 minutes.
- Lab reports: upload a PDF or photo; AI extracts results and writes a plain-language summary; each value carries a flag (NORMAL, LOW, HIGH, CRITICAL, or UNKNOWN when not rated); trends per test over time.
- Vaccinations: auto-generated IAP/NIS timeline for members under 18, with due, overdue and given states; mark as given.
- Account: email and password, password reset, data export, delete account.
- Each member has a procedurally generated 3D avatar (three.js via react-three-fiber), with a flat initials fallback.
- Push notifications carry no names or drug names; the app shows details after login.

## Brand Commitments

- Product name: **FamilyHealth**. Nothing else about the previous look is binding.

## Evidence on Hand

- No real users, testimonials, photography, or illustrations exist. Do not fabricate testimonials, user counts, clinical claims, or partnerships.
- Vaccine schedule content is real (seeded IAP/NIS rows in `apps/api/prisma/seed.ts`).

## Product Principles

1. **Status first.** Every screen answers "is everyone okay?" before it offers anything else to do.
2. **Explain, never diagnose.** AI text always reads as an explanation with a doctor-consultation framing; no treatment advice anywhere in the UI.
3. **Pick, don't type.** Dates, times, days and quantities are chosen with buttons, chips and pickers, never typed in a fixed format.
4. **The elderly member is a first-class user.** Member Mode is designed for them, not derived from the caregiver UI.
5. **Calm under worry.** Health news can be alarming; the interface stays steady, precise and kind, and never uses color alone to carry meaning.

## Accessibility & Inclusion

- Member Mode: large type (about 1.4x), WCAG AAA body contrast, minimum 64pt primary touch targets, no nested navigation.
- Everywhere: honor OS font scaling and reduce-motion; status always pairs color with an icon and a text label; 44pt minimum touch targets.
