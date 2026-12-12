# Kioku verification map

This folder is the maintained source for checking Kioku's reader-facing behaviour. Read this index
before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- `npm run verify -- up` (fresh) printed `ready`. The reader is `usr_dev_session`, with the starter
  set loaded, no level chosen, nothing learned and nothing due.
- `npm run verify -- doctor` prints `ok`.
- Only the instance `up` started is ever driven, at `http://localhost:3101`.

## Driving conventions

- The header has `navigation "Main"` with "Home" and "Categories", plus "More". The status strip
  has the links "Vet N flagged", "Review N due" and "Lesson N new".
- Use roles and names, and assert shapes, not specific words: which words a lesson teaches depends
  on the starter set and the active category.
- A lesson spends the day's allowance. Run a recipe that starts one on a fresh `up`.

## Proof and skip reporting

- Keep the `.aria.txt`, `.png` and `.json` for each step that matters.
- Report anything that needs the worker (ingest, seeded lists, Anki) as unreachable here, with
  that reason.

## Feature entry contract

Each file has an H1 title, one paragraph, and four H2 sections: `Sub-features`,
`How to get to it (user POV)`, `Driving it with npm run verify`, `Gotchas`.

## Features

- [First visit](./first-visit.md): the home page for a reader with no level yet.
- [Lesson and quiz](./lesson-and-quiz.md): five new words, then the meaning-then-reading quiz.
- [Categories](./categories.md): choosing the one category new words come from.
- [Stats](./stats.md): the five numbers, each held back until there is enough behind it.
