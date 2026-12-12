# First visit

A reader who hasn't chosen a level lands on a page that explains the method (learn, type,
remember) and offers three ways in: the placement test, "I am new", or a level picked directly.

## Sub-features

- `first-explain`: the H1 "Learn the Japanese words you need for the JLPT." and three steps:
  "1 · LEARN", "2 · TYPE", "3 · REMEMBER".
- `first-placement`: the link "Find my level · 3 minute test" opens `/placement`.
- `first-new`: the button "I am new to Japanese · start at N5".
- `first-level`: the buttons "Start at N5" to "Start at N1".

## How to get to it (user POV)

- `/` for a reader with no level, which is what a fresh `up` gives.

## Driving it with npm run verify

Preconditions: baseline, fresh `up`.

- **View.** `npm run verify -- drive /`. The ARIA snapshot has the H1, the three numbered steps, the
  placement link, and five "Start at N…" buttons. Proven 2026-12-12.
- **Placement.** `npm run verify -- drive /placement` loads with no errors. Proven 2026-12-12. Its
  test steps are not driven yet.

## Gotchas

- With `up --keep`, after a level was chosen, `/` is no longer this page. Use a fresh `up`.
