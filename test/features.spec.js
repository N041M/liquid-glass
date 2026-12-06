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

// Draws glassOverPicture once for each entry of optionsList and compares every picture with the
// first.
const pictures = (page, optionsList) => page.evaluate(async (optionsList) => {
  const area = document.getElementById('area');
  const bar = document.getElementById('bar'), round = document.getElementById('round');
  const results = [];
  let first = null;
  for (const options of optionsList) {
    const controller = new AbortController();
    const canvas = LG.glassOverPicture({ area, source: area.querySelector('canvas.card'), glass: [bar, round], ...options, signal: controller.signal });
    await T.connected(canvas);
    const data = T.pixels(canvas);
    controller.abort();
    first ??= data;
    let darker = 0, brighter = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = first[i] + first[i + 1] + first[i + 2], b = data[i] + data[i + 1] + data[i + 2];
      if (b < a) darker++;
      else if (b > a) brighter++;
    }
    results.push({ differsFromFirst: T.differing(first, data), darker, brighter });
  }
  return results;
}, optionsList);

test('specular lights the rim, and 0 changes nothing', async ({ page }) => {
  const [, zero, lit] = await pictures(page, [{}, { specular: 0 }, { specular: 0.8 }]);
  expect(zero.differsFromFirst).toBe(0);
  expect(lit.differsFromFirst).toBeGreaterThan(0);
  expect(lit.brighter).toBeGreaterThan(0);
  expect(lit.darker).toBe(0);
});

test('the pointer turns the highlight', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const area = document.getElementById('area');
    const controller = new AbortController();
    const canvas = LG.glassOverPicture({ area, source: area.querySelector('canvas.card'), glass: [document.getElementById('bar'), document.getElementById('round')], specular: 0.8, pointer: true, signal: controller.signal });
    await T.connected(canvas);
    const move = async (x, y) => {
      dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }));
      await T.frames(5);
      return T.pixels(canvas);
    };
    const topLeft = await move(0, 0);
    const bottomRight = await move(590, 290);
    controller.abort();
    return T.differing(topLeft, bottomRight);
  });
  expect(result).toBeGreaterThan(0);
});

test('shadow only darkens the picture', async ({ page }) => {
  const [, shadowed] = await pictures(page, [{}, { shadow: 0.6 }]);
  expect(shadowed.darker).toBeGreaterThan(0);
  expect(shadowed.brighter).toBe(0);
});

test('each corner has its own radius', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const area = document.getElementById('area');
    const bar = document.getElementById('bar'), round = document.getElementById('round');
    const draw = async (radius) => {
      bar.style.borderRadius = radius;
      const controller = new AbortController();
      const canvas = LG.glassOverPicture({ area, source: area.querySelector('canvas.card'), glass: [bar, round], signal: controller.signal });
      await T.connected(canvas);
      const data = T.pixels(canvas);
      controller.abort();
      return data;
    };
    const all20 = await draw('20px');
    const each20 = await draw('20px 20px 20px 20px');
    const mixed = await draw('0 40px 40px 0');
    return { same: T.differing(all20, each20), mixed: T.differing(all20, mixed) };
  });
  expect(results.same).toBe(0);
  expect(results.mixed).toBeGreaterThan(0);
});

test('the rim draws with unequal corner radii', async ({ page }) => {
  const drawn = await page.evaluate(async () => {
    const element = document.getElementById('rim');
    element.style.borderRadius = '0 30px 30px 0';
    const controller = new AbortController();
    const rim = LG.glassRim({ element, paint: LG.paintStripes('#e33'), signal: controller.signal });
    await T.frames(5);
    const count = T.drawn(T.pixels(rim.canvas));
    controller.abort();
    return count;
  });
  expect(drawn).toBeGreaterThan(0);
});

test('the elements get the fallback class without WebGL', async ({ page }) => {
  const result = await page.evaluate(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return type === 'webgl' ? null : getContext.call(this, type, options);
    };
    const area = document.getElementById('area');
    const bar = document.getElementById('bar'), rimElement = document.getElementById('rim');
    const picture = LG.glassOverPicture({ area, source: area.querySelector('canvas.card'), glass: [bar], fallback: 'plain' });
    const rim = LG.glassRim({ element: rimElement, paint: () => {}, fallback: 'plain' });
    HTMLCanvasElement.prototype.getContext = getContext;
    return { picture, rim, classes: [bar.classList.contains('plain'), rimElement.classList.contains('plain')] };
  });
  expect(result).toEqual({ picture: null, rim: null, classes: [true, true] });
});
