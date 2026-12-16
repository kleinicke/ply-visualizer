import { expect, test, type Page } from '@playwright/test';

/**
 * STL, OFF and OBJ are decoded by the Rust crate into packed buffers.
 *
 * The TypeScript parsers they replace built one object per triangle or vertex;
 * the extension posted those to the webview as JSON, which took 20 s for a
 * two-million-face OBJ and failed outright for a two-million-triangle STL.
 * These tests pin what the viewer used to build from the object form - welded
 * STL corners with first-facet normals, fan-triangulated polygons, OBJ
 * material groups - so the faster path cannot quietly change the geometry.
 */

async function load(page: Page, name: string, buffer: Buffer) {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer,
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 10_000 });
}

function loaded(page: Page) {
  return page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const file = viewer.spatialFiles[0];
    const geometry = viewer.meshes[0].geometry;
    return {
      fileName: file.fileName as string,
      vertexCount: file.vertexCount as number,
      faceCount: file.faceCount as number,
      hasColors: !!file.hasColors,
      hasNormals: !!file.hasNormals,
      positions: Array.from((file.positionsArray as Float32Array) ?? []),
      normals: Array.from((file.normalsArray as Float32Array) ?? []),
      colors: Array.from((file.colorsArray as Uint8Array) ?? []),
      indices: Array.from(geometry.index?.array ?? []),
      geometryHasNormals: !!geometry.getAttribute('normal'),
    };
  });
}

function binaryStl(facets: { normal: number[]; corners: number[][]; attribute?: number }[]) {
  const out = Buffer.alloc(84 + facets.length * 50);
  out.write('generated', 0);
  out.writeUInt32LE(facets.length, 80);
  facets.forEach((facet, i) => {
    const at = 84 + i * 50;
    [...facet.normal, ...facet.corners.flat()].forEach((v, k) => out.writeFloatLE(v, at + k * 4));
    out.writeUInt16LE(facet.attribute ?? 0, at + 48);
  });
  return out;
}

test('binary STL: shared corners are welded and keep their first facet normal', async ({
  page,
}) => {
  const a = [0, 0, 0];
  const b = [1, 0, 0];
  const c = [0, 1, 0];
  const d = [1, 1, 0];
  await load(
    page,
    'quad.stl',
    binaryStl([
      { normal: [0, 0, 1], corners: [a, b, c] },
      // VisCAM red (valid bit and red in bits 10-14) on the second facet only.
      { normal: [0, 0, -1], corners: [b, d, c], attribute: 0xfc00 },
    ])
  );
  const file = await loaded(page);
  // The standalone page lists an STL under its own name (the extension
  // renames it to `quad_mesh.ply`).
  expect(file.fileName).toBe('quad.stl');
  // The red facet gets red copies of b and c, so neither facet's colour
  // blends into the other's; an uncoloured file welds them (below).
  expect(file.vertexCount).toBe(6);
  expect(file.faceCount).toBe(2);
  expect(file.indices).toEqual([0, 1, 2, 3, 4, 5]);
  // Each copy keeps the normal of the facet that introduced it.
  expect(file.normals.slice(9, 12)).toEqual([0, 0, -1]);
  expect(file.colors).toEqual([...Array(9).fill(180), 255, 0, 0, 255, 0, 0, 255, 0, 0]);
  expect(file.geometryHasNormals).toBe(true);

  await load(
    page,
    'plain-quad.stl',
    binaryStl([
      { normal: [0, 0, 1], corners: [a, b, c] },
      { normal: [0, 0, -1], corners: [b, d, c] },
    ])
  );
  const plain = await loaded(page);
  expect(plain.vertexCount).toBe(4);
  expect(plain.indices).toEqual([0, 1, 2, 1, 3, 2]);
  expect(plain.normals.slice(9, 12)).toEqual([0, 0, -1]);
  expect(plain.hasColors).toBe(false);
});

