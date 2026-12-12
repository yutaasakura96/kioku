/**
 * `npm run check:dates`: a date becomes text only in `shared/time/`.
 *
 * ⚠️ **A date formatted without naming its zone takes the zone of whatever runs
 * it**, and a *place* renders on the server, whose zone is UTC on Vercel. It
 * happened twice: `/stats` read the day in UTC until #21, and `/sources` showed
 * submission times through a zone-less `Intl.DateTimeFormat` in
 * `app/composables/usePlace.ts` until #61. Each was fixed where it was found.
 * This makes the next one fail instead (decision log, 2026-12-12).
 *
 * `shared/time/` is the one directory allowed to call the formatters, and each
 * file there says which zone it means: `local-day.ts` and `submitted-at.ts` take
 * the reader's zone as an argument, and `next-due.ts` runs only in `/review`,
 * a browser-only *mode*, so its zone is the reader's own. Reading the browser's
 * zone (`Intl.DateTimeFormat().resolvedOptions()`) is not formatting and is not
 * refused. Numbers' `toLocaleString` is not a date and is not refused.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const FORMATTERS = /\btoLocaleDateString\(|\btoLocaleTimeString\(|\bnew Intl\.DateTimeFormat\(/
const SCANNED = ['app', 'server', 'shared']
const ALLOWED = join('shared', 'time')

export interface Finding {
  file: string
  line: number
  text: string
}

/** Every date formatter called outside `shared/time/`, under `root`. */
export function zonelessFormatting(root: string): Finding[] {
  const findings: Finding[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry)
      if (entry === 'node_modules' || entry.startsWith('.'))
        continue
      if (statSync(path).isDirectory()) {
        walk(path)
        continue
      }
      if (!/\.(ts|vue)$/.test(entry) || relative(root, path).startsWith(ALLOWED))
        continue
      readFileSync(path, 'utf8').split('\n').forEach((text, index) => {
        if (FORMATTERS.test(text) && !/^\s*(\*|\/\/)/.test(text))
          findings.push({ file: relative(root, path), line: index + 1, text: text.trim() })
      })
    }
  }
  for (const dir of SCANNED) {
    try {
      walk(join(root, dir))
    }
    catch {
      // a tree without that directory has nothing to find there
    }
  }
  return findings
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url))
  const findings = zonelessFormatting(root)
  for (const f of findings)
    console.error(`${f.file}:${f.line}  ${f.text}\n    Format a date in shared/time/, naming its zone (formatSubmittedAt(date, zone) is the pattern).`)
  if (findings.length > 0)
    process.exit(1)
  console.log('dates: every formatter is in shared/time/')
}
