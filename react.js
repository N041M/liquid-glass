// React hooks for liquid-glass.js. Each hook takes refs to the elements and draws from an
// effect, so nothing runs during server rendering. An option or the number of glass elements
// is compiled into the shader, so changing one rebuilds the canvas.
import { useCallback, useEffect, useRef } from 'react';
import { glassOverPicture, glassRim } from './liquid-glass.js';

// area, source and each entry of glass are refs. The options are those of glassOverPicture().
export function useGlassOverPicture({ area, source, glass, aberration, bend, frost, specular, shadow, pointer, brightness, contrast, pixelRatio, fallback }) {
  useEffect(() => {
    const controller = new AbortController();
    glassOverPicture({
      area: area.current,
      source: source.current,
      glass: glass.map((ref) => ref.current),
      aberration, bend, frost, specular, shadow, pointer, brightness, contrast, pixelRatio, fallback,
      signal: controller.signal,
    });
    return () => controller.abort();
  }, [area, source, glass.length, aberration, bend, frost, specular, shadow, pointer, brightness, contrast, pixelRatio, fallback]);
}

// element is a ref and the other options are those of glassRim(). The latest paint is always
// used, so an inline function does not rebuild the rim. Returns a function that draws the rim
// again, for when what paint draws has changed.
export function useGlassRim({ element, paint, aberration, bend, pixelRatio, fallback }) {
  const latestPaint = useRef(paint);
  useEffect(() => {
    latestPaint.current = paint;
  });

  const rim = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    rim.current = glassRim({
      element: element.current,
      paint: (ctx, band) => latestPaint.current(ctx, band),
      aberration, bend, pixelRatio, fallback,
      signal: controller.signal,
    });
    return () => {
      controller.abort();
      rim.current = null;
    };
  }, [element, aberration, bend, pixelRatio, fallback]);

  return useCallback(() => rim.current?.draw(), []);
}
