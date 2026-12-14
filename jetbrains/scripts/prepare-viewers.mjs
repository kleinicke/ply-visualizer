import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(root, '..');
const output = path.join(root, 'build/engine-web');
const destination = path.join(root, 'build/viewer-resources/viewers/ply');
const build = spawnSync('npm', ['run', 'build', '--workspace=engine', '--', '--output-path', output], { cwd: repo, stdio: 'inherit' });
if (build.status !== 0) throw new Error('3D engine build failed');
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
// The plugin ships only what an IDE editor loads. Source maps were half the
// copied bytes (about 19 MB), and the rest is website furniture: examples are
// reachable only from the welcome screen, which IDE hosts never show.
const websiteOnly = new Set(['examples', 'guide.html', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'apple-touch-icon.png']);
await cp(output, destination, {
  recursive: true,
  filter: source => {
    const relative = path.relative(output, source);
    return !relative.endsWith('.map') && !websiteOnly.has(relative.split(path.sep)[0]);
  },
});
const index = path.join(destination, 'index.html');
let html = await readFile(index, 'utf8');
html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, script => /plausible|analytics\.re4vive/.test(script) ? '' : script);
html = html.replace(/<link\b[^>]*rel="(?:manifest|canonical)"[^>]*>/gi, '');
html = html.replace(/<div class="bottom-right-nav">[\s\S]*?<\/div>/, '');
// The standalone build prerenders the welcome inside the mount (see
// engine/scripts/prerender-welcome.cjs); drop the mount with its contents.
html = html.replace(/<div id="welcome-message-mount"[^>]*>(?:[\s\S]*?<!--\/welcome-message-mount-->)?<\/div>/, '');
html = html.replace('</body>', '<script src="../bridge.js" defer></script></body>');
await writeFile(index, html);
await import('./collect-notices.mjs');
console.log('Bundled the local 3D engine for JetBrains; no TIFF repository required.');
