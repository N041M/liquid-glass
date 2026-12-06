import { test, expect } from '@playwright/test';

test('the demo draws, rebuilds on a slider and moves a dragged piece', async ({ page }) => {
  await page.addInitScript({ path: 'test/init.js' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/demo/index.html');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => T.lens().length === 2);

  // fill() does not fire an input event on a range input in every browser.
  await page.locator('input[name=aberration]').evaluate((input) => {
    input.value = '0';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // Software WebGL makes the page slow, so the rebuild can take longer than the default 5 seconds.
  await expect(page.locator('output').first()).toHaveText('0.00', { timeout: 20000 });
  await page.waitForFunction(() => T.lens().length === 2, null, { timeout: 20000 });

  const card = page.locator('.card');
  const from = await card.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 120, from.y + from.height / 2 - 60, { steps: 5 });
  await page.mouse.up();
  const to = await card.boundingBox();
  expect([Math.round(to.x - from.x), Math.round(to.y - from.y)]).toEqual([120, -60]);
  expect(errors).toEqual([]);
});
