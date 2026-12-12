/**
 * `npm run verify` — start the app on a disposable local database, drive it like
 * a reader, keep the evidence. The `verify-kioku` skill
 * (`.claude/skills/verify-kioku/`) is the guide; this is the part that never
 * needs judgment.
 *
 *   npm run verify -- up [--keep]
 *   npm run verify -- doctor
 *   npm run verify -- drive <path> [--label before|after|…] [--script <journey.ts>] [--viewport 1440x900] [--allow <regex>]
 *   npm run verify -- down
 *
 * ⚠️ **It adds no way in.** It reuses `npm run dev:session`'s preparation
 * (`scripts/dev-session/prepare.ts`): the same guard runs first, the database is
 * PGlite on this laptop (here `.verify/state/pgdata`), the cookie is signed with
 * the fixture secret, and the starter set is loaded as in production. The root
 * `.env` (Neon, the real secret) never reaches the app: `nuxt dev` gets
 * `.verify/state/app.env` and the fixture values on top of the shell's. The
 * worker is not started, so nothing calls a model and nothing is spent.
 *
 * Port 3101, apart from `npm run dev` / `dev:session` (3000). Evidence goes to
 * `.verify/evidence/<time>-<page>/` (gitignored) and survives `down`.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs, parseEnv } from 'node:util'

import type { Page } from 'playwright-core'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const STATE = join(ROOT, '.verify')
const DB_STATE = join(STATE, 'state')
const PID_FILE = join(STATE, 'server.pid')
const LOG_FILE = join(STATE, 'server.log')
const SESSION_FILE = join(DB_STATE, 'storage-state.json')
const EVIDENCE = join(STATE, 'evidence')

const PORT = 3101
const ORIGIN = `http://localhost:${PORT}`
const DESKTOP = { width: 1440, height: 900 }

const [command, ...rest] = process.argv.slice(2)
const { values, positionals } = parseArgs({
  args: rest,
  allowPositionals: true,
  options: {
    'keep': { type: 'boolean', default: false },
    'label': { type: 'string', default: 'shot' },
    'script': { type: 'string' },
    'viewport': { type: 'string' },
    // A response the app gives on purpose, e.g. `--allow "404 GET .*/api/foo$"`.
    'allow': { type: 'string', multiple: true, default: [] },
  },
})

function fail(message: string): never {
  console.error(`verify: ${message}`)
  process.exit(1)
}

function serverPid(): number | null {
  if (!existsSync(PID_FILE))
    return null
  const pid = Number(readFileSync(PID_FILE, 'utf8'))
  try {
    process.kill(pid, 0)
    return pid
  }
  catch {
    return null
  }
}

function portFree(port: number): Promise<boolean> {
  return new Promise((done) => {
    const probe = createServer()
      .once('error', () => done(false))
      .once('listening', () => probe.close(() => done(true)))
      .listen(port, '127.0.0.1')
  })
}

function sessionCookie(): string | null {
  if (!existsSync(SESSION_FILE))
    return null
  const state = JSON.parse(readFileSync(SESSION_FILE, 'utf8')) as { cookies: { name: string, value: string }[] }
  return state.cookies.map(c => `${c.name}=${c.value}`).join('; ')
}

function get(path: string, cookie?: string) {
  return fetch(new URL(path, ORIGIN), {
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    signal: AbortSignal.timeout(30_000),
  })
}

/** Every problem with the running instance; empty means it is worth driving. */
async function diagnose(): Promise<string[]> {
  const problems: string[] = []
  if (serverPid() === null)
    problems.push(`no server started by verify is running (${PID_FILE}). Run \`npm run verify -- up\`.`)
  try {
    // The gate, as test/e2e/dev-session.test.ts reads it: signed out is refused, signed in is not.
    const anonymous = await get('/stats')
    if (anonymous.status !== 302)
      problems.push(`GET /stats without a session answered ${anonymous.status}, not 302.`)
    const cookie = sessionCookie()
    if (!cookie) {
      problems.push(`no session at ${SESSION_FILE}.`)
    }
    else {
      const signedIn = await get('/stats', cookie)
      if (signedIn.status !== 200)
        problems.push(`GET /stats with the verify session answered ${signedIn.status}, not 200.`)
    }
  }
  catch (error) {
    problems.push(`${ORIGIN} does not answer: ${(error as Error).message}`)
  }
  return problems
}

