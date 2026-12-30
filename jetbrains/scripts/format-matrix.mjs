// Replays the engine's format matrix (engine/test/goldens/format-matrix.json)
// through the plugin's real Java ViewerServer: each file is opened from the
// loopback URL the IDE's JCEF browser would load, and Chromium stands in for
// JCEF. Needs JDK 21 and the Playwright Chromium; no IDE.
//
//   node jetbrains/scripts/format-matrix.mjs           # bundle viewer, run all
//   SKIP_VIEWER_BUILD=1 node jetbrains/scripts/format-matrix.mjs -g step
//
// Extra arguments go to `playwright test`. `--specs=a,b` runs other engine
// specs that support the Java host (truncated-files, damaged-headers) instead
// of the format matrix.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(root, '..');
const javac = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin/javac') : 'javac';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed (${result.status ?? result.error})`);
  }
}

if (process.env.SKIP_VIEWER_BUILD !== '1') {
  run(process.execPath, [path.join(root, 'scripts/prepare-viewers.mjs')], {
    cwd: root,
    env: { ...process.env, SKIP_NOTICES: '1' },
  });
}
const classes = mkdtempSync(path.join(os.tmpdir(), 'ply-jetbrains-format-matrix-'));
try {
  const sources = ['ViewerServer', 'ViewerFormats', 'ViewerSessionStorage'].map(name =>
    path.join(root, 'src/main/java/de/kleinicke/plyvisualizer', `${name}.java`)
  );
  run(javac, ['-encoding', 'UTF-8', '--release', '21', '-d', classes, ...sources]);
  const classpath = [
    classes,
    path.join(root, 'src/main/resources'),
    path.join(root, 'build/viewer-resources'),
  ].join(path.delimiter);
  // The spec's webServer (the standalone page) is unused in this mode.
  const specsArgument = process.argv.find(argument => argument.startsWith('--specs='));
  const specs = specsArgument
    ? specsArgument.slice('--specs='.length).split(',')
    : ['format-matrix', 'jetbrains-preferences'];
  const extra = process.argv.slice(2).filter(argument => argument !== specsArgument);
  run('npx', ['playwright', 'test', ...specs, '--project=chromium', ...extra], {
    cwd: path.join(repo, 'engine'),
    env: { ...process.env, JETBRAINS_CLASSPATH: classpath },
  });
} finally {
  rmSync(classes, { recursive: true, force: true });
}
