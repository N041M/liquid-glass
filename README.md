# liquid-glass

Liquid glass effect for web pages. It bends the picture behind a glass element at the rim and splits it into red, green and blue. It is one ES module with no dependencies and draws with WebGL 1.

[Live demo](https://n041m.github.io/liquid-glass/demo/)

![A bar, a pill, a card and a circle of glass over rows of white letters](images/picture.png)

The picture is grey, so all colour in the shapes comes from the lens. The module draws the bend and, if you ask for them, a highlight and a shadow. Tint, blur and bevel are CSS on your own elements, see [Glass CSS](#glass-css).

## Install

```
npm install @n041m/liquid-glass
```

Import from `@n041m/liquid-glass`, and the React hooks from `@n041m/liquid-glass/react`. The package has TypeScript types.

You can also copy `liquid-glass.js` into your project and import it from a module script. The examples below import it as `./liquid-glass.js`.

## Over a video, image or canvas

| CSS only | `glassOverPicture` |
|---|---|
| ![The card and the pill with CSS only](images/picture-detail-css.png) | ![The same card and pill with the bend](images/picture-detail.png) |

```html
<div class="hero">
  <video src="film.mp4" poster="film.jpg" muted loop playsinline autoplay></video>
  <nav class="glass">Menu</nav>
</div>
```

```css
.hero { position: relative; isolation: isolate; }
.hero video { position: absolute; inset: 0; z-index: -1; width: 100%; height: 100%; object-fit: cover; }
```

```js
import { glassOverPicture } from './liquid-glass.js';

const hero = document.querySelector('.hero');
glassOverPicture({
  area: hero,
  source: hero.querySelector('video'),
  glass: [hero.querySelector('.glass')],
});
```

It returns the canvas, or `null` without WebGL.

| Option | Default | |
|---|---|---|
| `area` | required | The element the picture fills. It must be positioned. |
| `source` | required | A `<video>`, `<img>` or `<canvas>` inside `area`. |
| `glass` | required | An array of glass elements. They can sit anywhere on the page. |
| `aberration` | `1` | How far green and blue are pulled past red. `0` gives no colour split. |
| `bend` | `1` | How far the rim pulls the picture inwards. `0` gives no bend and no colour split. |
| `frost` | `1` | How much the rim blurs the picture nearest the edge, from `0` to `1`. |
| `specular` | `0` | How strongly the rim is lit from the top left. `0` draws no highlight. |
| `shadow` | `0` | How much the picture just outside each glass element is darkened, from `0` to `1`. |
| `pointer` | `false` | Turns the highlight towards the pointer. It needs `specular` above `0`. |
| `brightness` | `1` | Like the CSS `brightness()` filter. |
| `contrast` | `1` | Like the CSS `contrast()` filter. |
| `pixelRatio` | `Math.min(devicePixelRatio, 2)` | Canvas pixels per CSS pixel. |
| `signal` | none | An `AbortSignal`. Aborting it stops the drawing, removes the canvas and frees its WebGL context. |
| `fallback` | none | A class name that the glass elements get when WebGL is missing. |

![The same three glass shapes at three values each of aberration, frost and bend](images/options.png)

- Options are fixed when you call the function. To change one, abort the `signal` and call the function again, as the demo does. `aberration` and `bend` take `0` or more.
- The picture covers `area` like `object-fit: cover`.
- Start the video yourself with `autoplay` or `play()`. Its poster shows until it has a frame.
- The canvas is inserted after `source` with the same `z-index` once it has drawn a frame without an error. Until then, and without WebGL, `source` stays visible.
- Where glass elements overlap, the one listed first is drawn.
- Each corner has its own `border-radius`. The four radii are blended across the element, so the bend follows CSS closely but not exactly where they differ. A radius with two values counts as its first.
- A picture from another origin needs CORS headers and the `crossorigin` attribute, as any WebGL texture does.
- The canvas is redrawn while `area` is on screen.

## Over page content

WebGL cannot read the page. You redraw what lies under the element on a 2D canvas and the module bends that. It draws only the rim and only where the colours split, so the real page shows through everywhere else.

| CSS only | `glassRim` |
|---|---|
| ![A fixed bar over a white heading with CSS only](images/rim-detail-css.png) | ![The same bar with coloured fringes at its rim](images/rim-detail.png) |

```js
import { glassRim } from './liquid-glass.js';

const rim = glassRim({
  element: document.querySelector('.bar'),
  paint(ctx, band) {
    ctx.fillStyle = '#111';
    ctx.fillRect(band.left, band.top, band.right - band.left, band.bottom - band.top);
    ctx.textBaseline = 'middle';
    for (const heading of document.querySelectorAll('h2')) {
      const box = heading.getBoundingClientRect();
      const style = getComputedStyle(heading);
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ctx.fillStyle = style.color;
      ctx.fillText(heading.textContent, box.left + scrollX, box.top + scrollY + box.height / 2);
    }
  },
});
document.fonts.ready.then(() => rim.draw());
```

It returns `{ canvas, draw }`, or `null` without WebGL.

- `element` is a fixed glass bar or panel.
- `pixelRatio` defaults to `Math.min(devicePixelRatio, 2)`.
- `signal` is an `AbortSignal`. Aborting it removes the listeners and the canvas and frees its WebGL context.
- `aberration` and `bend` work as above. With either at `0` the rim draws nothing.
- `paint(ctx, band)` draws what lies under the element in page coordinates, in CSS pixels from the top left of the page. Returning `false` hides the rim.
- `band` is `{ left, top, right, bottom }`. It reaches 48 px above and below the element, and further when `aberration` or `bend` is raised.
- The rim is redrawn on scroll, resize and when the element changes size. Call `draw()` when what `paint` draws has changed, for example after fonts load.
- The canvas sits right behind the element, so a `backdrop-filter` blur on the element frosts it with the page.
- `fallback` works as above. Without WebGL the element keeps its own CSS.
- A smooth-scroll library that moves the page without scroll events needs `draw()` called from its scroll callback. `glassOverPicture` redraws every frame while `area` is on screen, so it needs nothing.

## React

`react.js` has one hook for each function. They take refs and draw from an effect. React is not bundled. Use them in a client component.

```jsx
import { useRef } from 'react';
import { useGlassOverPicture } from './react.js';

function Hero() {
  const area = useRef(), source = useRef(), nav = useRef();
  useGlassOverPicture({ area, source, glass: [nav] });
  return (
    <div ref={area} className="hero">
      <video ref={source} src="film.mp4" poster="film.jpg" muted loop playsInline autoPlay />
      <nav ref={nav} className="glass">Menu</nav>
    </div>
  );
}
```

- `useGlassOverPicture` takes the options of `glassOverPicture`, with `area`, `source` and `glass` as refs.
- `useGlassRim({ element, paint, aberration, bend, pixelRatio })` takes `element` as a ref. It returns a function that draws the rim again. The latest `paint` is always used.
- Changing an option or the number of glass elements rebuilds the canvas.
- Tested with React 18.3.1 in `StrictMode`.

## Glass CSS

```css
.glass {
  border-radius: 999px;
  background: rgba(150, 150, 150, 0.06);
  -webkit-backdrop-filter: blur(2px) saturate(115%);
  backdrop-filter: blur(2px) saturate(115%);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.32),
    inset 2px 2px 1px -1px rgba(255, 255, 255, 0.85),
    inset -2px -2px 1px -1px rgba(255, 255, 255, 0.4),
    inset 0 0 16px rgba(255, 255, 255, 0.08);
}
```

## Own shader

`lensProgram(gl, pictureSource, mainSource, { aberration, bend })` builds the program both functions draw with. Its contract is in the comment above it in `liquid-glass.js`.

## Browser support

WebGL 1. The tests run in Chromium, Firefox and WebKit through Playwright. WebKit is the engine of Safari, but Safari itself is not tested.

## Licence

MIT