async function up() {
  if (serverPid() !== null)
    fail('a verify server is already running. Run `npm run verify -- down` first.')
  if (!(await portFree(PORT)))
    fail(`port ${PORT} is in use.`)
  mkdirSync(STATE, { recursive: true })
  // Fresh unless asked: only verify's own PGlite directory, never .data/ or anything the dev session keeps.
  if (!values.keep)
    rmSync(join(DB_STATE, 'pgdata'), { recursive: true, force: true })
  const started = Date.now()

  const log = openSync(LOG_FILE, 'w')
  const server = spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve'], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', log, log],
    env: process.env,
  })
  server.unref()
  writeFileSync(PID_FILE, String(server.pid))

  // Ready means usable: the gate refuses a stranger and lets the verify reader in.
  const deadline = Date.now() + 180_000
  let problems = ['not checked yet']
  while (Date.now() < deadline) {
    if (serverPid() === null)
      break
    problems = await diagnose()
    if (problems.length === 0)
      break
    await new Promise(r => setTimeout(r, 1_000))
  }
  if (problems.length) {
    // A refusal from the dev-session guard ends `serve` at once; say why rather than only "not usable".
    const refusal = readFileSync(LOG_FILE, 'utf8').split('\n').find(line => line.startsWith('verify refused:'))
    if (refusal)
      fail(refusal.replace(/^verify /, ''))
    for (const p of problems) console.error(`verify: ${p}`)
    fail(`the server did not become usable. Log: ${LOG_FILE}. Run \`npm run verify -- down\` before retrying.`)
  }
  // The first request to each page compiles it; warm the main ones so the first drive is not a timeout.
  const cookie = sessionCookie()!
  for (const path of ['/', '/review', '/add', '/sources', '/vet', '/stats', '/categories', '/settings'])
    await get(path, cookie).catch(() => {})
  console.log(`verify: ready at ${ORIGIN} in ${Math.round((Date.now() - started) / 1000)}s (pid ${server.pid})`)
}

/** Runs detached under `up`: the guarded local database and `nuxt dev`, stopped together by `down`. */
async function serve() {
  const { DevSessionRefused, prepareDevSession } = await import('./dev-session/prepare.ts')
  const envPath = join(ROOT, '.env')
  const realSecret = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')).BETTER_AUTH_SECRET : undefined

  let session: Awaited<ReturnType<typeof prepareDevSession>>
  try {
    session = await prepareDevSession({
      stateDir: DB_STATE,
      appUrl: ORIGIN,
      nodeEnv: process.env.NODE_ENV,
      vercel: process.env.VERCEL ?? process.env.VERCEL_ENV,
      realSecrets: realSecret ? [realSecret] : [],
    })
  }
  catch (error) {
    if (error instanceof DevSessionRefused) {
      console.error(`verify refused: ${error.message}`)
      process.exit(1)
    }
    throw error
  }
  console.log(`verify: local database ${session.database.connectionString}; reader ${session.reader.userId}`)

  const childEnv = { ...process.env, ...session.appEnv }
  const nuxt = spawn(
    join(ROOT, 'node_modules/.bin/nuxt'),
    ['dev', '--host', '127.0.0.1', '--port', String(PORT), '--dotenv', '.verify/state/app.env'],
    { cwd: ROOT, stdio: 'inherit', env: childEnv },
  )
  let stopping = false
  const stop = async (code: number) => {
    if (stopping)
      return
    stopping = true
    nuxt.kill('SIGTERM')
    await session.database.stop()
    process.exit(code)
  }
  process.on('SIGTERM', () => void stop(0))
  process.on('SIGINT', () => void stop(0))
  nuxt.on('exit', code => void stop(code ?? 1))
}

async function doctor() {
  const problems = await diagnose()
  if (problems.length) {
    for (const p of problems) console.error(`doctor: ${p}`)
    process.exit(1)
  }
  console.log(`doctor: ok — ${ORIGIN}, server pid ${serverPid()}, session valid`)
}

