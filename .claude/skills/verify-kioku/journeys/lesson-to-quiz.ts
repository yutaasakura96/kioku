/**
 * Journey: a fresh reader's first lesson, from /review to the lesson quiz.
 *
 *   npm run verify -- drive /review --script .claude/skills/verify-kioku/journeys/lesson-to-quiz.ts
 *
 * Needs a fresh `up` (no --keep): it spends the day's first lesson. Which five words appear
 * depends on the starter set and the active category, so it asserts the shape, not the words.
 */
import assert from 'node:assert/strict'
import type { Page } from 'playwright-core'

export default async function journey(page: Page, evidence: { dir: string, label: string }) {
  await page.getByRole('button', { name: /^Start lesson · 5 new words$/ }).click()
  for (let word = 1; word <= 5; word++) {
    await page.getByText(`word ${word} of 5`).waitFor()
    assert.equal(await page.getByRole('article').count(), 1, `word ${word} shows one card`)
    if (word === 1)
      await page.screenshot({ path: `${evidence.dir}/${evidence.label}-1-lesson.png` })
    if (word < 5)
      await page.getByRole('button', { name: 'Next word' }).click()
  }
  await page.getByRole('button', { name: 'Quiz me on these 5' }).click()
  await page.getByText('Lesson quiz').waitFor()
  await page.getByText('0 of 5 words').waitFor()
  await page.getByRole('textbox', { name: 'Meaning' }).waitFor()
  await page.getByRole('button', { name: 'Check' }).waitFor()
}
