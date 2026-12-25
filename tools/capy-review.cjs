// Capture the reference and both models at equal display heights.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function review() {
  const root = path.resolve(__dirname, '../model');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1300, height: 880 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    for (const width of [1300, 390]) {
      await page.setViewportSize({ width, height: 880 });
      for (const view of ['hero', 'front', 'profile', 'rear']) {
        const angle = page.locator('[data-view="' + view + '"]');
        await angle.click();
        await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
        assert.equal(await angle.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#fur').getAttribute('src'), '03-' + view + '.png');
        for (const prefix of ['02-', 'v1-']) {
          await page.locator('#compare').click();
          await page.locator('#form').evaluate(img => img.decode());
          assert.equal(await page.locator('#form').getAttribute('src'), prefix + view + '.png');
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        if (width === 1300 && view === 'hero') {
          await page.mouse.move(0, 0);
          await page.locator('section').screenshot({ path: path.join(root, '04-comparison.png') });
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log('Verified 4 angles and both comparisons on desktop and mobile.');
  } finally {
    await browser.close();
  }
}

review().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
