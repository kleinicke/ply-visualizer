/**
 * Webpack plugin for the standalone build: replaces the two render-blocking
 * stylesheet links in dist/index.html (media/style.css and bundle.css) with
 * inline <style> copies.
 *
 * Each link cost a round trip before the first paint. Lighthouse with DevTools
 * throttling (slow 4G) measured the website's first paint at about 1.4 s
 * linked and 0.75 s inlined. The files stay in dist for hosts that load them
 * by name (packages/python/setup.py checks bundle.css). Every host that serves
 * this page allows inline styles: the website sends no CSP, and the JetBrains,
 * Python and desktop CSPs list 'unsafe-inline' for style-src.
 *
 * The VS Code extension reads engine/index.html itself and never sees this.
 */
const fs = require('node:fs');
const path = require('node:path');
const { transform } = require('lightningcss');

const STYLESHEETS = ['media/style.css', 'bundle.css'];

function inlineStylesheets(html, readStylesheet) {
  for (const href of STYLESHEETS) {
    const link = new RegExp(
      `<link\\s+href="${href.replace(/\./g, '\\.')}"\\s+rel="stylesheet"\\s*/?>`
    );
    if (!link.test(html)) {
      throw new Error(`InlineStylesPlugin: no <link> for ${href} in index.html`);
    }
    const css = readStylesheet(href);
    // Relative url()s would resolve against the page instead of the file.
    const relative = [...css.matchAll(/url\(\s*(["']?)([^)"']*)/g)]
      .map(match => match[2])
      .filter(url => !/^(?:data:|https?:|#)/.test(url));
    if (relative.length) {
      throw new Error(`InlineStylesPlugin: ${href} has relative url()s: ${relative.join(', ')}`);
    }
    if (/<\/style/i.test(css)) {
      throw new Error(`InlineStylesPlugin: ${href} contains </style`);
    }
    html = html.replace(link, () => `<style>${css}</style>`);
  }
  return html;
}

class InlineStylesPlugin {
  apply(compiler) {
    // Derived configs (MCP app, Python local session) build other pages.
    if (!JSON.stringify(compiler.options.entry).includes('src/main.ts')) {
      return;
    }
    compiler.hooks.afterEmit.tap('InlineStylesPlugin', compilation => {
      if (compiler.options.mode !== 'production') {
        return;
      }
      const outputPath = compilation.outputOptions.path;
      const index = path.join(outputPath, 'index.html');
      const html = inlineStylesheets(fs.readFileSync(index, 'utf8'), href => {
        const source = fs.readFileSync(path.join(outputPath, href), 'utf8');
        // bundle.css is already minified (MinifyCssPlugin); media/style.css is
        // copied as written.
        return href === 'bundle.css'
          ? source.replace(/\n?\/\*# sourceMappingURL=[^*]*\*\/\s*$/, '')
          : transform({ filename: href, code: Buffer.from(source), minify: true }).code.toString();
      });
      fs.writeFileSync(index, html);
    });
  }
}

module.exports = { InlineStylesPlugin, inlineStylesheets };
