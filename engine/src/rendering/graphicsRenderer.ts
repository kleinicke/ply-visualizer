/** The WebGL renderer string, e.g. to tell SwiftShader from a real GPU. */
export function describeGraphicsRenderer(
  gl: WebGLRenderingContext | WebGL2RenderingContext
): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/**
 * True when shaders run on the CPU: Chromium's SwiftShader and Mesa's
 * llvmpipe, which stand in for a graphics card on cloud machines, VMs and
 * remote desktops.
 */
export function isSoftwareRasterizer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return /swiftshader|llvmpipe|softpipe/i.test(describeGraphicsRenderer(gl));
}
