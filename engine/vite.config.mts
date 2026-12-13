import { cpSync, createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { defineConfig } from 'vite-plus';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build as viteBuild, type Plugin } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

// Keep the shared HTML shell and webpack/webview worker convention intact.
// Vite's explicit worker URL imports bundle the same entries as classic workers.
function workerUrls(): Plugin {
  let serve = false;
  return {
    configResolved(config) {
      serve = config.command === 'serve';
    },
    name: 'viewer-worker-urls',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.ts') || !code.includes('new WorkerScript(')) return;
      const imports: string[] = [];
      const transformed = code.replace(
        /new WorkerScript\(new URL\((['"])([^'"]+)\1,\s*import\.meta\.url\)\)/g,
        (_match, _quote, path) => {
          if (serve)
            return `new WorkerScript(new URL('/@viewer-workers/${path.split('/').pop()!.replace('.ts', '.js')}', location.origin))`;
          const name = `__viewerWorker${imports.length}`;
          imports.push(`import ${name} from ${JSON.stringify(`${path}?worker&url`)};`);
          return `new WorkerScript(new URL(${name}, import.meta.url))`;
        }
      );
      return { code: `${imports.join('\n')}\n${transformed}`, map: null };
    },
  };
}

const staticFiles = [
  'guide.html',
  'media',
  'examples',
  'manifest.webmanifest',
  'robots.txt',
  'sitemap.xml',
  'src/themes',
];

const browserResolve = {
  dedupe: ['three', 'svelte'],
  alias: [
    {
      find: '#registration-wasm-loader',
      replacement: resolve(root, 'src/registration/wasmLoader.browser.ts'),
    },
    {
      find: /^(\.\/|\.\.\/registration\/)wasmLoader$/,
      replacement: resolve(root, 'src/registration/wasmLoader.browser.ts'),
    },
  ],
};

export default defineConfig({
  root,
  publicDir: false,
  plugins: [
    workerUrls(),
    developmentWorkers(),
    svelte(),
    {
      name: 'viewer-manifest-path',
      // Manifest icon paths are relative to the manifest's original location.
      transformIndexHtml: {
        order: 'post',
        handler: html => ({
          html,
          tags: [
            {
              tag: 'link',
              attrs: { rel: 'manifest', href: 'manifest.webmanifest' },
              injectTo: 'head',
            },
          ],
        }),
      },
    },
    {
      name: 'viewer-shell-and-assets',
      transformIndexHtml: {
        order: 'pre',
        handler: html =>
          html
            .replace(
              /'media\/wasm\/tiff_wasm(?:_bg\.wasm|\.js)'/g,
              path => `new URL(${path}, location.href).href`
            )
            .replace('<link rel="manifest" href="manifest.webmanifest" />', '')
            .replace('<link href="bundle.css" rel="stylesheet" />', '')
            .replace(
              '<script src="bundle.js"></script>',
              '<script type="module" src="/src/main.ts"></script>'
            ),
      },
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (request.url?.split('?')[0] !== '/apple-touch-icon.png') return next();
          response.setHeader('Content-Type', 'image/png');
          createReadStream(resolve(root, '../icon.png')).pipe(response);
        });
      },
      writeBundle() {
        for (const file of staticFiles) {
          cpSync(resolve(root, file), resolve(root, 'dist', file), { recursive: true });
        }
        cpSync(resolve(root, '../icon.png'), resolve(root, 'dist/apple-touch-icon.png'));
      },
    },
  ],
  resolve: browserResolve,
  worker: { format: 'iife', plugins: () => [workerUrls()] },
  build: { outDir: 'dist', sourcemap: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 4096 },
  server: { port: 8081, strictPort: true },
});

// The depth decoder loads classic wasm-bindgen glue with importScripts, so it
// cannot run as Vite's unbundled module worker. Serve bundled classic workers
// in development too; rebuild their graph on source edits, without touching dist.
function developmentWorkers(): Plugin {
  return {
    name: 'viewer-development-workers',
    apply: 'serve',
    async configureServer(server) {
      let files = new Map<string, string | Uint8Array>();
      const rebuild = async () => {
        const next = new Map<string, string | Uint8Array>();
        for (const entry of [
          'depth/depthWorker',
          'depth/depthProjectionWorker',
          'registration/registrationWorker',
        ]) {
          const result = await viteBuild({
            configFile: false,
            root,
            base: '/@viewer-workers/',
            publicDir: false,
            logLevel: 'error',
            plugins: [workerUrls()],
            resolve: browserResolve,
            worker: { format: 'iife', plugins: () => [workerUrls()] },
            build: {
              write: false,
              minify: false,
              copyPublicDir: false,
              lib: {
                entry: resolve(root, `src/${entry}.ts`),
                formats: ['iife'],
                name: 'ViewerWorker',
                fileName: () => `${entry.split('/').pop()}.js`,
              },
            },
          });
          for (const output of Array.isArray(result) ? result : [result]) {
            if (!('output' in output)) continue;
            for (const asset of output.output)
              next.set(
                '/@viewer-workers/' + asset.fileName,
                asset.type === 'chunk' ? asset.code : asset.source
              );
          }
        }
        files = next;
      };
      await rebuild();
      let pending = Promise.resolve();
      const onChange = (file: string) => {
        if (!file.startsWith(resolve(root, 'src')) && !file.includes('/wasm/')) return;
        pending = pending.then(rebuild).catch(error => server.config.logger.error(String(error)));
      };
      server.watcher.on('change', onChange);
      server.httpServer?.once('close', () => server.watcher.off('change', onChange));
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith('/@viewer-workers/')) return next();
        await pending;
        const url = request.url.split('?')[0];
        const content = files.get(url);
        if (content === undefined) {
          response.statusCode = 404;
          response.end();
          return;
        }
        response.setHeader(
          'Content-Type',
          url.endsWith('.wasm') ? 'application/wasm' : 'text/javascript'
        );
        response.end(content);
      });
    },
  };
}