test('binary STL: facet colours stay flat where differently coloured facets meet', async ({
  page,
}) => {
  // A generated 4x4-quad patchwork: every quad a different colour from its
  // neighbours, in both attribute-word conventions.
  const quads = 4;
  const corner = (r: number, c: number) => [r, c, 0];
  const colourOf = (r: number, c: number) => (r + 2 * c) % 3;
  const facets = (word: (colour: number) => number) =>
    Array.from({ length: quads * quads }, (_, q) => {
      const [r, c] = [Math.floor(q / quads), q % quads];
      const attribute = word(colourOf(r, c));
      return [
        {
          normal: [0, 0, 1],
          corners: [corner(r, c), corner(r + 1, c), corner(r, c + 1)],
          attribute,
        },
        {
          normal: [0, 0, 1],
          corners: [corner(r + 1, c), corner(r + 1, c + 1), corner(r, c + 1)],
          attribute,
        },
      ];
    }).flat();
  // VisCAM: valid bit 15, red in bits 10-14, blue in 0-4; colour 2 leaves
  // the valid bit clear, which means the default grey.
  const viscam = [0x8000 | (31 << 10), 0x8000 | 31, 31 << 10];
  // Materialise: `COLOR=` header, red in bits 0-4; bit 15 means the
  // header's default colour.
  const magics = [31, 31 << 10, 0x8000 | 31];
  const expected = {
    viscam: [
      [255, 0, 0],
      [0, 0, 255],
      [180, 180, 180],
    ],
    magics: [
      [255, 0, 0],
      [0, 0, 255],
      [16, 32, 48],
    ],
  };
  for (const convention of ['viscam', 'magics'] as const) {
    const data = binaryStl(facets(colour => (convention === 'viscam' ? viscam : magics)[colour]));
    if (convention === 'magics') {
      data.write('COLOR=', 0, 'latin1');
      Buffer.from([16, 32, 48, 255]).copy(data, 6);
    }
    await load(page, `${convention}.stl`, data);
    const file = await loaded(page);
    expect(file.hasColors, convention).toBe(true);
    expect(file.faceCount, convention).toBe(quads * quads * 2);
    // Every corner of every facet shows that facet's colour.
    for (let triangle = 0; triangle < file.faceCount; triangle++) {
      const q = Math.floor(triangle / 2);
      const want = expected[convention][colourOf(Math.floor(q / quads), q % quads)];
      for (const vertex of file.indices.slice(triangle * 3, triangle * 3 + 3)) {
        expect(file.colors.slice(vertex * 3, vertex * 3 + 3), `${convention} ${triangle}`).toEqual(
          want
        );
      }
    }
    // Corners shared by same-coloured facets stay welded: fewer vertices
    // than corners, more than the 25 grid points.
    expect(file.vertexCount, convention).toBeGreaterThan(25);
    expect(file.vertexCount, convention).toBeLessThan(file.faceCount * 3);
  }
});

test('ASCII STL: facets parse and an empty solid loads as an empty mesh', async ({ page }) => {
  const facet = (z: number) =>
    `facet normal 0 0 1\nouter loop\nvertex 0 0 ${z}\nvertex 1 0 ${z}\nvertex 0 1 ${z}\nendloop\nendfacet\n`;
  await load(page, 'two.stl', Buffer.from(`solid two\n${facet(0)}${facet(1)}endsolid two\n`));
  const file = await loaded(page);
  expect(file.vertexCount).toBe(6);
  expect(file.faceCount).toBe(2);
  expect(file.positions.slice(9, 12)).toEqual([0, 0, 1]);

  await load(page, 'empty.stl', Buffer.from('solid empty\nendsolid empty\n'));
  const empty = await loaded(page);
  expect(empty.fileName).toBe('empty.stl');
  expect(empty.vertexCount).toBe(0);
});

test('OFF: polygons fan-triangulate and COFF colours reach the geometry', async ({ page }) => {
  await load(
    page,
    'quad.off',
    Buffer.from(
      'COFF\n4 1 0\n0 0 0 255 0 0\n1 0 0 0 255 0\n1 1 0 0 0 255\n0 1 0 9 9 9\n4 0 1 2 3\n'
    )
  );
  const file = await loaded(page);
  expect(file.faceCount).toBe(2);
  expect(file.indices).toEqual([0, 1, 2, 0, 2, 3]);
  expect(file.hasColors).toBe(true);
  expect(file.colors).toEqual([255, 0, 0, 0, 255, 0, 0, 0, 255, 9, 9, 9]);
  // No normals in the file, so the mesh computes its own for lighting.
  expect(file.geometryHasNormals).toBe(true);
});

