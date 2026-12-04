// Visual QA helper: screenshots key pages at desktop and mobile widths and reports
// console errors. Usage (dev servers running):  node scripts/screenshots.mjs <outDir> [path...]
import { chromium } from '@playwright/test'

const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const [outDir = 'screenshots', ...paths] = process.argv.slice(2)
const pages = paths.length ? paths : ['/', '/shop', '/product/mamra-almonds', '/cart']
const asAdmin = process.env.AS_ADMIN === '1'
const asCustomer = process.env.AS_CUSTOMER === '1'
const mobile = process.env.MOBILE === '1'

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  deviceScaleFactor: 1,
})
const page = await context.newPage()
const errors = []
page.on('console', (msg) => msg.type() === 'error' && errors.push(`${page.url()}: ${msg.text()}`))
page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`))

if (asAdmin || asCustomer) {
  const email = asAdmin ? 'admin@nutrinest.pk' : 'ayesha.khan@example.com'
  const password = asAdmin ? 'Admin@12345' : 'Customer@123'
  const res = await page.request.post(`${BASE}/api/auth/login`, { data: { email, password } })
  const { access_token } = await res.json()
  await page.goto(BASE)
  await page.evaluate((t) => localStorage.setItem('nn_token', t), access_token)
}

for (const path of pages) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  // Scroll through the page so lazy-loaded images load before the full-page capture.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(800)
  const name = (path.replace(/[/?=&]+/g, '_').replace(/^_|_$/g, '') || 'home') + (mobile ? '-mobile' : '')
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true })
  console.log('saved', name)
}
console.log(errors.length ? `CONSOLE ERRORS:\n${errors.join('\n')}` : 'No console errors')
await browser.close()
