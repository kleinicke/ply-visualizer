/**
 * Minifies emitted CSS with Lightning CSS.
 *
 * Webpack's production mode minifies JavaScript only, so bundle.css (the
 * Svelte component styles) shipped as written, including an inline data-URL
 * source map per component: 135 KB of its 155 KB. It is render-blocking on the
 * website and in the VS Code webview, so its size is on the first-paint path.
 * No browser targets are given: syntax is left as written, only whitespace,
 * comments and redundant values are removed. The incoming source map is
 * composed through, so the emitted .map still points at the components.
 */
const { transform } = require('lightningcss');

const INLINE_SOURCE_MAP = /\/\*# sourceMappingURL=data:[^*]*\*\//g;

class MinifyCssPlugin {
  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;
    compiler.hooks.thisCompilation.tap('MinifyCssPlugin', compilation => {
      compilation.hooks.processAssets.tap(
        { name: 'MinifyCssPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE },
        assets => {
          if (compiler.options.mode !== 'production') {
            return;
          }
          for (const name of Object.keys(assets)) {
            if (!name.endsWith('.css')) {
              continue;
            }
            const { source, map: inputMap } = assets[name].sourceAndMap();
            const { code, map } = transform({
              filename: name,
              // Each component's inline map sits alone on its own line. Blank
              // it (keeping the line) so the webpack map still lines up and
              // Lightning CSS composes against that map, not the stale inline one.
              code: Buffer.from(source.toString().replace(INLINE_SOURCE_MAP, '')),
              minify: true,
              sourceMap: Boolean(inputMap),
              inputSourceMap: inputMap ? JSON.stringify(inputMap) : undefined,
            });
            const css = code.toString();
            compilation.updateAsset(
              name,
              map
                ? new sources.SourceMapSource(css, name, map.toString())
                : new sources.RawSource(css)
            );
          }
        }
      );
    });
  }
}

module.exports = { MinifyCssPlugin };
