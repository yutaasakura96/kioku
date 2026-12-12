# Lesson and quiz

New words are taught five at a time: a lesson shows each word with its reading, meaning and level,
then a lesson quiz asks the meaning, then the reading, for each. A word answered right in the quiz
enters the reviews. This is the core loop, and it needs no worker.

## Sub-features

- `lesson-start`: on `/review`, "Start lesson · 5 new words", with "0 of 10 new words today" (the
  reader's daily allowance from `/settings`).
- `lesson-walk`: "word N of 5" in the banner, one card (an `article`) per word, "Next word" and
  "Back", and "Leave".
- `lesson-quiz`: "Quiz me on these 5" opens "Lesson quiz", "0 of 5 words", the textbox "Meaning"
  ("What does it mean? Answer in English."), the button "Check", and "Finish early".
- `quiz-grade`: typing an answer and pressing Check grades it. A miss is asked again before it is
  graded Forgot (ADR 0076).

## How to get to it (user POV)

- "Lesson N new" in the status strip, or `/review` directly.

## Driving it with npm run verify

Preconditions: baseline, fresh `up` (the lesson spends today's allowance).

- **Lesson to quiz.** `npm run verify -- drive /review --script
  .claude/skills/verify-kioku/journeys/lesson-to-quiz.ts`. It walks all five words (one article
  each), presses "Quiz me on these 5", and waits for "Lesson quiz", "0 of 5 words", the "Meaning"
  textbox and "Check". Evidence: `shot-1-lesson.png` (word 1) and `shot.png` (the quiz). Proven
  2026-12-12.
- **Grading:** not driven yet. To prove it, read each word's meaning from the lesson's article
  during the walk, type it in the quiz, and read the progress ("1 of 5 words") and then `/categories`'
  "learned" count back.

## Gotchas

- Words differ by starter set and category. Never assert a specific word.
- A second lesson on the same day is limited by the brake (ten new a day by default, none while
  fifty are due). Use a fresh `up` rather than `--keep`.
