import { test, expect } from '@playwright/test';

test.afterEach(({ page }) => {
  expect(page.errors).toEqual([]);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript({ path: 'test/init.js' });
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(String(error)));
  await page.goto('/test/react.html');
  await page.waitForFunction(() => window.ready && window.LG);
});

const settle = (page) => page.evaluate(async () => { await T.frames(10); await T.sleep(300); await T.frames(5); });

test('the hooks draw what the module draws, once each under StrictMode', async ({ page }) => {
  await page.evaluate(() => mount({ aberration: 1, colour: '#e33' }));
  await settle(page);
  const result = await page.evaluate(async () => {
    const reactCanvases = T.lens();
    document.getElementById('direct').innerHTML = '<div id="d-area" style="position:relative;isolation:isolate;width:600px;height:300px;overflow:hidden"><canvas width="1200" height="600" style="position:absolute;inset:0;width:100%;height:100%;z-index:-1"></canvas><div class="g" style="position:absolute;border:1px solid #fff4;background:rgba(150,150,150,.06);left:20px;top:20px;width:560px;height:60px;border-radius:999px"></div><div class="g" style="position:absolute;border:1px solid #fff4;background:rgba(150,150,150,.06);left:200px;top:120px;width:160px;height:160px;border-radius:50%"></div></div><div id="d-rim" style="position:fixed;left:20px;top:460px;width:560px;height:60px;border-radius:30px"></div>';
    const area = document.getElementById('d-area'), source = area.querySelector('canvas');
    LG.drawCard(source);
    const picture = LG.glassOverPicture({ area, source, glass: [...area.querySelectorAll('.g')] });
    const rim = LG.glassRim({ element: document.getElementById('d-rim'), paint: LG.paintStripes('#e33') });
    await T.frames(10); await T.sleep(300); await T.frames(5);
    const own = reactCanvases.filter((canvas) => canvas !== picture && canvas !== rim.canvas);
    const reactPicture = own.find((canvas) => document.getElementById('react-area').contains(canvas));
    const reactRim = own.find((canvas) => canvas.style.position === 'fixed');
    return {
      canvases: own.length,
      picture: T.differing(T.pixels(reactPicture), T.pixels(picture)),
      rim: T.differing(T.pixels(reactRim), T.pixels(rim.canvas)),
      drawn: T.drawn(T.pixels(reactRim)),
    };
  });
  expect(result.canvases).toBe(2);
  expect(result.picture).toBe(0);
  expect(result.rim).toBe(0);
  expect(result.drawn).toBeGreaterThan(0);
});

test('a re-render with the same props builds nothing', async ({ page }) => {
  await page.evaluate(() => mount({ aberration: 1, colour: '#e33' }));
  await settle(page);
  const before = await page.evaluate(() => contexts);
  await page.evaluate(() => { update({ aberration: 1, colour: '#e33' }); rerenderPicture(); rerenderRim(); });
  await settle(page);
  expect(await page.evaluate(() => contexts)).toBe(before);
});

test('changing aberration rebuilds the picture once and leaves the rim', async ({ page }) => {
  await page.evaluate(() => mount({ aberration: 1, colour: '#e33' }));
  await settle(page);
  const before = await page.evaluate(() => contexts);
  await page.evaluate(() => update({ aberration: 2, colour: '#e33' }));
  await settle(page);
  const result = await page.evaluate((before) => ({ built: contexts - before, canvases: T.lens().length }), before);
  expect(result).toEqual({ built: 1, canvases: 2 });
});

test('a new paint function is used by the next draw without a rebuild', async ({ page }) => {
  await page.evaluate(() => mount({ aberration: 1, colour: '#e33' }));
  await settle(page);
  const contexts = await page.evaluate(() => {
    window.before = T.pixels(T.lens().find((canvas) => canvas.style.position === 'fixed'));
    return window.contexts;
  });
  await page.evaluate(() => update({ aberration: 1, colour: '#3e3' }));
  await settle(page);
  await page.evaluate(() => drawRim());
  await settle(page);
  const after = await page.evaluate(() => ({
    contexts: window.contexts,
    differing: T.differing(window.before, T.pixels(T.lens().find((canvas) => canvas.style.position === 'fixed'))),
  }));
  expect(after.contexts).toBe(contexts);
  expect(after.differing).toBeGreaterThan(0);
});

test('unmounting removes the canvases and stops the drawing', async ({ page }) => {
  await page.evaluate(() => mount({ aberration: 1, colour: '#e33' }));
  await settle(page);
  const result = await page.evaluate(async () => {
    const canvases = T.lens();
    unmount();
    await T.frames(10); await T.sleep(300);
    const before = T.draws(canvases);
    dispatchEvent(new Event('resize'));
    scrollTo(0, 400); await T.frames(10); await T.sleep(200);
    return { left: canvases.filter((canvas) => canvas.isConnected).length, lost: canvases.map((canvas) => canvas.getContext('webgl').isContextLost()), drawsAfter: T.draws(canvases) - before };
  });
  expect(result).toEqual({ left: 0, lost: [true, true], drawsAfter: 0 });
});
