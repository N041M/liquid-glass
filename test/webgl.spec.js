import { test, expect } from '@playwright/test';

// Fails with the reason when the browser has no usable WebGL, instead of every other test failing on a null canvas.
test('WebGL is available and the lens shader builds', async ({ page }, testInfo) => {
  await page.addInitScript({ path: 'test/init.js' });
  await page.goto('/test/card.html');
  await page.waitForFunction(() => window.ready);
  const result = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl');
    if (!gl) return { gl: false };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const program = LG.lensProgram(gl, 'vec4 picture(vec2 p) { return vec4(p / u_size, 0.0, 1.0); }', 'void main() { gl_FragColor = picture(v_pixel); }');
    return {
      gl: true,
      version: gl.getParameter(gl.VERSION),
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      highp: gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision,
      program: Boolean(program),
      shaderLogs: window.shaderLogs,
    };
  });
  console.log(`${testInfo.project.name}: ${JSON.stringify(result)}`);
  expect(result.gl).toBe(true);
  expect(result.program, JSON.stringify(result.shaderLogs)).toBe(true);
});
