---
name: add-screen
description: Add or change a screen, form or flow in the healthcare cost app (a new tab, a visit or medication form step, a questionnaire, a check-in step), including the data hook and validation behind it. Use for work under src/app/, src/api/ or src/domain/ that adds something the participant sees.
---

# Add or change a screen

## 1. Look before you build

- README.md "Still to build" and "What the app does": is it planned, and how
  should it behave?
- `prototype/` is the original browser mockup. **Read it for the design;
  never import from it, run it or edit it.**
- Expo changes every SDK release. Read the `expo` major version in
  `package.json` and use the docs for that version
  (`https://docs.expo.dev/versions/v<major>.0.0/`). The Expo plugin's skills
  (enabled in `.claude/settings.json`) also help.

## 2. Where each piece goes

| Piece                | Location                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| The screen (a route) | `src/app/...` (Expo Router: every file is a screen, `_layout.tsx` is a navigator)                                   |
| Reusable UI          | `src/components/` (never inside `src/app/`)                                                                         |
| Data                 | a hook in `src/api/` (`useEmpower()`, `useVisits()`, `useMedications()`, `useQuestionnaires()`, `useParticipant()`) |
| Rules and validation | `src/domain/` with Zod, plus a unit test                                                                            |

Screens never call `fetch`. New backend needs go through the EmPOWER client
(`src/api/empower/`) so the mock client keeps working.

## 3. Keep the prototype's rules

- Questions start unanswered (no default answer).
- Follow-up questions appear only after "Yes".
- An empty cost is not zero ("I don't know" is its own answer).
- Only out-of-pocket costs count in totals.

## 4. Tests

React Native Testing Library v14: `render` and `fireEvent` are **async**, so
`await` them. Copy the style of a nearby test in `src/__tests__/`. Use
fictional people only.

## Done when

```bash
npm run lint && npm run format:check && npm run typecheck && npm test -- --ci
npm run build:web
```

Report each result. Update README "What the app does" / "Still to build" if the
behaviour changed. Native code (a new library with native modules) needs a
development build. Say so if you add one.
