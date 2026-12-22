// Deathloom fork (screen tests, 22 Dec 2026): opens every tab and sub-tab of the
// Orbhoarder window, in PoE1 and then PoE2, and fails on an uncaught error in the page
// or an error report the app itself sends (CLIENT->MAIN::report-error). A picture of
// each screen goes into the test report, to look at when something breaks.
import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { VIEWS, subTabsFor } from '../../renderer/src/web/desktop/tabs'
import { POE1_ONLY_VIEWS } from '../../ipc/game'

type Game = 'poe1' | 'poe2'

interface Screen { game: Game, view: string, sub?: string, label: string }

export function screensFor (game: Game): Screen[] {
  const out: Screen[] = []
  for (const v of VIEWS) {
    if (game === 'poe2' && POE1_ONLY_VIEWS.has(v.key)) continue
    const subs = subTabsFor(v.key, game)
    if (!subs.length) out.push({ game, view: v.key, label: v.label })
    for (const s of subs) out.push({ game, view: v.key, sub: s.id, label: s.label })
  }
  return out
}

async function appErrors (request: APIRequestContext): Promise<Array<{ message: string, where: string }>> {
  const res = await request.get('/__test/errors')
  return await res.json()
}

// the app is up: the window's top bar (its Help button) shows, then a moment to settle.
// Not 'networkidle': the app keeps polling, so the page is never idle.
async function opened (page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-tour="alerts"]').first()).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(800)
}

function watchPage (page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => { errors.push(`${e.name}: ${e.message}`) })
  return errors
}

// one worker (playwright.config.ts), tests in order; a failing screen doesn't stop the
// rest (a new worker runs the group's beforeAll again, which is safe to repeat)

for (const game of ['poe1', 'poe2'] as const) {
  test.describe(game === 'poe1' ? 'PoE1' : 'PoE2', () => {
    test.beforeAll(async ({ browser, request }) => {
      await request.post('/__test/reset')
      if (game === 'poe1') return
      // pick Path of Exile 2 in Settings → General, the way a player does; the host keeps
      // the saved settings and hands them back on every later page load
      const page = await browser.newPage()
      await opened(page, '/?desktop&view=settings/general')
      // the first-run setup guide may cover the page, so the click goes to the button itself
      await page.getByRole('button', { name: /Path of Exile 2/ }).first().dispatchEvent('click')
      // the window's settings are saved with its Save button
      await page.getByRole('button', { name: 'Save', exact: true }).first().dispatchEvent('click')
      await expect.poll(async () => {
        const cfg = await (await request.get('/config')).json() as { contents: string | null }
        return cfg.contents?.includes('"game":"poe2"') ?? false
      }, { timeout: 15_000 }).toBe(true)
      await page.close()
      await request.post('/__test/reset').catch(() => {})
    })

    for (const s of screensFor(game)) {
      const name = s.sub ? `${s.view} / ${s.sub} (${s.label})` : `${s.view} (${s.label})`
      test(name, async ({ page, request }, info) => {
        const before = (await appErrors(request)).length
        const pageErrors = watchPage(page)
        await opened(page, `/?desktop&view=${s.sub ? `${s.view}/${s.sub}` : s.view}`)
        await info.attach(`${game}-${s.view}${s.sub ? `-${s.sub}` : ''}.png`, { body: await page.screenshot(), contentType: 'image/png' })
        const reported = (await appErrors(request)).slice(before)
        expect(pageErrors, 'uncaught errors in the page').toEqual([])
        expect(reported, 'error reports the app sent').toEqual([])
      })
    }
  })
}
