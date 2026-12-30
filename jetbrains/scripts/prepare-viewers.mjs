import { cp, mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pruneWebsiteOnly } from '../../engine/scripts/prune-website-only.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(root, '..');
const output = path.join(root, 'build/engine-web');
const destination = path.join(root, 'build/viewer-resources/viewers/ply');
const build = spawnSync(
  'npm',
  ['run', 'build', '--workspace=engine', '--', '--output-path', output],
  { cwd: repo, stdio: 'inherit' }
);
if (build.status !== 0) throw new Error('3D engine build failed');
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(output, destination, { recursive: true });
// The plugin ships only what an IDE editor loads (source maps were half the bytes).
await pruneWebsiteOnly(destination);
const index = path.join(destination, 'index.html');
let html = await readFile(index, 'utf8');
html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, script =>
  /plausible|analytics\.re4vive/.test(script) ? '' : script
);
html = html.replace(/<link\b[^>]*rel="(?:manifest|canonical)"[^>]*>/gi, '');
html = html.replace(/<div class="bottom-right-nav">[\s\S]*?<\/div>/, '');
html = html.replace(/<nav class="panel-section site-links"[\s\S]*?<\/nav>/, '');
// The standalone build prerenders the welcome inside the mount (see
// engine/scripts/prerender-welcome.cjs); drop the mount with its contents.
html = html.replace(
  /<div id="welcome-message-mount"[^>]*>(?:[\s\S]*?<!--\/welcome-message-mount-->)?<\/div>/,
  ''
);
html = html.replace('</body>', '<script src="../bridge.js" defer></script></body>');
// The file's transfer starts before the page loads anything else.
// The point-cloud decoder's asset is the one with the crate's bytes.
const decoder = await readFile(
  path.join(repo, 'wasm/pointcloud-parser/pkg-web/pointcloud_parser_bg.wasm')
);
const assets = path.join(destination, 'assets');
let decoderAsset = null;
for (const name of await readdir(assets)) {
  if (name.endsWith('.wasm') && decoder.equals(await readFile(path.join(assets, name)))) {
    decoderAsset = `assets/${name}`;
  }
}
if (!decoderAsset) throw new Error('The point-cloud decoder is missing from the bundle');
const earlySource = (await readFile(path.join(root, 'scripts/early-source.js'), 'utf8')).replace(
  'DECODER_ASSET',
  JSON.stringify(decoderAsset)
);
const storage = await readFile(path.join(root, 'scripts/session-storage.js'), 'utf8');
html = html.replace('<head>', () => `<head>\n    <script>\n${earlySource}\n${storage}</script>`);
await writeFile(index, html);
// License collection needs an offline Cargo cache; format checks skip it.
if (process.env.SKIP_NOTICES !== '1') await import('./collect-notices.mjs');
console.log('Bundled the local 3D engine for JetBrains; no TIFF repository required.');
