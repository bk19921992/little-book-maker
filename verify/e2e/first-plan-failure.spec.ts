// The very first guest plan attempt fails, one retry succeeds, and a reload
// restores it: with every non-loopback request aborted and recorded.
import { test, expect, type Page } from '@playwright/test';

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const win = (page: Page, key: string) => page.evaluate(k => Reflect.get(window, k) ?? [], key);

for (const [width, height] of [[375, 667], [650, 800]]) {
  test(`first-ever guest plan failure -> retry -> reload at ${width}x${height}`, async ({ page, context }) => {
    const offLoopback: string[] = [];
        await context.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
      offLoopback.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    page.on('websocket', ws => { const h = new URL(ws.url()).hostname; if (h !== '127.0.0.1' && h !== 'localhost') offLoopback.push(ws.url()); });

    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); Object.assign(window, { __makeGuest: true, __mode: 'guest-plan-error' }); } else Object.assign(window, { __makeGuest: true, __mode: 'guest-plan' }); });
    await page.goto('/?home=D');
    expect(await page.evaluate(() => localStorage.getItem('sprout-guest-draft'))).toBeNull();

    // Phase 1: first-ever plan attempt fails
    await action(page, 'Start a bedtime book').click();
    for (const pick of ['Dancing bear', 'Calm pastels']) await page.locator('.flow .choice').filter({ hasText: pick }).click();
    const retry = action(page, 'See your story plan');
    await retry.click();
    const warning = page.getByRole('alert').filter({ hasText: 'We couldn’t show your plan' });
    await expect(warning).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { name: 'Bring your story to life' })).toBeFocused();
    expect((await warning.innerText()).trim()).not.toMatch(/story-plan|Edge Function|Failed to send|\[|stack|error code/i);
    await expect(page.getByText('Dancing bear').first()).toBeVisible();
    await expect(page.getByText('Calm pastels').first()).toBeVisible();
    await expect(retry).toBeInViewport({ ratio: 1 });
    expect(await retry.evaluate(el => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
    await expect(action(page, 'Restore previous choices and plan')).toHaveCount(0);
    await expect(action(page, 'Create an account to continue')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect((await win(page, '__plans')).length).toBe(1);

    // Phase 2: only the stub changes; one retry click
    await page.evaluate(() => Reflect.set(window, '__mode', 'guest-plan'));
    await retry.click();
    await expect(page.getByRole('heading', { name: 'Your story plan' })).toBeFocused();
    await expect(warning).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Calm pastels');
    await expect(action(page, 'Create an account to continue')).toBeVisible();
    const plans = await win(page, '__plans') as Array<{ theme: string; storyId: string }>;
    expect(plans).toHaveLength(2);
    // No plan was saved by the failed attempt, so a fresh book id here is fine
    // (guest planning is limited per IP, not per book).
    expect(await win(page, '__calls')).toEqual([]);
    expect(await win(page, '__pdfActivity')).toEqual([]);
    expect(offLoopback).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    // Phase 3: reload same tab; saved plan, no new attempt
    await page.reload();
    await expect(page.getByRole('region', { name: 'Page by page' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Calm pastels');
    await expect(page.getByRole('region', { name: 'Your choices' })).toContainText('Dancing bear');
    await page.waitForTimeout(1500);
    expect(await win(page, '__plans')).toHaveLength(0);
    expect(await win(page, '__calls')).toEqual([]);
    expect(await win(page, '__pdfActivity')).toEqual([]);
    expect(offLoopback).toEqual([]);
  });
}
