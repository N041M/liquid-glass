// Runs before each page's own scripts. It keeps WebGL drawings readable, counts draws per
// canvas and adds the helpers the tests call in the page.
(() => {
  const getContext = HTMLCanvasElement.prototype.getContext;
  // Counts the WebGL contexts that were created, not the calls that ask for an existing one.
  const seen = new WeakSet();
  window.contexts = 0;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    if (type === 'webgl' && !seen.has(this)) {
      seen.add(this);
      window.contexts++;
    }
    return getContext.call(this, type, type === 'webgl' ? { ...options, preserveDrawingBuffer: true } : options);
  };

  // Counts observers that were disconnected, which no drawing shows.
  window.disconnected = 0;
  for (const Observer of [IntersectionObserver, ResizeObserver]) {
    const disconnect = Observer.prototype.disconnect;
    Observer.prototype.disconnect = function () {
      window.disconnected++;
      return disconnect.call(this);
    };
  }

  // Keeps the compile and link logs, which the module does not report.
  window.shaderLogs = [];
  const compileShader = WebGLRenderingContext.prototype.compileShader;
  WebGLRenderingContext.prototype.compileShader = function (shader) {
    compileShader.call(this, shader);
    if (!this.getShaderParameter(shader, this.COMPILE_STATUS)) window.shaderLogs.push(`compile: ${this.getShaderInfoLog(shader)}`);
  };
  const linkProgram = WebGLRenderingContext.prototype.linkProgram;
  WebGLRenderingContext.prototype.linkProgram = function (program) {
    linkProgram.call(this, program);
    if (!this.getProgramParameter(program, this.LINK_STATUS)) window.shaderLogs.push(`link: ${this.getProgramInfoLog(program)}`);
  };

  const draws = new WeakMap();
  const drawArrays = WebGLRenderingContext.prototype.drawArrays;
  WebGLRenderingContext.prototype.drawArrays = function (...args) {
    draws.set(this.canvas, (draws.get(this.canvas) ?? 0) + 1);
    return drawArrays.apply(this, args);
  };

  const read = (canvas) => {
    const gl = canvas.getContext('webgl');
    const data = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return data;
  };
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  window.T = {
    sleep,
    frames: (n) => new Promise((resolve) => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : resolve()); step(); }),
    // Waits until the lens canvas has drawn and been put into the page.
    async connected(canvas) {
      for (let i = 0; i < 100 && !canvas.isConnected; i++) await sleep(20);
      return canvas.isConnected;
    },
    draws: (canvases) => canvases.reduce((sum, canvas) => sum + (draws.get(canvas) ?? 0), 0),
    pixels: read,
    differing(a, b) {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++;
      return n;
    },
    drawn(data) {
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] | data[i + 1] | data[i + 2] | data[i + 3]) n++;
      return n;
    },
    coloured(data) {
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 40) n++;
      return n;
    },
    lens: () => [...document.querySelectorAll('canvas[aria-hidden]')],
  };
})();
