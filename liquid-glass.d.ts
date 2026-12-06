export interface LensOptions {
  /** How far green and blue are pulled past red. Default 1. */
  aberration?: number;
  /** How far the rim pulls the picture inwards. Default 1. */
  bend?: number;
}

export interface GlassOverPictureOptions extends LensOptions {
  /** The element the picture fills. It must be positioned. */
  area: HTMLElement;
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement;
  glass: HTMLElement[];
  /** How much the rim blurs the picture nearest the edge, from 0 to 1. Default 1. */
  frost?: number;
  /** How strongly the rim is lit from the top left. Default 0, which draws no highlight. */
  specular?: number;
  /** How much the picture just outside each glass element is darkened. Default 0. */
  shadow?: number;
  /** Turns the highlight towards the pointer. It needs `specular` above 0. Default false. */
  pointer?: boolean;
  brightness?: number;
  contrast?: number;
  /** Canvas pixels per CSS pixel. Default `Math.min(devicePixelRatio, 2)`. */
  pixelRatio?: number;
  /** Aborting it stops the drawing, removes the canvas and frees its WebGL context. */
  signal?: AbortSignal;
  /** A class name that the glass elements get when WebGL is missing. */
  fallback?: string;
}

/** Returns the canvas, or null without WebGL. */
export function glassOverPicture(options: GlassOverPictureOptions): HTMLCanvasElement | null;

export interface Band {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface GlassRimOptions extends LensOptions {
  /** A fixed glass bar or panel. */
  element: HTMLElement;
  /** Draws what lies under the element, in page coordinates. Returning false hides the rim. */
  paint: (ctx: CanvasRenderingContext2D, band: Band) => boolean | void;
  pixelRatio?: number;
  /** Aborting it removes the listeners and the canvas and frees its WebGL context. */
  signal?: AbortSignal;
  /** A class name that the element gets when WebGL is missing. */
  fallback?: string;
}

/** Returns the canvas and a function that draws the rim again, or null without WebGL. */
export function glassRim(options: GlassRimOptions): { canvas: HTMLCanvasElement; draw: () => void } | null;

/** Returns the program, in use and with its texture bound, or null if a shader does not compile or link. */
export function lensProgram(gl: WebGLRenderingContext, pictureSource: string, mainSource: string, options?: LensOptions): WebGLProgram | null;
