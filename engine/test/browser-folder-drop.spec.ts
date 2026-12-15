import { test, expect, type Page } from '@playwright/test';

/** Drops a folder: a minimal FileSystemDirectoryEntry tree over in-page Files. */
async function dropFolder(page: Page, tree: Record<string, number[] | string>) {
  await page.evaluate(tree => {
    type Node = { name: string; isFile: boolean; isDirectory: boolean; [key: string]: unknown };
    const directory = (name: string, children: Node[]): Node => ({
      name,
      isFile: false,
      isDirectory: true,
      createReader: () => {
        let done = false;
        return {
          readEntries: (resolve: (entries: Node[]) => void) => {
            resolve(done ? [] : children);
            done = true;
          },
        };
      },
    });
    const build = (prefix: string): Node[] => {
      const names = new Map<string, Node>();
      for (const [path, content] of Object.entries(tree)) {
        if (!path.startsWith(prefix)) {
          continue;
        }
        const [head, ...rest] = path.slice(prefix.length).split('/');
        if (rest.length) {
          names.set(head, directory(head, build(`${prefix}${head}/`)));
        } else {
          const bytes =
            typeof content === 'string'
              ? new TextEncoder().encode(content)
              : new Uint8Array(content);
          names.set(head, {
            name: head,
            isFile: true,
            isDirectory: false,
            file: (resolve: (file: File) => void) => resolve(new File([bytes], head)),
          });
        }
      }
      return [...names.values()];
    };
    const [root] = build('');
    const transfer = {
      types: ['Files'],
      files: [new File([], root.name)],
      items: [{ kind: 'file', webkitGetAsEntry: () => root }],
      getData: () => '',
    };
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: transfer });
    document.dispatchEvent(event);
  }, tree);
}

const triangle = [...new Uint8Array(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)];
const gltf = JSON.stringify({
  asset: { version: '2.0' },
  buffers: [{ uri: 'buffers/tri%20data.bin', byteLength: 36 }],
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
  ],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
  nodes: [{ mesh: 0 }],
  scenes: [{ nodes: [0] }],
  scene: 0,
});

test('a dropped folder opens its glTF with the buffers beside it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await dropFolder(page, {
    'model/tri.gltf': gltf,
    'model/buffers/tri data.bin': triangle,
    'model/notes.txt': 'not geometry',
  });
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).visualizer.spatialFiles.map((f: any) => `${f.fileName}:${f.vertexCount}`)
      )
    )
    .toEqual(['tri.gltf:3']);
});

test('a dropped folder without a model opens its point clouds, not its notes', async ({ page }) => {
  const ply =
    'ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 1 1\n';
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await dropFolder(page, { 'scans/a.ply': ply, 'scans/readme.txt': '1 2 3\n4 5 6\n' });
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).visualizer.spatialFiles.map((f: any) => f.fileName))
    )
    .toEqual(['a.ply']);
});

test('a dropped folder with nothing to open says so', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await dropFolder(page, { 'notes/readme.txt': 'hello', 'notes/sub/table.csv': '1,2\n' });
  await expect(page.getByText('The dropped folder holds no point clouds')).toBeVisible();
  expect(await page.evaluate(() => (window as any).visualizer.spatialFiles.length)).toBe(0);
});