test('OFF: Geomview STOFF and 4OFF columns open, nOFF says why it cannot', async ({ page }) => {
  // Texture coordinates end an STOFF row and must not shift the colours.
  await load(
    page,
    'textured.off',
    Buffer.from(
      'STCOFF\n3 1 0\n0 0 0 255 0 0 255 0.5 0.5\n1 0 0 0 255 0 255 1 0\n0 1 0 0 0 255 255 0 1\n3 0 1 2\n'
    )
  );
  let file = await loaded(page);
  expect(file.colors).toEqual([255, 0, 0, 0, 255, 0, 0, 0, 255]);
  // 4OFF positions are homogeneous: x y z w is drawn at xyz / w.
  await load(
    page,
    'homogeneous.off',
    Buffer.from('4OFF\n3 1 0\n0 0 0 1\n2 0 0 2\n0 4 0 2\n3 0 1 2\n')
  );
  file = await loaded(page);
  expect(file.positions).toEqual([0, 0, 0, 1, 0, 0, 0, 2, 0]);
  expect(file.faceCount).toBe(1);

  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'four-d.off',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('nOFF\n4\n1 0 0\n0 0 0 0\n'),
  });
  await expect(page.locator('#error:not(.hidden)')).toContainText('vertex dimension other than 3');
});

test('OBJ: material groups, polylines and relative indices', async ({ page }) => {
  await load(
    page,
    'groups.obj',
    Buffer.from(
      [
        'v 0 0 0',
        'v 1 0 0',
        'v 1 1 0',
        'v 0 1 0',
        'usemtl red',
        'f 1 2 3 4',
        'usemtl blue',
        'f -4 -2 -1',
        'l 1 2 3',
        '',
      ].join('\n')
    )
  );
  const state = await page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const file = viewer.spatialFiles[0];
    const groups = file.objData.materialGroups.map((g: any) => ({
      material: g.material,
      faces: Array.from(g.faces),
      lines: Array.from(g.lines),
    }));
    const subMeshes = viewer.fileEntries.require(0).resources.materialMeshes.map((m: any) => ({
      type: m.type,
      material: m.materialName,
      vertices: m.geometry.getAttribute('position').count,
    }));
    return { faceCount: file.faceCount, groups, subMeshes };
  });
  // A quad and a triangle: three triangles on the GPU.
  expect(state.faceCount).toBe(3);
  expect(state.groups).toEqual([
    { material: 'blue', faces: [1], lines: [0, 1] },
    { material: 'red', faces: [0], lines: [] },
  ]);
  expect(state.groups.length).toBe(2);
  // The quad keeps its four corners in its sub-mesh; the polyline is two segments.
  expect(state.subMeshes).toEqual([
    { type: 'Mesh', material: 'blue', vertices: 3 },
    { type: 'LineSegments', material: 'blue', vertices: 4 },
    { type: 'Mesh', material: 'red', vertices: 4 },
  ]);
});

test('OBJ: one material builds its id lists only when read', async ({ page }) => {
  await load(
    page,
    'single.obj',
    Buffer.from(
      [
        'v 0 0 0',
        'v 1 0 0',
        'v 1 1 0',
        'v 0 1 0',
        'usemtl red',
        'f 1 2 3',
        'f 1 3 4',
        'l 1 2',
        '',
      ].join('\n')
    )
  );
  const state = await page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const [group, ...rest] = viewer.spatialFiles[0].objData.materialGroups;
    // Not yet built: the single group keeps no list until something reads it.
    const builtUpFront = Object.getOwnPropertyDescriptor(group, 'faces')?.value !== undefined;
    return {
      rest: rest.length,
      builtUpFront,
      material: group.material,
      faces: Array.from(group.faces),
      lines: Array.from(group.lines),
      points: Array.from(group.points),
      sameList: group.faces === group.faces,
    };
  });
  expect(state).toEqual({
    rest: 0,
    builtUpFront: false,
    material: 'red',
    faces: [0, 1],
    lines: [0],
    points: [],
    sameList: true,
  });
});

