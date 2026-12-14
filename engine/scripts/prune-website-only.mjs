import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';

/**
 * Top-level entries of the standalone build that only the website uses.
 * Examples are reachable only from the welcome screen, which embedded hosts
 * never show; the rest is site furniture.
 */
const WEBSITE_ONLY = [
  'examples',
  'guide.html',
  'manifest.webmanifest',
  'robots.txt',
  'sitemap.xml',
  'apple-touch-icon.png',
];

/**
 * Removes website-only files and every source map from a copy of the
 * standalone build that an embedded host (JetBrains, desktop) ships. Source
 * maps were half of the build's bytes (about 19 MB).
 */
export async function pruneWebsiteOnly(directory) {
  await Promise.all(
    WEBSITE_ONLY.map(name => rm(path.join(directory, name), { recursive: true, force: true }))
  );
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  await Promise.all(
    entries
      .filter(entry => entry.isFile() && entry.name.endsWith('.map'))
      .map(entry => rm(path.join(entry.parentPath, entry.name)))
  );
}
