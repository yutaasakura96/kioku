---
name: verify-kioku
description: Start Kioku on a disposable local PGlite database with the starter set and a signed-in fixture reader, drive its places in a headless browser the way a reader would, and keep screenshots, ARIA snapshots and error reports as proof. Use after any UI or API change in this repo, before calling it done, or to check a place, mode or bug fix locally.
---

# Verify Kioku

`npm run verify` is `npm run dev:session` made scriptable. It uses the same preparation
(`scripts/dev-session/prepare.ts`) and the same guard, which refuses first:
- a local PGlite database, kept in `.verify/state/pgdata`
- the fixture secret, never the root `.env`'s
- the starter set loaded, as in production

It runs `nuxt dev` on `127.0.0.1:3101`, apart from `npm run dev` and `dev:session` on 3000. The
worker is not started, so nothing calls a model and nothing is spent. Ingest jobs queue and wait.

**Never:** the root `.env` names Neon production and the real `BETTER_AUTH_SECRET`. The app this
starts gets `.verify/state/app.env` and the fixture values instead. The guard refuses
`NODE_ENV=production`, any `VERCEL`, and a cookie signed with the real secret. Don't work around
it, and don't point drizzle-kit at anything from here.

## Launch

```bash
npm run verify -- up          # fresh database, starter set, fixture reader, nuxt dev
npm run verify -- up --keep   # reuse .verify/state/pgdata as the last run left it
```

- `up` prints `verify: ready at http://localhost:3101` in about 8 to 12 seconds on an idle machine.
- It warms the main places, because `nuxt dev` compiles each page on its first request.
- On refusal it prints the guard's reason. Otherwise the server's output is in `.verify/server.log`.

## Doctor

```bash
npm run verify -- doctor
```

It reads the gate the way `test/e2e/dev-session.test.ts` does:
- `GET /stats` signed out answers 302
- `GET /stats` with the verify session answers 200
- and the server is the one `up` started

A 500 here with "IPC connection closed" in the log means `nuxt dev`'s Vite worker died. Run `down`,
then `up`.

## Drive

```bash
npm run verify -- drive /categories
npm run verify -- drive /review --script .claude/skills/verify-kioku/journeys/lesson-to-quiz.ts
npm run verify -- drive /stats --label before      # change code (nuxt dev reloads), then:
npm run verify -- drive /stats --label after
npm run verify -- drive /review --viewport 390x844 # a phone, when the change is about one
```

- Each drive opens a **new 1440x900 Chromium context** with the verify session.
- It refuses any origin but `http://localhost:3101`.
- It exits 1 if the journey fails or if there is a console error, page error, or a request that
  answered 400 or above.
- `--allow "<regex>"` marks a response the app gives on purpose.

**Journeys** live inside the repo. This repo has `playwright-core`, not `@playwright/test`, so use
locators with `waitFor()` and `node:assert`, as in
[journeys/lesson-to-quiz.ts](journeys/lesson-to-quiz.ts). Reusable journeys go in `journeys/`,
throwaway ones in `.verify/`. The default export gets the page and `{ dir, label }`.

**Dev mode:** this is `nuxt dev`, as `dev:session` is, so the Nuxt DevTools pill sits at the foot of
every screenshot and its buttons are in every ARIA snapshot. Ignore them.

## What this can't verify

Anything the worker does: ingest (word lists, AI-seeded lists, Anki imports) runs no further than
`queued`. Use the worker's own tests (`cd worker && uv run pytest`). The production build and its
deployment are out of reach too: this is `nuxt dev`.

## Evidence

`.verify/evidence/<time>-<page>/` (gitignored):

| File | Contents |
| --- | --- |
| `<label>.png` | screenshot |
| `<label>.aria.txt` | the ARIA snapshot. Read this first |
| `<label>.json` | final URL, viewport, every error |

Proof rules:
- Use the real reader path.
- Capture the action and the resulting state.
- Read a mutation back from a second place, for example a lesson's words on `/categories` or
  `/stats`.
- Take a `before` and an `after` for visual changes.

## Cleanup

```bash
npm run verify -- down
```

`down` stops the group `up` started (`serve`, its PGlite and `nuxt dev`), by its recorded process
ID. Evidence stays.

## Feature map

[features/README.md](features/README.md). When places or modes change, run
`maintain-verification-skill`.
