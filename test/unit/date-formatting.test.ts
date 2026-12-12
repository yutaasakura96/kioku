/**
 * A date becomes text only in `shared/time/` (`scripts/check-date-formatting.ts`,
 * decision log 2026-12-12). Run with the unit tier, so CI refuses a zone-less
 * formatter on a *place* the way it refused nothing before #21 and #61.
 */
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { zonelessFormatting } from '../../scripts/check-date-formatting'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))

describe('date formatting', () => {
  it('formats dates only in shared/time/', () => {
    expect(zonelessFormatting(ROOT)).toEqual([])
  })
})
