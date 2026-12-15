/**
 * Words for a viewer that could not start.
 *
 * The common cause is not a bug: the computer has no usable graphics card (a
 * cloud machine, a VM, a remote desktop), and current Chromium and Electron
 * builds then refuse WebGL instead of falling back to their software
 * rasterizer. three reports that as "Error creating WebGL context", which
 * tells the person nothing about what to do. VS Code 1.150 on such a Linux
 * machine starts the viewer once it is launched with the switch named here.
 */
const NO_WEBGL = /webgl/i;

export function describeStartupFailure(error: unknown, inVsCode: boolean): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (!NO_WEBGL.test(detail)) {
    return `Failed to initialize 3D Visualizer: ${detail}`;
  }
  const remedy = inVsCode
    ? 'Start VS Code with "code --enable-unsafe-swiftshader" to draw in software instead. ' +
      'If the computer has a graphics card, check that hardware acceleration is not disabled.'
    : 'Turn on hardware acceleration in the browser settings, or start the browser with ' +
      '"--enable-unsafe-swiftshader" to draw in software instead.';
  return (
    'The 3D viewer needs WebGL, and this computer does not provide it. That usually means ' +
    `there is no usable graphics card (a cloud machine, VM or remote desktop). ${remedy} (${detail})`
  );
}
