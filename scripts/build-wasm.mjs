import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, rmSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const wasmPack = process.env.WASM_PACK || 'wasm-pack';
// Keep absolute build and home directories out of Rust panic locations.
// Encoded arguments preserve paths containing spaces.
const sysroot = execFileSync('rustc', ['--print', 'sysroot'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
const cargoHome = process.env.CARGO_HOME || join(homedir(), '.cargo');
const flags = [
  '-C',
  'target-feature=+simd128',
  `--remap-path-prefix=${resolve(root)}=/viewer`,
  `--remap-path-prefix=${cargoHome}=/cargo`,
  `--remap-path-prefix=${sysroot}=/rust`,
].join('\x1f');
for (const [crate, target, outDir] of [
  ['pointcloud-parser', 'nodejs', 'pkg'],
  ['pointcloud-parser', 'web', 'pkg-web'],
  ['tiff-decoder', 'no-modules', 'pkg-nomodules'],
]) {
  const result = spawnSync(
    wasmPack,
    ['build', '--target', target, '--release', '--out-dir', outDir, '--locked'],
    {
      cwd: `${root}/wasm/${crate}`,
      stdio: 'inherit',
      // WebAssembly SIMD is available in every supported VS Code, browser and
      // Node runtime. It speeds up the image decoder (about 10% on TIFF/PNG
      // depth images) and the LAZ decoder (wasm/laz), with identical output.
      env: { ...process.env, CARGO_ENCODED_RUSTFLAGS: flags },
    }
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  rmSync(`${root}/wasm/${crate}/${outDir}/.gitignore`, { force: true });
}
for (const file of ['tiff_wasm.js', 'tiff_wasm_bg.wasm']) {
  copyFileSync(
    `${root}/wasm/tiff-decoder/pkg-nomodules/${file}`,
    `${root}/engine/media/wasm/${file}`
  );
}
// Drop only the function names used for stack traces. Stripping symbols in
// rustc also removes target_features before wasm-bindgen has read it.
// WASM_KEEP_NAMES=1 keeps symbolic frames when debugging a local build.
function withoutNames(bytes) {
  const sections = [bytes.subarray(0, 8)]; // magic and version
  let offset = 8;
  function readU32() {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const byte = bytes.readUInt8(offset++);
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    throw new Error('Invalid WASM section length');
  }
  while (offset < bytes.length) {
    const start = offset;
    const id = bytes[offset++];
    const size = readU32();
    const end = offset + size;
    const isName =
      id === 0 && readU32() === 4 && bytes.toString('latin1', offset, offset + 4) === 'name';
    if (!isName) sections.push(bytes.subarray(start, end));
    offset = end;
  }
  const stripped = Buffer.concat(sections);
  if (!WebAssembly.validate(stripped)) throw new Error('Invalid WASM after removing names');
  return stripped;
}

// Normalize generated text so the committed outputs pass whitespace checks.
for (const directory of [
  'wasm/pointcloud-parser/pkg',
  'wasm/pointcloud-parser/pkg-web',
  'engine/media/wasm',
]) {
  for (const name of readdirSync(`${root}/${directory}`)) {
    if (
      /^(pointcloud_parser|tiff_wasm)_bg\.wasm$/.test(name) &&
      process.env.WASM_KEEP_NAMES !== '1'
    ) {
      const path = `${root}/${directory}/${name}`;
      writeFileSync(path, withoutNames(readFileSync(path)));
    } else if (/^(pointcloud_parser|tiff_wasm).*\.(js|ts)$/.test(name)) {
      const path = `${root}/${directory}/${name}`;
      writeFileSync(path, readFileSync(path, 'utf8').trimEnd() + '\n');
    }
  }
}
// Record only after every build and copy succeeds.
process.argv.push('--record');
await import('./wasm-artifacts.mjs');