test('OBJ without vertex colours draws its grey as the material colour', async ({ page }) => {
  await load(page, 'plain.obj', Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n'));
  const state = () =>
    page.evaluate(() => {
      const viewer = (window as any).visualizer;
      const mesh = viewer.meshes[0];
      return {
        mode: viewer.fileEntries.require(0).state.colorMode,
        colorAttribute: !!mesh.geometry.getAttribute('color'),
        vertexColors: mesh.material.vertexColors,
        color: mesh.material.color.toArray(),
      };
    });
  // The levels the per-vertex path uploaded: 16-bit sRGB->linear of 128.
  const linear = Math.trunc(((128 / 255 + 0.055) / 1.055) ** 2.4 * 65535 + 0.5) / 65535;
  const lit = await state();
  expect(lit).toMatchObject({ mode: 'original', colorAttribute: false, vertexColors: false });
  lit.color.forEach((value: number) => expect(value).toBeCloseTo(linear, 6));
  await page.evaluate(() => (window as any).visualizer.toggleGammaCorrection());
  (await state()).color.forEach((value: number) => expect(value).toBeCloseTo(128 / 255, 6));

  // The file's own grey is still what a save writes.
  const exported = await page.evaluate(
    () =>
      new Promise<string>(resolve => {
        const viewer = (window as any).visualizer;
        viewer.vscode.postMessage = (message: any) => {
          if (message.type === 'savePlyFile') {
            resolve(message.content);
          }
        };
        viewer.savePlyFile(0);
      })
  );
  expect(exported).toContain('property uchar red');
  expect(exported).toMatch(/^0 0 0 128 128 128$/m);
});

test('PLY export writes the faces of a packed mesh', async ({ page }) => {
  await load(page, 'tri.off', Buffer.from('OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n'));
  // Saving is asynchronous since the vertex lines come from the Rust writer.
  const exported = await page.evaluate(
    () =>
      new Promise<string>(resolve => {
        const viewer = (window as any).visualizer;
        viewer.vscode.postMessage = (message: any) => {
          if (message.type === 'savePlyFile') {
            resolve(message.content);
          }
        };
        viewer.savePlyFile(0);
      })
  );
  expect(exported).toContain('element face 1');
  expect(exported.trim().split('\n').pop()).toBe('3 0 1 2');
});

test('PLY: polygon faces fan-triangulate instead of losing corners', async ({ page }) => {
  const header = [
    'ply',
    'format ascii 1.0',
    'element vertex 4',
    'property float x',
    'property float y',
    'property float z',
    'element face 1',
    'property list uchar int vertex_indices',
    'end_header',
  ].join('\n');
  await load(page, 'quad.ply', Buffer.from(`${header}\n0 0 0\n1 0 0\n1 1 0\n0 1 0\n4 0 1 2 3\n`));
  const file = await loaded(page);
  expect(file.faceCount).toBe(2);
  expect(file.indices).toEqual([0, 1, 2, 0, 2, 3]);
});

test('normals of a packed point cloud are built on first toggle, in the file frame', async ({
  page,
}) => {
  await load(page, 'normals.xyzn', Buffer.from('0 0 0 0 0 1\n1 0 0 0 1 0\n2 0 0 1 0 0\n'));
  const state = await page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const entry = viewer.fileEntries.require(0);
    const before = entry.resources.normals;
    entry.transform.makeTranslation(5, 0, 0);
    viewer.applyTransformationMatrix(0);
    viewer.toggleNormalsRendering(0);
    const normals = entry.resources.normals;
    return {
      before: before ?? null,
      segments: normals.geometry.getAttribute('position').count / 2,
      firstTip: Array.from(normals.geometry.getAttribute('position').array.slice(3, 6)),
      offset: normals.matrix.elements[12],
      visible: normals.visible,
    };
  });
  expect(state.before).toBeNull();
  expect(state.segments).toBe(3);
  expect(state.firstTip[2]).toBeCloseTo(0.1, 6);
  expect(state.offset).toBe(5);
  expect(state.visible).toBe(true);
});
