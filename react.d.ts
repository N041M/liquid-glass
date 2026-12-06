import type { RefObject } from 'react';
import type { GlassOverPictureOptions, GlassRimOptions } from './liquid-glass.js';

type ElementRef = RefObject<HTMLElement | null>;

export function useGlassOverPicture(options: Omit<GlassOverPictureOptions, 'area' | 'source' | 'glass' | 'signal'> & {
  area: ElementRef;
  source: RefObject<HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null>;
  glass: ElementRef[];
}): void;

/** Returns a function that draws the rim again. */
export function useGlassRim(options: Omit<GlassRimOptions, 'element' | 'signal'> & { element: ElementRef }): () => void;
