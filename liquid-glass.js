// Liquid glass. Bends the picture behind a rounded glass element at its rim and splits it
// into red, green and blue. Usage is in README.md.

// GLSL reads a number without a decimal point as an int, which cannot multiply a float.
const float = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

// Maps the canvas onto a triangle that covers it and passes the pixel position on.
const vertexSource = `
  attribute vec2 a_corner;
  uniform vec2 u_size;
  varying vec2 v_pixel;
  void main() {
    v_pixel = vec2(a_corner.x * 0.5 + 0.5, 0.5 - a_corner.y * 0.5) * u_size;
    gl_Position = vec4(a_corner, 0.0, 1.0);
  }`;

// Returns the fragment shader. bend scales the pull, and aberration scales how much further
// green and blue reach than red.
function fragmentSource(pictureSource, mainSource, { aberration, bend }) {
  const pullScale = float(1.2 * bend);
  const greenScale = float(1 + 0.2 * aberration);
  const blueScale = float(1 + 0.4 * aberration);

  // The colour split is wide enough to survive a 14 px backdrop blur on the glass element.
  return `
    precision highp float;
    uniform vec2 u_size;
    uniform float u_scale;
    varying vec2 v_pixel;
    ${pictureSource}

    vec4 frosted(vec2 p, float amount) {
      vec4 sum = picture(p);
      float r = 5.0 * u_scale;
      for (int k = 0; k < 8; k++) {
        float a = float(k) * 0.785398;
        vec2 d = vec2(cos(a), sin(a));
        sum += picture(p + d * r) + picture(p + d * r * 2.0) * 0.5;
      }
      return mix(picture(p), sum / 13.0, amount);
    }

    // Returns the corner radius at p. radii holds the top left, top right, bottom right and
    // bottom left radii, which are blended across the box so the rim stays smooth.
    float cornerAt(vec2 p, vec2 centre, vec2 halfSize, vec4 radii) {
      if (radii.x == radii.y && radii.y == radii.z && radii.z == radii.w) return radii.x;
      vec2 t = clamp((p - centre) / halfSize * 0.5 + 0.5, 0.0, 1.0);
      return mix(mix(radii.x, radii.y, t.x), mix(radii.w, radii.z, t.x), t.y);
    }

    // Returns how far p lies inside the box's edge. The value is negative outside the box.
    float rimDepth(vec2 p, vec2 centre, vec2 halfSize, float rad) {
      vec2 q = abs(p - centre) - (halfSize - rad);
      return -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad);
    }

    float rimWidth(float rad) {
      return clamp(rad * 0.95, 8.0 * u_scale, 30.0 * u_scale);
    }

    // Returns the unit vector at p that points out of the box.
    vec2 rimNormal(vec2 p, vec2 centre, vec2 halfSize, float rad) {
      vec2 q = abs(p - centre) - (halfSize - rad);
      vec2 n = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
      return n * sign(p - centre + 0.0001);
    }

    // Returns the offset that pulls the picture inwards at p. bent() uses it for red and
    // scales it for green and blue.
    vec2 rimPull(vec2 p, vec2 centre, vec2 halfSize, float rad, float inside) {
      vec2 n = rimNormal(p, centre, halfSize, rad);
      float rim = rimWidth(rad);
      return -n * pow(1.0 - inside / rim, 2.0) * rim * ${pullScale};
    }

    // Returns the picture at p, which lies inside the rim. frost runs from 0 to 1 and sets
    // how much the picture nearest the edge is blurred.
    vec4 bent(vec2 p, vec2 centre, vec2 halfSize, float rad, float inside, float frost) {
      vec2 pull = rimPull(p, centre, halfSize, rad, inside);
      float m = pow(1.0 - inside / rimWidth(rad), 2.0);
      float f = min(1.0, m * 2.0) * frost;
      vec4 r = frosted(p + pull, f),
           g = frosted(p + pull * ${greenScale}, f),
           b = frosted(p + pull * ${blueScale}, f);
      return vec4(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0);
    }

    ${mainSource}`;
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

// Builds the WebGL program that glassOverPicture() and glassRim() draw with. It covers the
// whole canvas and reads from one texture.
// pictureSource is GLSL that declares its own uniforms and defines vec4 picture(vec2 p), the
// colour at canvas pixel p. mainSource is GLSL for main(), which can call cornerAt(),
// rimDepth(), rimWidth(), rimNormal(), rimPull() and bent().
// aberration scales how far green and blue are pulled past red, and bend scales the pull
// itself. Both are 1 for the standard look and are compiled into the shader.
// The caller sets u_size to the canvas size and u_scale to canvas pixels per CSS pixel.
// Returns the program, in use and with its texture bound, or null if a shader does not
// compile or link.
export function lensProgram(gl, pictureSource, mainSource, { aberration = 1, bend = 1 } = {}) {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource(pictureSource, mainSource, { aberration, bend }));
  if (!vertex || !fragment) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a_corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return program;
}

