# Healthcare Cost App

A participant app for a clinical study. Participants record healthcare visits, medications,
related expenses and assistance received, plus an initial questionnaire and a three-month
check-in. Built with [Expo](https://expo.dev) (React Native + TypeScript) for iOS, Android and a
browser build for reviewers.

> **Use fictional information only.** The app currently runs on an in-memory mock of the
> EmPOWER backend. Nothing is saved or sent anywhere, and refreshing clears entries.

The app's code is in `src/`. The `prototype/` folder is **reference material only**: the original
design mockup the app was built from. It isn't part of the app, so don't run, edit or build on it
(see [The design prototype](#the-design-prototype-reference-only)).

## Getting started

Requires Node.js 22.13 or later.

```bash
npm install
npm run web       # open in a browser
npm start         # Expo dev server; scan the QR code with Expo Go, or press i / a for simulators
```

| Command             | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `npm run lint`      | ESLint (`eslint-config-expo` + Prettier compat) |
| `npm run format`    | Format with Prettier (`format:check` in CI)     |
| `npm run typecheck` | TypeScript, strict mode                         |
| `npm test`          | Jest + React Native Testing Library             |
| `npm run build:web` | Static web build in `dist/`                     |
| `npm run e2e`       | End-to-end tests on the web build (see below)   |

CI (`.github/workflows/ci.yml`) runs lint, format check, type check, tests, the web build and
the end-to-end tests on every pull request, and uploads the web build as an artifact for review.

**End-to-end tests** (`e2e/`, with [Playwright](https://playwright.dev)) open the web build in a
phone-sized browser and use it as a participant would: recording a visit, adding a medication,
finishing the intake and the location check's suggestion. They catch what the unit tests can't,
such as screens not connecting. They test the build, so build first:

```bash
npm run build:web
npx playwright install chromium   # once, to download the browser
npm run e2e
```

Add `--trace on` after `npm run e2e --` to record what happened in a failing test.

To add a package, use `npx expo install <package>` so its version matches the Expo SDK.

## Project layout

```
src/
  app/            Screens (Expo Router: every file is a route)
    (tabs)/       Home, Costs, Appointments and Account, with the bottom tab bar
    visit/        Recording a healthcare visit
    medications/  Adding medications, refills and label photos
    intake/       The intake questionnaire (2 steps)
    checkin/      The 3-month check-in questionnaire (5 steps)
    entry/        The details of one saved visit or medication (read only)
    appointment/  Adding an appointment, and one appointment's details
  components/     Shared UI: icons, buttons, cards, tab bar, fields, screen layout, forms
  api/
    empower/      EmPOWER client interface, in-memory mock, HTTP skeleton
    visits.tsx    Loads and saves the participant's visits
    medications.tsx  Loads and saves the participant's medications
    questionnaires.tsx  Finished questionnaires, and answers so far on unfinished ones
    appointments.tsx  Loads and saves appointments and what happened to each
    places/       Places client (nearby health places), mock and HTTP skeleton
    location.tsx  The location check and its on/off setting, shared by Home and Account
  domain/         Records, validation rules (Zod) and cost summary
  data/           Visit types, Ontario hospitals, medications, questionnaire options
  config/         Study settings, such as the event of interest (knee replacement)
  theme/          Design tokens from the prototype
e2e/              End-to-end tests (Playwright) on the web build
public/           Web only: the page template, web app manifest and home-screen icons
prototype/        Reference only: the original design mockup, not part of the app (see below)
```

## The design prototype (reference only)

`prototype/` is the design hand-off the app was built from: a browser-only mockup made from
Figma exports (Figma is the tool the screens were designed in), with HTML controls on top. It is
**reference material, not the app**.

- Nothing in `src/` uses it. It isn't built, shipped, linted, formatted or tested: ESLint,
  Prettier and Jest all skip the folder.
- Keep it as received (minus a hosting config file for another tool). Don't fix or update it;
  make changes in `src/`. The only addition is a note at the top of its `README.md`.
- Its `README.md` describes the mockup, not this app. Where the app deliberately differs,
  [What the app does](#what-the-app-does) says how and why.
- "As in the prototype", in code comments and below, means this folder.

Use it to:

- Compare a screen with the original design: open `prototype/index.html` in a browser.
  `prototype/README.md` records each design decision and feedback round.
- Design the parts not built yet: detected visits (`detected-visits.js`, and their flow in
  `app.js`) and the "appointment today" reminder (`questionnaires.js`).
- Check where data came from: `hospital-sources.md` and `hospital-maps-verification.md`
  document the hospital list.
- See the four design options for the "required answer" message (`message-variants.html`).

## Installing the web app

Participants can add the web app to their phone's home screen, so it opens like an app, full
screen with its own icon. iPhone web push reminders, planned for later, only work for web apps
added this way.

- `public/manifest.webmanifest` is the **web app manifest**: a small file that tells the browser
  the app's name, icon, colours and that it opens full screen (`"display": "standalone"`).
- `public/index.html` is Expo's page template with the manifest linked, plus an icon and title
  for iPhone (Safari reads its own tags rather than the manifest). Expo uses this file instead of
  its built-in template when building; keep it in step with Expo's when upgrading the SDK.
- `public/icons/` holds the icons, made from `assets/images/icon.png`. That icon is **still
  Expo's placeholder**; when the study has its own, make the icons again at the sizes in the
  manifest (192 and 512 pixels, and 180 for `apple-touch-icon.png`).

How participants add it: on iPhone, Safari's Share button, then **Add to Home Screen**; on
Android, Chrome's menu, then **Add to Home screen** or **Install app**. The end-to-end tests
check that the manifest is linked and valid and that its icons load. Adding it on a real phone
hasn't been tested yet.

## Backend: EmPOWER

Participant sign-in and storage will be provided by **EmPOWER**. Screens never call it directly:
they use the `EmpowerClient` interface in `src/api/empower/types.ts`.

- With no configuration the app uses `createMockEmpowerClient()`, an in-memory stand-in that starts
  signed in as a demo participant. The mock also has demo controls for reviewers
  (`demoControls()`), which the real client doesn't, so the Account tab shows them only on the
  mock.
- Setting `EXPO_PUBLIC_EMPOWER_API_URL` switches to `createHttpEmpowerClient()`. Its endpoint paths
  are **placeholders** until EmPOWER's API documentation is available. The URL may include a
  path, such as `https://example.org/api/v1`; endpoint paths are added after it.
- Money is saved as a whole number of cents (`amountCents: 1250` is $12.50), so totals are
  exact. If EmPOWER expects dollars, convert in the HTTP client, not in screens. An amount the
  participant answered "I don't know" is saved as `null`, never 0.
- Every reply from EmPOWER is checked against the schemas in `src/domain/visit.ts` before the
  app uses it. A saved visit the app can't read is left out, and Home says how many couldn't
  be shown; the record stays on the server. If EmPOWER's format differs from ours, convert it
  in the HTTP client before checking.
- The time EmPOWER gives each record (`createdAt` on visits and medications, `submittedAt` on
  questionnaires) must read as a date, such as `2026-12-01T12:00:00Z` or `2026-12-01`. The app
  calculates with these times, for example to decide when the next check-in is due, so a record
  with an unreadable time is left out like any other unreadable record. For a questionnaire, this
  means Home may ask for it again, rather than never asking for the next check-in.

Open questions for EmPOWER: whether it can store appointments and their outcomes (the app's
placeholder paths are `/appointments` and `/appointments/outcomes`), whether it can host the
places lookup for the location check (see
[Location check: the places server](#location-check-the-places-server)), how sign-in works
(OAuth/OpenID Connect redirect or credentials),
whether it can send reminders or push notifications, whether it accepts photo uploads and
location-derived visit data, and whether the app must work offline and sync later.

## Noticing visits without geofencing

The handoff asked for visits to be detected by **geofencing**: the phone noticing when the
participant arrives at a hospital or clinic. The app will be used as a **web app**, and a
browser only knows where the phone is while the app is open on screen. It can't watch for
places in the background, so geofencing isn't possible. Web push notifications are the most a
web app can do, and each one has to be sent by a server at the right moment.

So the app asks at the right moments instead:

- **Appointments.** Participants add upcoming appointments, and Home reminds them on the day
  and afterwards (see [What the app does](#what-the-app-does)).
- **Location check when the app opens.** With the participant's permission, the app reads
  the phone's position once each time it opens, and asks the study's server which health
  places are nearby. If the participant seems to be at one, Home asks about a visit there. It
  only works while the app is open, so it catches some visits, not all: it is a bonus, not a
  detector.
- **Web push** reminders are planned for later, once it is known who sends them (EmPOWER or a
  server of the study's own).

### Location check

How it works:

1. The first time, Home asks "Notice when you're at a health place?", briefly: the location is
   only used to find the place and isn't saved, and the answer can be changed in Account. It
   comes after the other to-dos, since it's an offer rather than a task. The browser's own permission prompt
   appears only after **Turn on**. **Not now** turns the check off. Either answer is remembered
   in the browser.

   The participant can change their answer any time on the Account tab, under **Location
   check**, which explains in full what happens and has a "Check where I am when I open the
   app" box. Unticking it stops the app reading the position. A web page can't take back the
   browser's permission itself, so if the browser blocks location, Account says to allow it
   in the browser's settings.

2. Each time the app opens (and when the participant comes back to it after 15 minutes or
   more), the app reads the position once with the browser's location feature
   (`src/api/location.tsx`) and sends it to the places server (`src/api/places/`).
3. The server looks up health places nearby in **OpenStreetMap**, the free, community-made world
   map, and returns them with OpenStreetMap's labels (`amenity=pharmacy`,
   `healthcare=physiotherapist` and so on).
4. The app picks the closest health place within 100 m (`NEARBY_RADIUS_METRES` in
   `src/config/study.ts`, a **placeholder**). Pharmacies and clinics often sit side by side, so
   the radius is small, and a position less accurate than the radius matches nothing.
5. Home shows "Possible healthcare visit: You seem to be at …", with the place's address when
   OpenStreetMap has one ("Maple Street Pharmacy, 120 Maple Street, Northgate"; `placeAddress`
   in `src/domain/places.ts`), then **Log visit** and **Not a visit** (hidden for that place
   until the app is closed). If today's appointment is at the same place, only the
   appointment's card shows. The address and the two buttons side by side follow the
   prototype's "Detected visits" card; its map isn't shown yet (see
   [Still to build](#still-to-build)).

Log visit opens the visit form for the place's type, dated today, with the place filled in as
the hospital's name on hospital visits. When OpenStreetMap's name is clearly one of the 51
listed hospitals, the list's spelling is used instead (`matchHospital` in `src/data/search.ts`),
so the same hospital isn't saved under two names. It matches only the same name (ignoring case,
accents, punctuation and a leading "the"), or two or more words found in exactly one listed
name. Anything less certain keeps OpenStreetMap's name, since a wrong hospital is worse than a
second spelling. The labels map to visit types as follows (`placeVisit`
in `src/domain/places.ts`, a **draft** for the study team):

| OpenStreetMap label                                                    | Visit                                                |
| ---------------------------------------------------------------------- | ---------------------------------------------------- |
| hospital                                                               | Hospital or emergency care (participant picks which) |
| pharmacy                                                               | Pharmacy                                             |
| doctors, clinic                                                        | Family doctor or walk-in clinic                      |
| doctors with a listed speciality (e.g. cardiology)                     | That medical specialist                              |
| physiotherapist, chiropractor, occupational therapist, massage therapy | Rehabilitation, that type                            |
| psychotherapist, naturopathy, herbalism                                | Other, that type                                     |
| any other health place (a lab, a dentist)                              | The participant picks the type from the full list    |

Place names come from OpenStreetMap, whose licence (the Open Database License, ODbL) asks for
a visible credit wherever its data is shown. The "Possible healthcare visit" card and the
Account tab's Location check both show "© OpenStreetMap", linked to OpenStreetMap's copyright
page as its attribution guidelines ask (`OsmCredit` in `src/components/osm-credit.tsx`). On the
web the link opens in a new tab, so the app stays open.

The position is never saved by the app: it is sent once to look up places, then forgotten. Only
the place's name reaches the visit form, and only if the participant logs a visit. The iOS and
Android apps don't have the browser's location feature, so they don't offer the check.

**Reviewing it:** a computer's browser usually guesses its position from the internet
connection, often a kilometre or more out, so the check would find nothing. On the mock, the
Account tab's **Pretend I'm at a health place** (under "Demo for reviewers") picks a made-up
place (a pharmacy, a physiotherapist, a walk-in clinic or a hospital). Home then asks about a
visit there, without using the real location or asking for permission. The mock places client
finds nothing while this is off, and never contacts OpenStreetMap.

### Location check: the places server

The server isn't built yet. It may be part of EmPOWER or a small server of the study's own.
Until `EXPO_PUBLIC_PLACES_URL` is set, the app uses the mock. Going through a server, rather than
asking OpenStreetMap from the phone, means OpenStreetMap never sees the participant's phone or
internet address, and the study can respect the public servers' usage limits (or run its own).

What the server must do:

- Accept `POST {EXPO_PUBLIC_PLACES_URL}/nearby` with `{ "lat": 45.0, "lng": -80.0,
"accuracyMetres": 12 }`. The path is a **placeholder**.
- **Never store or log the position**, nor anything that links it to a participant.
- Ask OpenStreetMap's query service (**Overpass**) for health places within about 150 m: nodes
  and buildings with `amenity` = hospital, clinic, doctors, pharmacy or dentist, or with any
  `healthcare` label.
- Reply with a list of `{ "name": "…", "lat": 45.0, "lng": -80.0, "tags": { "amenity":
"pharmacy" } }`, passing OpenStreetMap's labels on unchanged. Leave out places with no name.
  For a building, use its centre.

The app checks each place it receives, and leaves out any it can't read.

## What the app does

Carried over from the prototype so far:

- Visit categories and types, types of cost, tests/procedures and expense types
- 51 Ontario hospitals with name/city/alias search, and the 25 medication suggestions
- Questionnaire option lists (employment, income, caregiving, assistance, living status)
- Colour, spacing and radius tokens, the Inter font, and the icons (copied from the artwork)
- Text is **larger than the prototype's**: body text and text boxes are 16 points (the prototype
  used 14), supporting text 14 (was 12), and section headings 18. Why: 16 is the usual minimum
  for reading on a phone, many participants are older adults, and on iPhone browsers a text box
  under 16 makes the page zoom in when tapped and stay zoomed, cutting off the screen's edges.
  Sizes live in `src/theme/tokens.ts`.
- Home is a **dashboard**, which differs from the prototype's Home. From the top:
  - the greeting
  - **Add a cost**, a full-width button
  - **To do**: the reminder cards (appointments, a possible visit, questionnaires)
  - **At a glance**: "Out-of-pocket costs this month" (on two lines) linking to the Costs tab, and the next
    appointment (drawn plainly inside its card, not as a box within a box) linking to the
    Appointments tab

  The prototype's Recent Costs list moved to the Costs tab, which lists every entry. Why: each
  tab is a complete section (its list, and a way to add to it), and Home had become crowded
  once appointments were added. Home keeps "Add a cost" as a shortcut, because recording a cost
  is the app's main job. It sits straight under the greeting, full width and labelled, so it's
  always visible without scrolling and easy to tap. A "+" icon in the top corner was considered
  and turned down: an icon without words is harder for older adults to recognise, and the top
  corner is the hardest place to reach with a thumb. The month's total adds up only entries dated this month; the prototype
  added up every entry.

- The **Costs tab** has "Add a cost", then a card with this month's and all recorded
  out-of-pocket costs (with the counts of visits and medications, and the note that OHIP and
  insurance aren't included), then every entry under a heading for its month with that month's
  total ("December 2026 · $45.20"). With no costs yet it shows only a short message, not a
  $0.00 card.
- When a list can't be loaded (for example on a weak connection), the screen says so and offers
  **Try again**, which downloads only the lists that failed. This is on Home (costs, the next
  appointment and questionnaires), the Costs tab and the Appointments tab. If appointments
  didn't load, Home says so rather than "No upcoming appointments"; if questionnaires didn't
  load, To do says it couldn't check which are due, rather than showing nothing.
- Each entry on the Costs tab opens its details when pressed. This is an
  addition: the prototype only listed entries. The screen's title is the entry's name (the
  hospital, the type of visit, or the medication and its dose), and the first line under it
  says what and when ("Emergency Care · December 1, 2026"; just the date when the type is
  already the title; for a medication with no start date, the day it was entered). Then comes
  what the participant paid themselves (the same out-of-pocket rule as the totals), then every
  other answer they gave, worded as the form asked it. Answers the title and first line already
  give (type, date, hospital name, medication name and dose) aren't repeated. A visit shows only the questions its type asks; a question
  answered No reads "No", an amount answered "I don't know" reads "Not known", and a blank
  optional answer reads "Not given". Amounts answered "I don't know" are named under the total
  ("$12.50", then "plus 1 cost not known: Meal") rather than joined to it, so it doesn't read
  as part of the sum. It is **read only**: EmPOWER doesn't allow participants to edit or
  delete a saved entry, so the app offers neither.
- The saved screens ("Visit saved", "Medication saved", the questionnaires' "completed"
  screens) say **Done** instead of the prototype's "Back to Home", and a form's ✕ works the
  same way: both return to the tab the participant started from (Home, Costs, Appointments or
  Account), since costs can now be added from more than one tab.
- "Add a cost" (Healthcare visit or Medication) and "Add medication" (New medication or
  Refill) ask in a sheet that slides up from the bottom of the screen, the usual pattern on
  phones. The prototype opens a list under the button, as websites on a computer do.
  "Add a cost" is on the Costs tab as well as Home, so the tab where costs are listed can also
  add one; the prototype's Costs screen only listed them.
- The list of visit types has its search box at the top, and the list narrows as the
  participant types (by type, by group such as "hospital", or by everyday words such as "GP"
  or "ER"). The prototype put the box at the bottom of the screen, where a phone's keyboard
  covers it and its results. The everyday words (`VISIT_TYPE_ALIASES` in
  `src/data/visit-types.ts`) are a **draft** for the study team to review.
- The healthcare-visit flow as in the prototype: "Add a cost", visit types grouped with
  search, then two pages (visit details, then expenses and assistance) and a "Visit saved"
  screen. Questions are numbered, follow-ups as 3a, 3b under a blue line. The prototype's rules
  hold: questions start unanswered, follow-ups appear only after Yes, all visible questions are
  required unless marked "(optional)", and an empty cost is "not answered", never zero.
  Every amount the participant is asked for (each expense, the cost of a visit, a medication's
  out-of-pocket cost) has an "I don't know" box, added after the study team asked for it.
  Ticking it answers the question without an amount: the cost box shows "Not known", the
  amount is saved as `null`, and totals leave it out. How each place says so:

  - **Totals** (Home's month, and the Costs tab's totals and month headings): the amount gets an asterisk ("$12.50\*") and a
    note underneath: "\* Costs you didn't know aren't included in this total." The
    wording is a **draft** (`UNKNOWN_COSTS_FOOTNOTE` in `src/domain/costs.ts`).
  - **Lists of costs:** "+1 not known" on its own line under the entry's amount.
  - **An entry's details:** "plus 1 cost not known: Meal", naming each cost.

- Each visit type asks the prototype's questions, in its order (`VISIT_QUESTIONS` in
  `src/data/visit-types.ts`). Every visit asks the date first; the second page asks about other
  expenses and help from a relative or friend.

  | Visit type                      | First-page questions after the date                                                                               |
  | ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
  | Hospital or emergency care      | Name of hospital, reason, admitted overnight (dates, major procedure, discharge to), tests/imaging, time off work |
  | Pharmacy                        | Tests/imaging                                                                                                     |
  | Family doctor or walk-in clinic | Reason, referral for a test (which test, appointment date), time off work                                         |
  | Medical specialist              | Reason, location (private office or hospital clinic), referral, time off work                                     |
  | Rehabilitation                  | Reason, tests/imaging, time off work                                                                              |
  | Specialty clinic, other         | Type of cost (OHIP, private insurance, out of pocket; after out of pocket, how much was paid), time off work      |

  Dates are typed as MM/DD/YYYY, as in the prototype (the slashes are added while typing), or
  picked from a calendar with the button at the end of the box. Records still store dates as
  YYYY-MM-DD. Date rules:

  - No date anywhere in the app can be before 1 January 2000 (`EARLIEST_DATE` in
    `src/domain/visit.ts`). This catches a slip in the year, such as 1026 for 2026. The year
    2000 is a **placeholder** until the study team sets it; once EmPOWER can tell us each
    participant's study start date, that would be a tighter limit for visits.
  - Dates of things that have already happened can't be in the future: the visit date, the
    hospital admission and discharge dates, and the check-in's "Date of change". The calendar
    doesn't offer days after today for these.
  - A referral appointment may be in the future, but not before the visit. Medication start
    and end dates may be in the future, since a course can be planned or still running.

  Longer option lists (tests and procedures, type of cost, expense type) are dropdowns that open
  a list from the bottom of the screen; each expense's type and cost sit on one line.

  "Name of hospital" and "Discharge to" suggest the 51 Ontario hospitals, with hospitals from
  the participant's earlier visits first; any other place can be typed in.

  Specialty clinic and other visits ask the type of cost first, and "How much did you pay for
  this visit?" only after "Out of pocket", as medications do. The prototype asked the cost of
  the visit first, whoever paid; participants rarely know what OHIP or an insurer paid.

  The knee-replacement questions let the study tell spending related to its event of interest
  from other healthcare spending. Their wording comes from `src/config/study.ts`
  (`eventOfInterest`, `eventShort`), so a study about another event changes only that file;
  the saved answers keep the name `kneeRelated`.

  The knee-replacement checkboxes sit under the reason or the type of cost (and under the test
  for hospital visits), and the study team has confirmed they stay. Unticked is saved as "no".
  Participants see only what they paid themselves (out-of-pocket): Home's "Out-of-pocket costs
  this month" and the Costs tab leave out anything paid by OHIP or insurance. The cost of a
  specialty clinic or other visit counts only when its type of cost is "Out of pocket" (the
  prototype counted it whoever paid). The cost to the health system is estimated separately
  for the study, not shown in the app.

- Medications as in the prototype: "Add a cost" → Medication opens "Add medications", with
  "Upload medication label" and "Add medication" (New medication or Refill), and the list of
  medications already logged. The form asks the name (with the 25 suggestions, and medications
  already logged first), dose and unit, pills per dose, doses per day, how many days (not asked
  when "Taken daily" is ticked), start and end dates (optional), and the type of cost (select
  all that apply). The out-of-pocket cost is asked only after "Out of pocket"; it is what
  counts in the totals, and is counted on the start date, or the day it was entered when there
  is none. A refill starts from an earlier entry's details. "Visit saved" suggests logging
  medications.
- Label photos: the participant takes or chooses a photo of the label, then types its details
  with the photo shown above the form; its "Medication Name" has the same suggestions. The app
  doesn't read the label by itself. The photo stays on the phone and is forgotten when the
  medication screens close; nothing is uploaded.

  Where the app differs from the prototype, and why:

  - No "Save & Continue" on "Add medications": each medication is saved as soon as its form is
    done, so there is nothing left to save.
  - "Review information" asks the same questions as "Add a new medication" (the prototype's
    review screen had an older, single-choice type of cost).
  - Doses take up to two decimals (0.25 mg); a smaller dose can use a smaller unit (125 mcg).
  - Refill is greyed out until a medication has been logged, with a line saying to add a new
    medication first. The prototype offered it anyway, and it opened an empty list.

- Questionnaires as in the prototype. Home shows a reminder for each one that is due; its
  button reads "Continue questionnaire" once it has been started. Each step shows "Step 1 out
  of 5" with a progress bar, Next (Finish on the last step) and Go back, which always goes to
  the step before, even after continuing from Home. On the first step it reads "Return Home".
  The ✕ asks "Exit questionnaire?" first. Leaving by any of these keeps what was typed. The same rules as visits hold: nothing is answered at first,
  follow-ups appear only after the answer that opens them, every visible question is required,
  and answers to questions that were hidden again are not saved.

  - **Intake** (`src/app/intake/`): employment status and household income, then "What
    medications are you currently taking?". Medications added there are ordinary medications,
    saved through the same forms as "Add a cost"; the form's button reads "Save medication" and
    goes back to the list. Finish sends the answers and shows "Intake questions completed".
  - **3-month check-in** (`src/app/checkin/`): (1) employment changes, time off paid work and
    household income; (2) time off homemaking and volunteering; (3) caregiving; (4) help from a
    relative or friend, with the hours for each activity ticked; (5) changes in living status,
    with funding and monthly charge for hired assistance. "Time off" questions take whole days
    and hours (up to two decimals), or "None".

  Where the app differs from the prototype, and why:

  - The check-in's first step has "Return Home", like the intake's; the prototype had no
    second button there.
  - In the intake, "Add medication" opens "Add a new medication" directly. The prototype
    offered New medication or Refill, as "Add a cost" does, but the intake asks what the
    participant takes now, and a new participant has nothing logged to refill, so Refill only
    led to an empty list.
  - Home asks for one questionnaire at a time. The intake comes first and is asked once. The
    check-in waits for it, because it asks about changes since then: Home asks for the first
    check-in `CHECKIN_INTERVAL_DAYS` (90) days after the intake, then again 90 days after each
    check-in. The prototype showed these as separate Home screens and only hid a reminder once
    done.
  - The 90 days is a **placeholder** until the study team sets the schedule. Also still to
    decide: whether the first check-in counts from the intake, as now, or from enrolment.
  - **Reviewing the check-in:** a fresh demo participant sees only the intake, and the check-in
    reminder won't appear until 90 days after it. To see it now, finish the intake, then on the
    Account tab press **Skip ahead 90 days** (under "Demo for reviewers"). Home then shows the
    3-Month Check-in. Press it again after a check-in to see the next one. This moves the saved
    questionnaire dates back in the in-memory mock; it doesn't change the phone's clock. The
    button appears only when the app runs on the mock, never with the real EmPOWER. You can
    also open the check-in directly at `/checkin`.
  - Answers on an unfinished questionnaire are kept in the app's memory only, as in the
    prototype: closing the app loses them. Whether to keep them on the phone or in EmPOWER is
    still to decide.
  - Until EmPOWER says which questionnaires are done, Home shows no reminders, so nobody is
    asked to answer one twice. A saved questionnaire the app can't read is left out, so Home
    may then ask for it again.

- **Appointments** (`src/app/(tabs)/appointments.tsx` and `src/app/appointment/`), added because a web app can't notice visits by
  itself (see [Noticing visits without geofencing](#noticing-visits-without-geofencing)). The
  participant adds an upcoming appointment: the type of visit (only types arranged ahead:
  Emergency Care and Walk-In Clinic aren't offered, while Pharmacy and home care stay because
  vaccines, medication reviews and nurse visits are booked; `BY_APPOINTMENT` in
  `src/data/visit-types.ts`), where (the hospital list is
  suggested, but any place can be typed), the date (today or later, up to a year ahead) and the
  time if they know it. The **Appointments** tab, a fourth tab the prototype doesn't have, lists
  the upcoming ones and has "Add appointment" (a full-width button, like "Add a cost"; the
  explanation of reminders shows only while the list is empty). Referral appointments from earlier visits ("Date
  of appointment" after a referral) are included automatically. Appointments have their own tab
  because each tab is a complete section (its list, and a way to add to it), and Home was
  crowded.

  An appointment's screen offers **Record visit costs**, which opens the visit form with the
  date (and, for hospital visits, the hospital) filled in, as well as **It moved to another
  date** and **It didn't happen**. A referral doesn't know its type of visit, so Record visit
  costs opens the list of visit types first, as the prototype's "Log visit" did. Appointment
  buttons say "Record visit costs" rather than "Log visit": the participant already added the
  appointment, so "Log visit" read as adding it a second time. Visits not tied to an
  appointment, such as the location check's, keep "Log visit".

  EmPOWER doesn't let participants change or delete what they saved, so an appointment is never
  changed. Each answer is saved as a separate **outcome** record next to it: "logged" (with the
  visit), "didn't happen" or "moved". Moving one saves a new appointment that points to the old
  one. The latest outcome is the appointment's status. After "It didn't happen", the visit can
  still be recorded ("I went: record visit costs"), in case it was pressed by mistake.

  Home reminds the participant above the questionnaire reminders:

  - **On the day:** "Appointment today", or for a referral the prototype's "Test/procedure
    appointment today", with **Record visit costs** and **It didn't happen**.
  - **Afterwards:** "Did you go to your appointment?", for up to 14 days
    (`APPOINTMENT_FOLLOW_UP_DAYS`, a **placeholder**), with **Yes, record costs** and **No, it
    didn't happen**, until the participant answers.
  - Under **At a glance**, Home shows the next appointment and links to the Appointments tab.

  Every Home card that asks for one of two answers (these, the possible visit, and the location
  offer) shows them as two buttons of the same size side by side, the main answer filled, as
  on the prototype's "Detected visits" card. Earlier the second answer was an underlined link;
  a full button is easier to see and to tap. A label too long for its half wraps onto two
  lines inside its button.

  In the browser, an appointment's screen also offers **Add to calendar**. It saves a calendar
  file (`.ics`, the standard format phone calendars open), so the phone's own calendar reminds
  the participant: an hour before, or at 9 AM for an appointment with no time. No server is
  needed. The event links back to the appointment in the app. Its title is only "Healthcare
  appointment" and the place, not the type of visit, because calendars often sync to Google or
  iCloud; the wording (`CALENDAR_TITLE` in `src/domain/calendar.ts`) is a **draft** for the
  study team. A calendar event isn't updated when an appointment moves, so the participant adds
  the new one. The iOS and Android apps don't offer the button yet: they would need a sharing
  library.

## Still to build

Designed in the prototype (see [The design prototype](#the-design-prototype-reference-only) for
where):

- The Costs and Account tabs beyond a simple list
- The prototype's list of detected visits, with times and maps. The app instead asks about one
  place at a time, when it is open (see [Location check](#location-check)); the "appointment
  today" reminder is built (see Appointments above).

Planned next steps (from the code review of December 2026, not started yet):

- **Waiting on EmPOWER**
  - A sign-in screen, and sending signed-out participants to it. It can be built now against
    the mock (with an option for the mock to start signed out), keeping the sign-in screen
    small, because it changes completely if EmPOWER signs people in on its own page (OAuth or
    OpenID Connect) rather than with a username and password. Keeping the participant signed in
    after a refresh waits until the sign-in method is known.
- **Needs a study-team decision**
  - **How the location check finds places.** Either the live places server described above, or
    (recommended) a list of Ontario's health places downloaded from OpenStreetMap about once a
    month and matched on the phone, so the position never leaves it. A list on the phone means
    no server to run and simpler consent wording, but the list can be up to a month out of date
    and only covers the area downloaded. The choice changes the consent wording and the
    [Location check](#location-check) sections.
  - **A map on the possible-visit card**, as on the prototype's "Detected visits" card. Map
    pictures are made of tiles downloaded for the area shown, so fetching them from a map
    provider would tell it roughly where the participant is, and their internet address. That
    would undo the privacy design, so the map must come from the study: either a small map
    picture sent by the places server with each place, or map tiles for Ontario hosted by the
    study. Which one depends on how the location check finds places (above).
  - **Large hospitals.** The app matches a place within 100 m of its centre point, but a hospital
    campus can be several hundred metres across, and indoors a phone's position is often less
    accurate than 100 m. So hospitals, the most expensive visits, are the places least likely
    to be noticed. The fix is to use each building's outline (is the phone inside it, or near
    its edge?), which comes from whichever source is chosen above.
  - If the live server is chosen: it should only answer signed-in participants (the app sends
    the participant's EmPOWER token), so it can't be used by anyone as a free way to query
    OpenStreetMap.
  - Keeping unfinished questionnaire answers on the phone until they're sent, so a refresh
    doesn't lose them. This is a privacy choice, because the answers would sit on the device.
  - The app's icon (for the home screen and the stores) is still Expo's placeholder.
  - New medications show the heading "Costs for this refill", as in the prototype; it may be
    meant to read "Costs for this medication".
- **Before study use**
  - Check how well OpenStreetMap covers the study's area: how many of the hospitals,
    pharmacies, physiotherapy and walk-in clinics near the study sites are on the map, named and
    labelled as health places. Hospitals and pharmacies are usually well mapped; smaller clinics
    often aren't.
  - Gather the open study decisions (below, and the **placeholder** and **draft** values marked
    throughout this README, such as the 90-day check-in schedule, the 100 m radius and the
    earliest date) into one list for the study team.
  - Try "Add to Home Screen" on a real iPhone and Android phone (see
    [Installing the web app](#installing-the-web-app)).

Ruled out:

- Editing and deleting a saved entry. EmPOWER doesn't allow participants to change or remove
  what they have saved, so the details screen stays read only, and the EmPOWER client has no
  update or delete methods.

Before study use (from the handoff document):

- Participant accounts and sign-in, and secure persistent storage (EmPOWER)
- Reminders on the study schedule and for appointments, by web push, which needs a server to
  send them (see [Noticing visits without geofencing](#noticing-visits-without-geofencing))
- Location-based visit detection: geofencing isn't possible in a web app (same section)
- Medication label photo upload
- Cost history over time, once categories and periods are agreed

Study decisions still open: what counts as a reportable cost, whose expenses and time are
included, amounts before or after reimbursement, avoiding double counting, how to tell zero from
not applicable (unknown amounts are now answered "I don't know"), the scope of pharmacy visit questions, and the earliest date a
participant can enter (now 1 January 2000).

For appointments and the location check: the consent wording (the location is sent to the
study's server to find nearby health places), the place-to-visit mapping, the 100 m radius,
asking "Did you go?" for 14 days, appointments up to a year ahead, and the calendar event's
wording.
