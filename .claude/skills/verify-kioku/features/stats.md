# Stats

`/stats` reads retention, consistency, flag rate, time to first review and cards minted. Each ratio
is held back until there is enough evidence behind it, and the page says how much that is. It also
links to the full export.

## Sub-features

- `stats-terms`: RETENTION, CONSISTENCY, FLAG RATE, TIME TO FIRST REVIEW, CARDS MINTED.
- `stats-suppression`: the paragraph giving each ratio's threshold (20 reviews of a learned card, 14
  days, 20 cards).
- `stats-export`: "Export everything", `GET /api/export`.

## How to get to it (user POV)

- `/stats` directly. The link to it from "More" isn't mapped yet.

## Driving it with npm run verify

Preconditions: baseline, fresh `up`.

- **View.** `npm run verify -- drive /stats`. The ARIA snapshot has the five terms, each "0 / 0"
  with CARDS MINTED "0", the threshold paragraph, and the "Export everything" link. Proven
  2026-12-12.
- **Export:** not driven yet. It's a download, so wait for `page.waitForEvent('download')` around the
  click and check the file isn't empty.

## Gotchas

- `/stats` is a `noScripts` place, so it renders on the server. A change that only shows after
  hydration won't appear here.
- Signed out, `/stats` answers 302. `doctor` relies on that.
