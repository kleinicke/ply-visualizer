/**
 * Webpack plugin for the standalone build: renders WelcomeMessage.svelte with
 * svelte/server into dist/index.html, so the website's largest paint arrives
 * with the HTML instead of after bundle.js has downloaded and run.
 * welcomeMessageMount.ts replaces the static copy with the live component.
 *
 * The VS Code extension reads engine/index.html itself and never sees this.
 * The markup ends in WELCOME_END so hosts can strip it as a whole
 * (jetbrains/scripts/prepare-viewers.mjs).
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const WELCOME_END = '<!--/welcome-message-mount-->';
const engine = path.resolve(__dirname, '..');

async function renderWelcome(scratch) {
  const { compile, compileModule } = await import('svelte/compiler');
  const { render } = await import('svelte/server');
  const write = (relative, code) => {
    const file = path.join(scratch, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, code);
    return file;
  };
  const state = 'src/state/ui.svelte.js';
  // Written as .mjs: the engine package is CommonJS, so a .js file of ESM
  // makes Node warn and reparse it.
  const stateModule = write(
    `${state.slice(0, -3)}.mjs`,
    compileModule(fs.readFileSync(path.join(engine, state), 'utf8'), {
      filename: state,
      generate: 'server',
    }).js.code
  );
  const component = 'src/components/WelcomeMessage.svelte';
  const compiled = compile(fs.readFileSync(path.join(engine, component), 'utf8'), {
    filename: component,
    generate: 'server',
    css: 'external',
    dev: false,
  }).js.code.replace(/(['"])\.\.\/state\/ui\.svelte\1/, "'../state/ui.svelte.mjs'");
  const entry = write(`${component}.mjs`, compiled);
  // The page shows the welcome until a file arrives; the server copy of the
  // state starts hidden like the client's, so open it for this render.
  const { uiState } = await import(pathToFileURL(stateModule).href);
  uiState.showWelcomeMessage = true;
  const { default: WelcomeMessage } = await import(pathToFileURL(entry).href);
  const noop = () => Promise.resolve();
  return render(WelcomeMessage, {
    props: { onAddCloud() {}, onLoadGuidedExample: noop, onLoadBasicExample: noop },
  }).body;
}

class PrerenderWelcomePlugin {
  apply(compiler) {
    // Derived configs (MCP app, Python local session) reuse these plugins but
    // build other entries and pages; only the standalone viewer gets this.
    if (!JSON.stringify(compiler.options.entry).includes('src/main.ts')) {
      return;
    }
    compiler.hooks.afterEmit.tapPromise('PrerenderWelcomePlugin', async compilation => {
      const outputPath = compilation.outputOptions.path;
      const index = path.join(outputPath, 'index.html');
      const html = fs.readFileSync(index, 'utf8');
      const mount = '<div id="welcome-message-mount"></div>';
      if (!html.includes(mount)) {
        throw new Error('PrerenderWelcomePlugin: welcome mount not found in index.html');
      }
      // Inside the engine so the compiled modules resolve svelte from node_modules.
      const scratch = fs.mkdtempSync(path.join(engine, '.prerender-'));
      try {
        const body = await renderWelcome(scratch);
        fs.writeFileSync(
          index,
          html.replace(
            mount,
            `<div id="welcome-message-mount" data-prerendered>${body}${WELCOME_END}</div>`
          )
        );
      } finally {
        fs.rmSync(scratch, { recursive: true, force: true });
      }
    });
  }
}

module.exports = { PrerenderWelcomePlugin, WELCOME_END };
