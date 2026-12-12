# Categories

`/categories` is where the reader chooses the one category new words come from (ADR 0077). Each JLPT
level shows its word count, how many are learned, and a known, familiar and learning breakdown.
Reviews always cover everything learned, whatever the category.

## Sub-features

- `cat-list`: under "JLPT LEVELS", N5 Beginner to N1 Advanced, each with "N words · N learned" and a
  breakdown image.
- `cat-active`: the active level reads "New words come from here"; the others have a
  "Study N…" button.
- `cat-switch`: pressing "Study N3" makes N3 the source of new words.

## How to get to it (user POV)

- "Categories" in the main navigation.

## Driving it with npm run verify

Preconditions: baseline, fresh `up`.

- **View.** `npm run verify -- drive /categories`. The ARIA snapshot has heading "Choose what to
  study.", N5 marked "New words come from here", and "Study N4" to "Study N1" buttons. The
  starter-set counts are 684, 640, 1,730, 1,811 and 3,408 words. Proven 2026-12-12.
- **Switch:** not driven yet. To prove it, press "Study N3", then check that N3 reads "New words come
  from here" after a reload, and that the next lesson's cards say "JLPT N3".

## Gotchas

- The word counts belong to the starter set. A starter-set change changes them, and that is not a
  regression.