// Removes the canvas and frees its WebGL context. Browsers allow only a few live contexts.
function dispose(canvas, gl) {
  canvas.remove();
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}

// Returns the top left, top right, bottom right and bottom left radius of el in CSS pixels. A
// radius with two values counts as its first.
function cornerRadii(el, width) {
  const style = getComputedStyle(el);
  return [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
    .map((value) => parseFloat(value) * (value.includes('%') ? width / 100 : 1));
}

// Adds the class the caller named to elements that get no glass because WebGL is missing.
function markFallback(elements, name) {
  if (name) for (const el of elements) el.classList.add(name);
}

// Draws source over area and bends it under the rim of each element in glass.
// Returns the canvas, or null without WebGL. The canvas goes into the page right after source
// once it has drawn a frame without an error, so until then source stays in view.
// Aborting signal stops the drawing, removes the canvas and frees its WebGL context.
// specular adds a highlight along the rim that is lit from the top left, and pointer turns the
// light towards the pointer. shadow darkens the picture just outside each element. All three
// are 0 or off by default. fallback names a class that elements get without WebGL.
export function glassOverPicture({ area, source, glass, aberration = 1, bend = 1, frost = 1, specular = 0, shadow = 0, pointer = false, brightness = 1, contrast = 1, pixelRatio = Math.min(devicePixelRatio, 2), signal, fallback }) {
  const pictureSource = `
    uniform sampler2D u_picture;
    uniform vec2 u_cover;
    vec4 picture(vec2 p) {
      vec3 c = texture2D(u_picture, (p / u_size - 0.5) * u_cover + 0.5).rgb * ${float(brightness)};
      return vec4(clamp((c - 0.5) * ${float(contrast)} + 0.5, 0.0, 1.0), 1.0);
    }`;

  // The first element that contains a pixel decides it. A pixel in that element's clear
  // middle is not bent by the elements listed after it.
  const lit = specular > 0;
  const mainSource = `
    uniform vec4 u_box[${glass.length}];
    uniform vec4 u_radius[${glass.length}];
    ${lit ? `uniform vec2 u_light[${glass.length}];` : ''}
    void main() {
      vec2 p = v_pixel;
      ${shadow > 0 ? 'float shade = 0.0;' : ''}
      for (int i = 0; i < ${glass.length}; i++) {
        if (u_box[i].z <= 0.0) continue;
        float rad = cornerAt(p, u_box[i].xy, u_box[i].zw, u_radius[i]);
        float inside = rimDepth(p, u_box[i].xy, u_box[i].zw, rad);
        if (inside < 0.0) {
          ${shadow > 0 ? `shade = max(shade, ${float(shadow)} * exp(inside / (0.8 * rimWidth(rad))));` : ''}
          continue;
        }
        if (inside >= rimWidth(rad)) {
          ${shadow > 0 ? 'shade = 0.0;' : ''}
          break;
        }
        gl_FragColor = bent(p, u_box[i].xy, u_box[i].zw, rad, inside, ${float(frost)});
        ${lit ? `gl_FragColor.rgb += ${float(specular)} * pow(1.0 - inside / rimWidth(rad), 3.0) * max(dot(rimNormal(p, u_box[i].xy, u_box[i].zw, rad), u_light[i]), 0.0);` : ''}
        return;
      }
      gl_FragColor = picture(p);
      ${shadow > 0 ? 'gl_FragColor.rgb *= 1.0 - shade;' : ''}
    }`;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  const program = gl && lensProgram(gl, pictureSource, mainSource, { aberration, bend });
  if (!program) {
    markFallback(glass, fallback);
    return null;
  }
  const at = (name) => gl.getUniformLocation(program, name);
  const uSize = at('u_size'), uCover = at('u_cover'), uScale = at('u_scale'), uBox = at('u_box'), uRadius = at('u_radius'), uLight = at('u_light');

  const video = source instanceof HTMLVideoElement ? source : null;
  const poster = video && video.poster ? Object.assign(new Image(), { src: video.poster }) : null;
  function readySource() {
    if (video) return video.readyState >= 2 ? video : poster && poster.naturalWidth ? poster : null;
    return source.naturalWidth === 0 ? null : source;
  }

  // The light points from the top left unless pointer is set and the pointer has moved.
  let pointerAt = null;
  if (pointer && lit) addEventListener('pointermove', (event) => { pointerAt = [event.clientX, event.clientY]; }, { passive: true, signal });

  // Returns each glass element's box as centre then half size in canvas pixels, its four corner
  // radii and the direction its highlight faces. An element that is not over area gets an
  // empty box.
  function measureGlass(areaBox) {
    const boxes = [], radii = [], lights = [];
    for (const el of glass) {
      const b = el.getBoundingClientRect();
      const over = b.width && b.bottom > areaBox.top && b.top < areaBox.bottom;
      if (over) {
        boxes.push(
          (b.left - areaBox.left + b.width / 2) * pixelRatio,
          (b.top - areaBox.top + b.height / 2) * pixelRatio,
          b.width / 2 * pixelRatio,
          b.height / 2 * pixelRatio,
        );
      } else {
        boxes.push(0, 0, 0, 0);
      }
      radii.push(...cornerRadii(el, b.width).map((radius) => Math.min(radius, b.width / 2, b.height / 2) * pixelRatio));
      const dx = pointerAt ? pointerAt[0] - (b.left + b.width / 2) : -1, dy = pointerAt ? pointerAt[1] - (b.top + b.height / 2) : -1;
      const length = Math.hypot(dx, dy) || 1;
      lights.push(dx / length, dy / length);
    }
    return { boxes, radii, lights };
  }

  // A video frame is drawn once, unless the glass over it moves. Browsers without
  // requestVideoFrameCallback do not say when a new frame arrives, so there every screen
  // refresh counts as a new frame. A canvas source does not say when it changes either, so it
  // is drawn on every refresh.
  let newFrame = true;
  if (video && 'requestVideoFrameCallback' in video) {
    const onFrame = () => {
      newFrame = true;
      if (!signal?.aborted) video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  }
  let shown = null, drawn = '';

  function draw() {
    const pic = readySource();
    if (!pic) return;
    const w = area.clientWidth, h = area.clientHeight;

    const { boxes, radii, lights } = measureGlass(area.getBoundingClientRect());
    const layout = [w, h, ...boxes, ...radii, ...lights].join();
    const changed = pic === video ? newFrame : pic instanceof HTMLCanvasElement;
    if (pic === shown && layout === drawn && !changed) return;
    shown = pic;
    drawn = layout;
    if (pic === video) newFrame = !('requestVideoFrameCallback' in video);

    if (canvas.width !== Math.round(w * pixelRatio) || canvas.height !== Math.round(h * pixelRatio)) {
      canvas.width = Math.round(w * pixelRatio);
      canvas.height = Math.round(h * pixelRatio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
    const tw = pic.videoWidth || pic.naturalWidth || pic.width;
    const th = pic.videoHeight || pic.naturalHeight || pic.height;
    const cover = Math.max(w / tw, h / th);
    gl.uniform2f(uSize, canvas.width, canvas.height);
    gl.uniform2f(uCover, w / (tw * cover), h / (th * cover));
    gl.uniform1f(uScale, pixelRatio);
    gl.uniform4fv(uBox, boxes);
    gl.uniform4fv(uRadius, radii);
    if (lit) gl.uniform2fv(uLight, lights);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.isConnected && gl.getError() === gl.NO_ERROR) source.after(canvas);
  }

  let inView = false;
  function frame() {
    if (!inView) return;
    draw();
    requestAnimationFrame(frame);
  }

  // The canvas takes the z-index of source, so it sits directly over it.
  canvas.style.cssText = `position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: ${getComputedStyle(source).zIndex}`;
  canvas.setAttribute('aria-hidden', 'true');
  const observer = new IntersectionObserver(([entry]) => {
    const start = !inView && entry.isIntersecting;
    inView = entry.isIntersecting;
    if (start) frame();
  });
  observer.observe(area);
  signal?.addEventListener('abort', () => {
    observer.disconnect();
    inView = false;
    dispose(canvas, gl);
  }, { once: true });
  return canvas;
}

// Bends page content under the rim of a fixed element. A page cannot be read into WebGL, so
// paint(ctx, band) redraws what lies under the element on a 2D canvas, in page coordinates.
// Returns { canvas, draw }, or null without WebGL. Aborting signal removes the listeners, the
// canvas and its WebGL context. fallback names a class that element gets without WebGL.
export function glassRim({ element, paint, aberration = 1, bend = 1, pixelRatio = Math.min(devicePixelRatio, 2), signal, fallback }) {
  const pictureSource = `
    uniform sampler2D u_band;
    uniform vec2 u_bandSize;
    uniform float u_pad;
    vec4 picture(vec2 p) {
      return texture2D(u_band, (p + vec2(0.0, u_pad)) / u_bandSize);
    }`;

  // The output is transparent except where green and blue differ from the unsplit picture,
  // so the real page shows through everywhere else. It fades out towards the middle of the
  // element.
  const mainSource = `
    uniform vec4 u_radius;
    void main() {
      vec2 p = v_pixel;
      vec2 halfSize = u_size * 0.5;
      float rad = cornerAt(p, halfSize, halfSize, u_radius);
      float inside = rimDepth(p, halfSize, halfSize, rad);
      float rim = rimWidth(rad);
      if (inside < 0.0 || inside >= rim) {
        gl_FragColor = vec4(0.0);
        return;
      }
      vec4 c = bent(p, halfSize, halfSize, rad, inside, 0.0);
      vec4 plain = picture(p + rimPull(p, halfSize, halfSize, rad, inside));
      float split = max(abs(c.g - plain.g), abs(c.b - plain.b));
      gl_FragColor = c * min(1.0, split * 4.0) * (1.0 - smoothstep(rim * 0.5, rim, inside));
    }`;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  const program = gl && lensProgram(gl, pictureSource, mainSource, { aberration, bend });
  if (!program) {
    markFallback([element], fallback);
    return null;
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const at = (name) => gl.getUniformLocation(program, name);
  const uSize = at('u_size'), uScale = at('u_scale'), uBandSize = at('u_bandSize'), uPad = at('u_pad'), uRadius = at('u_radius');

  // The band reaches this far above and below the element, so the rim can pull in what lies
  // just outside it. It grows with the longest pull, which is blue's. It is 48 px at the
  // defaults, where blue's factor is 1.4.
  const longestPull = bend * (1 + 0.4 * aberration);
  const pad = Math.ceil(48 * Math.max(1, longestPull / 1.4));
  const band = document.createElement('canvas');
  const ctx = band.getContext('2d');

  function draw() {
    if (signal?.aborted) return;
    const r = element.getBoundingClientRect();
    const w = Math.round(r.width * pixelRatio), h = Math.round(r.height * pixelRatio);
    const bandHeight = Math.round((r.height + pad * 2) * pixelRatio);
    if (band.width !== w || band.height !== bandHeight) {
      band.width = w;
      band.height = bandHeight;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, bandHeight);
    const left = r.left + scrollX, top = r.top - pad + scrollY;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, -left * pixelRatio, -top * pixelRatio);
    if (paint(ctx, { left, top, right: left + r.width, bottom: r.bottom + pad + scrollY }) === false) {
      canvas.style.opacity = 0;
      return;
    }
    canvas.style.opacity = 1;

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    Object.assign(canvas.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, band);
    gl.uniform2f(uSize, w, h);
    gl.uniform2f(uBandSize, band.width, band.height);
    gl.uniform1f(uPad, pad * pixelRatio);
    gl.uniform1f(uScale, pixelRatio);
    gl.uniform4f(uRadius, ...cornerRadii(element, r.width).map((radius) => Math.min(radius * pixelRatio, w / 2, h / 2)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // The canvas comes before element with the same z-index, so it is painted right behind it
  // and a backdrop blur on element covers it.
  canvas.style.cssText = `position: fixed; pointer-events: none; z-index: ${getComputedStyle(element).zIndex}`;
  canvas.setAttribute('aria-hidden', 'true');
  element.before(canvas);
  addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true, signal });
  addEventListener('resize', draw, { signal });
  element.addEventListener('transitionend', draw, { signal });
  // The observer also reports once when it starts, which makes the first drawing.
  const observer = new ResizeObserver(draw);
  observer.observe(element);
  signal?.addEventListener('abort', () => {
    observer.disconnect();
    dispose(canvas, gl);
  }, { once: true });
  return { canvas, draw };
}
