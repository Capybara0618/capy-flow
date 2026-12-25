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
      for (const view of ['hero', 'nose', 'face', 'coat', 'paws', 'front', 'profile', 'rear']) {
        const source = view === 'face' ? 'front' : ['nose', 'coat', 'paws'].includes(view) ? 'hero' : view;
        const angle = page.locator('[data-view="' + view + '"]');
        await angle.click();
        await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
        assert.equal(await angle.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#fur').getAttribute('src'), '03-' + source + '.png');
        for (const prefix of ['02-', 'v3-']) {
          await page.locator('#compare').click();
          await page.locator('#form').evaluate(img => img.decode());
          assert.equal(await page.locator('#form').getAttribute('src'), prefix + source + '.png');
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        const previews = { hero: '04-comparison', nose: '05-muzzle', paws: '06-paws', face: '07-face', coat: '08-coat' };
        if (width === 1300 && previews[view]) {
          await page.mouse.move(0, 0);
          await page.locator('section').screenshot({ path: path.join(root, previews[view] + '.png') });
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log('Verified 4 angles, 4 close-ups and both comparisons on desktop and mobile.');
  } finally {
    await browser.close();
  }
}

review().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
