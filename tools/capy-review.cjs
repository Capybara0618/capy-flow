// Capture the reference and both models at equal display heights.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

// Match the spacing of the nostrils in each row. The original home page
// and model sheet use different camera angles, so use both source drawings.
async function compareLips(page, root) {
  await page.setViewportSize({ width: 1232, height: 790 });
  await page.evaluate(async () => {
    const board = document.createElement('article');
    board.style.cssText = 'display:grid;grid-template-columns:repeat(3,384px);gap:16px;padding:16px 24px 24px';
    for (const label of ['定稿原图', '第五版', '第六版']) {
      const title = document.createElement('strong');
      title.textContent = label;
      title.style.cssText = 'font-size:21px;text-align:center';
      board.append(title);
    }
    function detail(file, x, y, scale, front) {
      const frame = document.createElement('div');
      frame.style.cssText = 'height:340px;position:relative;overflow:hidden;border-radius:18px';
      const img = document.createElement('img');
      img.src = file + '.png';
      img.style.cssText = 'height:auto;left:' + (front ? 192 : 159) + 'px;top:92px;transform-origin:0 0;transform:scale(' + scale + ') translate(' + -x + 'px,' + -y + 'px)';
      frame.append(img);
      board.append(frame);
    }
    detail('../phase-02/13-mascot', 1083, 257, 1.73, true);
    for (const version of ['v5-', '03-']) detail(version + 'front', 512.7, 276, 1.57, true);
    detail('../phase-02/01-day-night', 595, 134, 2.93, false);
    for (const version of ['v5-', '03-']) detail(version + 'hero', 340, 344, 1.6, false);
    document.body.replaceChildren(board);
    await Promise.all([...board.querySelectorAll('img')].map(img => img.decode()));
  });
  await page.locator('article').screenshot({ path: path.join(root, '09-lips.png') });
}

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
        for (const prefix of ['02-', 'v5-']) {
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
    await compareLips(page, root);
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
