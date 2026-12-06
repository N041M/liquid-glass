import { test, expect } from '@playwright/test';

test.afterEach(({ page }) => {
  expect(page.errors).toEqual([]);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript({ path: 'test/init.js' });
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(String(error)));
  await page.goto('/test/card.html');
  await page.waitForFunction(() => window.ready);
});

// Draws glassOverPicture once for each entry of optionsList, one after another. Returns each
// picture's counts and how many pixels differ from the first picture. The pixels stay in the
// page, because sending them to the test is slow.
const pictures = (page, optionsList) => page.evaluate(async (optionsList) => {
  const area = document.getElementById('area');
  const results = [];
  let first = null;
  for (const options of optionsList) {
    const controller = new AbortController();
    const canvas = LG.glassOverPicture({
      area,
      source: area.querySelector('canvas.card'),
      glass: [document.getElementById('bar'), document.getElementById('round')],
      ...options,
      signal: controller.signal,
    });
    await T.connected(canvas);
    const data = T.pixels(canvas);
    controller.abort();
    first ??= data;
    results.push({ drawn: T.drawn(data), coloured: T.coloured(data), differsFromFirst: T.differing(first, data) });
  }
  return results;
}, optionsList);

const rim = (page, options) => page.evaluate(async (options) => {
  const controller = new AbortController();
  const result = LG.glassRim({ element: document.getElementById('rim'), paint: LG.paintStripes('#e33'), ...options, signal: controller.signal });
  await T.frames(5);
  const drawn = T.drawn(T.pixels(result.canvas));
  controller.abort();
  return drawn;
}, options);

test('the defaults equal the explicit defaults', async ({ page }) => {
  const [defaults, explicit] = await pictures(page, [{}, { aberration: 1, bend: 1, frost: 1 }]);
  expect(defaults.coloured).toBeGreaterThan(0);
  expect(explicit.differsFromFirst).toBe(0);
});

test('aberration scales the colour split', async ({ page }) => {
  const [none, normal, strong] = await pictures(page, [{ aberration: 0 }, {}, { aberration: 2 }]);
  expect(none.coloured).toBe(0);
  expect(strong.coloured).toBeGreaterThan(normal.coloured);
});

test('bend 0 gives no bend and no colour split', async ({ page }) => {
  const [flat] = await pictures(page, [{ bend: 0 }]);
  expect(flat.coloured).toBe(0);
});

test('frost changes the picture', async ({ page }) => {
  const [, clear] = await pictures(page, [{ frost: 1 }, { frost: 0 }]);
  expect(clear.differsFromFirst).toBeGreaterThan(0);
});

test('the rim draws at the defaults and nothing without colour split', async ({ page }) => {
  expect(await rim(page, {})).toBeGreaterThan(0);
  expect(await rim(page, { aberration: 0 })).toBe(0);
  expect(await rim(page, { bend: 0 })).toBe(0);
});

test('aborting the signal removes the canvas and stops the drawing', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const area = document.getElementById('area');
    const picture = new AbortController(), rim = new AbortController();
    const first = LG.glassOverPicture({ area, source: area.querySelector('canvas.card'), glass: [document.getElementById('bar')], signal: picture.signal });
    const second = LG.glassRim({ element: document.getElementById('rim'), paint: LG.paintStripes('#33e'), signal: rim.signal });
    await T.connected(first);
    await T.frames(5);
    const observersBefore = disconnected;
    picture.abort();
    rim.abort();
    const before = T.draws([first, second.canvas]);
    second.draw();
    dispatchEvent(new Event('resize'));
    scrollTo(0, 300);
    await T.frames(10);
    await T.sleep(200);
    return { removed: [!first.isConnected, !second.canvas.isConnected], lost: [first.getContext('webgl').isContextLost(), second.canvas.getContext('webgl').isContextLost()], drawsAfter: T.draws([first, second.canvas]) - before, observersDisconnected: disconnected - observersBefore };
  });
  expect(result).toEqual({ removed: [true, true], lost: [true, true], drawsAfter: 0, observersDisconnected: 2 });
});
