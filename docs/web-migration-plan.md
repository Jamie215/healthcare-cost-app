# Plan: moving the app from Expo to a mobile web page inside EmPOWER

This is a handoff brief. It explains a change of direction decided in December 2026 and lists
the work that can start now, before EmPOWER (the study's data platform) answers our open
questions. It is written so a new person, or a new Claude session, can pick it up cold.

## What changed and why

At the project meeting on 2026-12-07 the app changed from a phone app to a **mobile-optimized
web page that lives inside EmPOWER**. EmPOWER is a web application for research studies,
similar to REDCap. It handles sign-in and stores the data.

- The app will be delivered the same way as the earlier 3D body map project
  ([Jamie215/3d_bodymap](https://github.com/Jamie215/3d_bodymap)): our code becomes part of
  EmPOWER's application, as a page within it.
- Data flows **both ways**. When the page opens, EmPOWER gives it the participant's earlier
  entries. When the participant saves, the app hands the new or changed entries back.
- **There are no style rules to match.** In the body map project, EmPOWER did not ask the page
  to look like the rest of their app.
- Participants see only their own out-of-pocket costs. The system-level cost (what the health
  system paid, estimated from Ontario price lists such as the OHIP Schedule of Benefits) is
  worked out later from the stored data, **not in the app**. That way participants never see
  those numbers.
- EmPOWER can send reminders. We would like **web push notifications** first, with email or SMS
  as the fallback (see [Reminders](#reminders-and-web-push)).

Expo and React Native were chosen mainly for location-based visit detection (geofencing, which
means noticing when a phone enters an area around a hospital). A web page can't do that, so
that reason no longer applies.

## The decision: Vite + React, delivered as a drop-in bundle

- Keep **React, TypeScript, React Hook Form and Zod**. Swap Expo / React Native for
  **Vite**, a build tool that turns the source into plain JavaScript and CSS files.
- Build in Vite's **library mode**. The output is one JS file and one CSS file that expose a
  single function, for example:

  ```js
  mountCostDiary(element, {
    participant,       // who is signed in, given by EmPOWER
    client,            // how to load and save entries (see below)
  });
  ```

  For EmPOWER this works like the body map: a few files they include, with no build tools and
  no React knowledge needed.
- **No router and no PWA set-up of our own.** A PWA (progressive web app) is a website that can
  be installed on the home screen and work offline. Inside EmPOWER our app is one page, so
  navigation between its screens is simple internal state, and installing and offline caching
  belong to EmPOWER's app.
- **Real HTML** for forms (`<form>`, `<label>`, `<input>`, `<button>`), because it gives
  keyboard use and screen-reader support mostly for free.
- Alternatives that were ruled out:
  - **Keeping Expo, web only:** bigger download, less control over HTML forms and
    accessibility, and frequent Expo upgrades.
  - **Next.js:** it needs its own server, but EmPOWER is the backend.
  - **Plain JavaScript like the body map:** this app is mostly forms with validation and
    follow-up questions, and rewriting those by hand would lose the tested rules in
    `src/domain`.

## What carries over and what gets rewritten

| Part | What happens |
|---|---|
| `src/domain` (Zod rules, about 1.3k lines) | Keep as is. It imports nothing from Expo or React Native. |
| `src/data` | Keep as is. |
| `src/api/empower` (`EmpowerClient` interface, mock client) | Keep the idea, then reshape it. It already reads and writes (`listVisits`, `createVisit`, `deleteVisit`, …), which matches the two-way flow. The sign-in calls (`signIn`, `signOut`) go away. |
| `src/components` (about 3.5k lines) and `src/app` screens (about 1.6k lines) | Rewrite. Mostly mechanical: `View` → `div`, `Pressable` → `button`, `Text` → `p` / `span`, styles move to CSS. React Hook Form code stays the same. |
| Component tests (`@testing-library/react-native`) | Rewrite with `@testing-library/react`. |
| `expo-router` (31 imports) | Replace with simple screen state, or a router that doesn't touch the page address (a "memory" router), so it can't fight EmPOWER's own navigation. |
| `expo-image-picker` (medication label photo) | Use `<input type="file" accept="image/*" capture="environment">`, which opens the camera on phones. |
| `expo-image`, `react-native-svg` | Use plain `<img>` and inline `<svg>`. |
| `expo-font`, `expo-splash-screen`, `react-native-safe-area-context` | Not needed. Fonts load with CSS, there's no splash screen, and safe areas use CSS `env(safe-area-inset-*)`. |
| `prototype/` | Unchanged. It stays reference material only. |

## Work you can do now

These don't depend on EmPOWER's answers. Work on a branch, one logical change per commit.

### 0. Update the instructions for contributors first

`AGENTS.md` (which `CLAUDE.md` points to) tells contributors and AI agents to use Expo, Expo
Router, EAS and `npx expo install`. Once the move starts, that is wrong and will send people
the wrong way. Rewrite the Expo-specific parts for Vite + React and point to this plan. Keep
the project rules that still apply:

- Screens go through the data hooks (`useEmpower()`, `useVisits()` and so on), never `fetch`
  directly.
- Validation rules live in `src/domain` and are unit tested. Keep the prototype's rules:
  questions are unanswered by default, follow-ups only appear after "Yes", and an empty cost is
  not the same as zero.
- `prototype/` is reference only.
- No real participant data in fixtures, tests or screenshots.

### 1. Spike (1–2 days)

A spike is a short, throwaway-if-needed trial that answers a question with evidence.

- Add Vite + React alongside the current code.
- Build in library mode with `mountCostDiary(element, options)`.
- Make a **dummy host page** (`host-demo/index.html` or similar) that imitates EmPOWER: it
  mounts the app into a `<div>` and passes in a fake participant and the mock client.
- Port **one real screen**, such as "add a visit", with its component test.
- Measure the built file size (compressed with gzip). For comparison, the current Expo web
  build is about 490 KB compressed. The guess is that Vite will be about a third of that, but
  nobody has measured it.

**Done when:** the dummy host page shows the ported screen, the form validates and saves to the
mock client, its test passes, and the file size is written down. Then re-check the 3–5 week
estimate for the full port.

### 2. Move the tests to Vitest

Vitest is Vite's test runner, with almost the same API as Jest. Move the `src/domain` tests
first, since those rules are the most valuable code. **Done when:** every domain test passes
under Vitest with the same count as under Jest.

### 3. Port the screens, one at a time

Port screens and components with the mock client still in place. For each screen:

- Use real HTML form elements with visible labels.
- Check it works with a keyboard alone, and at a phone width (about 360–430 px).
- Port its tests to `@testing-library/react`.
- Use `prototype/` to check the original design.

Remove the Expo code once nothing uses it.

### 4. Remove sign-in

EmPOWER handles sign-in. Delete the sign-in screen and `signIn` / `signOut` from the client.
The app receives the participant from the host through `mount` instead.

### 5. Draft the data contract

The data contract is the exact agreement on what goes back and forth between the app and
EmPOWER. Draft it as a proposal to bring to EmPOWER.

- What a visit, a medication and a questionnaire entry contain, field by field, as Zod schemas
  in `src/domain`.
- A `schemaVersion` on everything we send, as in the body map, so the database can tell old
  formats from new ones.
- What the app expects to receive when it opens: earlier entries in the same format.
- Generate **JSON Schema** from the Zod schemas (Zod 4 has `z.toJSONSchema`). JSON Schema is a
  standard way to describe the shape of JSON data, so EmPOWER's database team can read it
  without knowing our code.
- Only participant-entered values. No system-level cost.
- Settle with the study team which fields are needed for the later system-cost estimate.

### 6. Reminder wording and timing (study team)

Decide what reminders say and how often they're sent. Push, email and SMS all need this. It's a
study-team decision, not a technical one.

### 7. Keep the README current

Update `README.md` as each part moves: the layout, how to run it (`npm run dev` instead of
`npx expo start`), how to test, and the "Still to build" list. The location-based visit
detection item should say it is out of scope for the web version (see below).

## Wait for EmPOWER before doing these

- **The real connection to EmPOWER.** Keep using the mock client. Questions 1–3 below decide
  its shape.
- **Any web push code.** It lives on EmPOWER's side.
- **Location features.** See below.

## Questions for EmPOWER

1. How exactly did the body map become part of your app? Did you copy the source, or include
   the built files? Would a built JS + CSS bundle with a `mount(element, options)` function work
   for you?
2. How do we load a participant's earlier entries when the page opens, and how do we hand back
   new, changed and deleted entries? Do you pass functions in, or do we call an API?
3. How does the page learn who the participant is (an ID, a token, something else)?
4. Does your app support web push today, including on iPhone from the home screen? If so, who
   sets up the reminder schedule and wording?
5. Do you have rules on where data is stored (Canada only, PHIPA, Ontario's health privacy law)?
6. Is collecting a participant's location allowed at all, in case we want it later?

## Reminders and web push

Web push works on almost every platform. iPhones and iPads are the most restrictive.

| Platform | Web push? | Catch |
|---|---|---|
| Android (Chrome, Firefox, Edge, Samsung Internet) | Yes | None. It works in the normal browser. |
| Desktop (Chrome, Edge, Firefox, Safari on Mac) | Yes | None. |
| iPhone / iPad (iOS 16.4 or later) | Yes, with conditions | The participant must first add the site to their home screen and open it from there. It doesn't work in a Safari tab, or in browsers opened from inside other apps. |

Everywhere, the "Allow notifications?" prompt can only appear after the person taps something,
and a "no" usually can't be asked again. Push is set up on EmPOWER's web address, so it's their
feature to provide. Keep email or SMS as the fallback that reaches everyone. It's worth finding
out what share of participants use iPhones.

## Location: out of scope for now

A web page can only read location while it's open on screen, with HTTPS and the person's
permission. There's no background tracking, so automatic visit detection isn't possible. The
possible replacement is a check when the page opens ("You're near X hospital, did you have a
visit?"). That would need:

- coordinates added to `src/data/hospitals.ts`, which has names and cities only
- ethics approval and EmPOWER approval
- extra permission if the page is embedded

Reminders reach every participant, so the recommendation is to leave location out of version 1
and revisit it if reminders aren't enough.

## Starting a new session on this

Paste something like this into a new Claude Code session on this repository:

> Read `docs/web-migration-plan.md`, `README.md` and `AGENTS.md`. Then do step 0 (update
> `AGENTS.md` for the Vite + React plan) and step 1 (the spike) from the plan, on a new branch.
> Report the measured bundle size and anything that changes the 3–5 week estimate.

Later sessions can take steps 2–5 one at a time.
