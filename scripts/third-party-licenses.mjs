// Writes THIRD_PARTY_LICENSES.txt: the license text of every npm package and
// Rust crate that ends up in the packaged extension. Run it after changing a
// dependency: npm run licenses
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { npm, npmFolders, manifests, own, modified } = JSON.parse(
  readFileSync(path.join(root, 'scripts/third-party-licenses.json'), 'utf8')
);

/** Name, license identifier, source and license files of each component. */
const components = new Map();

function addComponent(name, version, license, source, directory) {
  const id = `${name} ${version}`;
  if (components.has(id)) return;
  const files = readdirSync(directory)
    .filter(file => /^(un)?(licen[cs]e|copying|copyright|notice)([.\-_]|$)/i.test(file))
    .sort();
  const texts = files.map(file => readFileSync(path.join(directory, file), 'utf8').trim());
  // The LERC packages declare the dual licence but publish no licence file.
  // Include the standard Apache text already vendored in this checkout.
  if (
    !texts.length &&
    (name === 'lerc-reader' || name === 'lerc-core') &&
    license === 'MIT OR Apache-2.0'
  ) {
    texts.push(
      readFileSync(path.join(root, 'crates/hayro-jpeg2000/LICENSE-APACHE'), 'utf8').trim()
    );
  }
  components.set(id, { id, license, source, texts });
}

function addNpm(name, from) {
  const directory = [...from, ...npmFolders.map(folder => path.join(root, folder))]
    .map(folder => path.join(folder, 'node_modules', name))
    .find(folder => existsSync(path.join(folder, 'package.json')));
  if (!directory) throw new Error(`${name} is not installed; run npm ci first`);
  const manifest = JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const source = manifest.repository?.url ?? manifest.repository ?? manifest.homepage;
  addComponent(manifest.name, manifest.version, manifest.license, source, directory);
}

function cargo(...args) {
  const result = spawnSync('cargo', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr || String(result.error));
  return result.stdout;
}

for (const name of npm) addNpm(name, []);
for (const { manifest, features = [] } of manifests) {
  const shared = ['--locked', '--manifest-path', manifest, '--features', features.join(',')];
  // Only what is compiled into the WebAssembly: no build tools, no macros.
  const tree = cargo(
    'tree',
    ...shared,
    '--target=wasm32-unknown-unknown',
    '--edges=normal,no-proc-macro',
    '--prefix=none',
    '--format={p}'
  );
  const used = new Set(
    tree
      .split('\n')
      .filter(Boolean)
      .map(line => line.split(' ').slice(0, 2).join(' '))
  );
  const metadata = JSON.parse(cargo('metadata', '--format-version=1', ...shared));
  for (const crate of metadata.packages) {
    if (!used.has(`${crate.name} v${crate.version}`) || own.includes(crate.name)) continue;
    addComponent(
      crate.name,
      crate.version,
      crate.license,
      crate.repository ?? crate.homepage,
      path.dirname(crate.manifest_path)
    );
  }
}

const rule = '='.repeat(78);
const sorted = [...components.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
const sections = [
  'Licenses of the software included in this extension.\n' +
    'Written by scripts/third-party-licenses.mjs; do not edit by hand.',
];
// Many crates carry the same text, so each text appears once.
const byText = new Map();
for (const component of sorted) {
  for (const text of component.texts) {
    const key = text.replace(/\s+/g, ' ');
    if (!byText.has(key)) byText.set(key, { text, users: [] });
    byText.get(key).users.push(component.id);
  }
}
const describe = ({ id, license, source, texts }) =>
  `${id}\n  License: ${license ?? 'see its text'}\n  Source: ${source ?? 'not stated'}` +
  (modified[id.split(' ')[0]]
    ? `\n  Changed for this extension: ${modified[id.split(' ')[0]]}`
    : '') +
  (texts.length ? '' : '\n  Its published package contains no license text.');
sections.push(['Components', '', ...sorted.map(describe)].join('\n'));
for (const { text, users } of byText.values()) sections.push(`${users.join('\n')}\n\n${text}`);
writeFileSync(
  path.join(root, 'THIRD_PARTY_LICENSES.txt'),
  sections
    .join(`\n\n${rule}\n\n`)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '') + '\n'
);
const missing = sorted.filter(component => !component.texts.length).map(({ id }) => id);
console.log(`Wrote ${sorted.length} components to THIRD_PARTY_LICENSES.txt.`);
if (missing.length) console.log(`Without a license text: ${missing.join(', ')}`);
