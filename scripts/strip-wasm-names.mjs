/**
 * Remove the `name` custom section from a wasm module.
 *
 * wasm-pack leaves it in the release build: about 150 KiB of the point cloud
 * parser and 225 KiB of the depth decoder (9% and 12%; 5 to 7% after gzip or
 * brotli) is Rust symbol names that nothing reads at runtime.
 *
 * Measured against `wasm-opt -O3` / `-Os` (npm `binaryen` 132), this is
 * almost all of wasm-opt's gain: wasm-opt shrinks the compressed modules by at
 * most 1% more, decodes no faster, and makes the first depth decode about
 * 3 ms slower. Every module decodes byte-identically either way. So the build
 * drops the names and does not depend on binaryen.
 *
 * Only `name` is removed. `target_features` stays: engines read it to validate
 * the SIMD the depth decoder is built with.
 *
 * What is lost: a wasm trap or panic reported to the console shows numeric
 * function indices rather than Rust names. Panic messages are unaffected
 * (they are strings in the data section). Set PLY_WASM_KEEP_NAMES=1 while
 * building to keep the section for debugging.
 *
 * Usage: node scripts/strip-wasm-names.mjs FILE...
 */

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Read a LEB128 unsigned integer, returning the value and the next offset. */
function readVarUint(bytes, offset) {
  let value = 0;
  let shift = 0;
  let byte;
  do {
    byte = bytes[offset++];
    value += (byte & 0x7f) * 2 ** shift;
    shift += 7;
  } while (byte & 0x80);
  return [value, offset];
}

/** The byte ranges of every top-level section, in order. */
function sections(bytes) {
  const found = [];
  let offset = 8; // magic + version
  while (offset < bytes.length) {
    const sectionStart = offset;
    const id = bytes[offset++];
    const [size, bodyStart] = readVarUint(bytes, offset);
    found.push({ id, sectionStart, bodyStart, end: bodyStart + size });
    offset = bodyStart + size;
  }
  return found;
}

/** The module without its `name` section, or null when it has none. */
export function stripNameSection(bytes) {
  const keep = [];
  let previousEnd = 0;
  for (const section of sections(bytes)) {
    if (section.id !== 0) continue;
    const [nameLength, nameStart] = readVarUint(bytes, section.bodyStart);
    if (bytes.toString('latin1', nameStart, nameStart + nameLength) !== 'name') continue;
    keep.push(bytes.subarray(previousEnd, section.sectionStart));
    previousEnd = section.end;
  }
  if (previousEnd === 0) return null;
  keep.push(bytes.subarray(previousEnd));
  return Buffer.concat(keep);
}

/** Strip the names of each file in place, unless PLY_WASM_KEEP_NAMES=1. */
export function stripWasmNames(files) {
  if (process.env.PLY_WASM_KEEP_NAMES === '1') {
    console.log('PLY_WASM_KEEP_NAMES=1, keeping wasm symbol names');
    return;
  }
  for (const file of files) {
    const before = fs.readFileSync(file);
    const after = stripNameSection(before);
    if (!after) {
      console.log(`${file}: no name section`);
      continue;
    }
    fs.writeFileSync(file, after);
    const saved = before.length - after.length;
    console.log(
      `${file}: stripped names, ${(before.length / 1024).toFixed(0)} -> ${(after.length / 1024).toFixed(0)} KiB (-${(saved / 1024).toFixed(0)} KiB)`
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error('usage: strip-wasm-names.mjs FILE...');
    process.exit(2);
  }
  stripWasmNames(files);
}
