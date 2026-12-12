// Run against a Vite preview. Set PLAYWRIGHT_MODULE if Playwright lives outside this project.
import assert from 'node:assert/strict';
import process from 'node:process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SMOKE_BASE || 'http://127.0.0.1:4173';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
try {
  for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === new URL(base).origin && !url.pathname.startsWith('/_vercel/')
        ? route.continue() : route.abort();
    });
    await page.goto(base);
    await page.getByRole('link', { name: 'Try the story reader' }).click();
    const opener = page.getByRole('button', { name: 'Read together' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Fern and the Moon Lantern' });
    const button = name => dialog.getByRole('button', { name });
    const expectPage = async n => dialog.getByText('Page ' + n + ' of 6').waitFor();
    await expectPage(1);
    assert.ok(await button('Previous').isDisabled());
    await button('Next page').click();
    await expectPage(2);
    await page.keyboard.press('ArrowLeft');
    await expectPage(1);
    await button('Larger text').click();
    assert.equal(await button('Larger text').getAttribute('aria-pressed'), 'true');
    await dialog.locator('article').evaluate(node => { node.scrollTop = node.scrollHeight; });
    await page.keyboard.press('ArrowRight');
    await expectPage(2);
    assert.equal(await dialog.locator('article').evaluate(node => node.scrollTop), 0);
    for (let n = 3; n <= 6; n++) {
      await button('Next page').click();
      await expectPage(n);
    }
    assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight));
    assert.ok(await dialog.locator('article').evaluate(node => node.scrollWidth <= node.clientWidth));
    if (process.env.CAPTURE_DIR) await page.screenshot({ path: process.env.CAPTURE_DIR + '/reader-' + width + '.png' });
    await button('Read again').click();
    await expectPage(1);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await opener.evaluate(node => node === document.activeElement));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log('PASS reader at', width);
    await page.close();
  }
} finally {
  await browser.close();
}