async function drive() {
  const path = positionals[0] ?? fail('drive needs a path, for example `drive /stats`.')
  const target = new URL(path, ORIGIN)
  // The target check: only this instance, never another origin or a real browser profile.
  if (target.origin !== ORIGIN)
    fail(`refusing ${target.origin}: drive only targets ${ORIGIN}.`)
  const problems = await diagnose()
  if (problems.length)
    fail(`doctor failed, not driving:\n  ${problems.join('\n  ')}`)

  let viewport = DESKTOP
  if (values.viewport) {
    const [width, height] = values.viewport.split('x').map(Number)
    if (!width || !height)
      fail(`--viewport wants WIDTHxHEIGHT, got "${values.viewport}".`)
    viewport = { width, height }
  }
  const slug = target.pathname.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'root'
  const dir = join(EVIDENCE, `${new Date().toISOString().replace(/[:.]/g, '-')}-${slug}`)
  mkdirSync(dir, { recursive: true })

  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch()
  // A new context per drive: nothing (viewport, cookies, tabs) carries over from the last one.
  const context = await browser.newContext({ baseURL: ORIGIN, viewport, storageState: SESSION_FILE })
  const page = await context.newPage()
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedRequests: string[] = []
  page.on('console', m => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && consoleErrors.push(m.text()))
  page.on('pageerror', e => pageErrors.push(e.message))
  page.on('response', r => r.status() >= 400 && failedRequests.push(`${r.status()} ${r.request().method()} ${r.url()}`))
  page.on('requestfailed', r => failedRequests.push(`failed ${r.method()} ${r.url()}: ${r.failure()?.errorText}`))

  let journeyError: string | null = null
  try {
    await page.goto(target.pathname + target.search)
    await page.waitForLoadState('networkidle')
    if (values.script) {
      const journey = (await import(pathToFileURL(resolve(values.script)).href)) as {
        default: (page: Page, evidence: { dir: string, label: string }) => Promise<void>
      }
      await journey.default(page, { dir, label: values.label! })
      await page.waitForLoadState('networkidle')
    }
  }
  catch (error) {
    journeyError = (error as Error).message
  }

  await page.screenshot({ path: join(dir, `${values.label}.png`), fullPage: true })
  writeFileSync(join(dir, `${values.label}.aria.txt`), await page.locator('body').ariaSnapshot().catch(() => ''))
  const allowed = (values.allow ?? []).map(pattern => new RegExp(pattern))
  const unexpected = failedRequests.filter(line => !allowed.some(re => re.test(line)))
  const report = {
    path: target.pathname + target.search,
    finalUrl: page.url(),
    title: await page.title(),
    label: values.label,
    viewport,
    script: values.script ?? null,
    journeyError,
    consoleErrors,
    pageErrors,
    failedRequests,
    allowed: values.allow,
  }
  writeFileSync(join(dir, `${values.label}.json`), `${JSON.stringify(report, null, 2)}\n`)
  await browser.close()

  const issues = [journeyError, ...consoleErrors, ...pageErrors, ...unexpected].filter(Boolean)
  console.log(`drive: ${report.path} → ${report.finalUrl} at ${viewport.width}x${viewport.height}`)
  console.log(`drive: evidence ${dir}`)
  if (issues.length) {
    for (const issue of issues) console.error(`drive: ${issue}`)
    process.exit(1)
  }
  console.log('drive: no journey, console, page or network errors')
}

function down() {
  const pid = serverPid()
  rmSync(PID_FILE, { force: true })
  if (pid === null) {
    console.log('down: no verify server running')
    return
  }
  // The whole group `up` started (serve, its PGlite, nuxt), by pid, never by name.
  try {
    process.kill(-pid, 'SIGTERM')
  }
  catch {
    process.kill(pid, 'SIGTERM')
  }
  console.log(`down: stopped pid ${pid}; evidence kept in ${EVIDENCE}`)
}

const commands: Record<string, () => unknown> = { up, doctor, drive, down, serve }
const run = command ? commands[command] : undefined
if (!run)
  fail('usage: npm run verify -- <up|doctor|drive|down>. See .claude/skills/verify-kioku/SKILL.md.')
await run()
if (command !== 'serve')
  process.exit(0)
