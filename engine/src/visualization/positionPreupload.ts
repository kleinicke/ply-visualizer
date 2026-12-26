import * as THREE from 'three';

/**
 * Uploads a depth image's positions to the GPU while the image is still being
 * projected, so the frame that first shows the cloud does not upload them.
 *
 * A 33-megapixel depth image is ~370 MB of float positions, and uploading
 * them took 400-600 ms of the first frame. The projection runs in a worker
 * (depthWorker.ts), band by band; the page thread only waited meanwhile. Now
 * the worker hands each finished band's positions over as well, and they are
 * written into a GPU buffer of the final size here (`band`). When the
 * finished cloud's geometry is built, `take` gives it the attribute that
 * buffer already belongs to, and three.js finds it uploaded.
 *
 * Nothing is drawn from the buffer before the whole cloud is in it: three.js
 * draws only geometries in the scene, and the attribute joins one only in
 * `take`, which requires every band to have been written. Its contents are
 * then byte for byte the positions the geometry is built from - the bands are
 * slices of the very array the worker returns, at the same offsets - so the
 * picture is the one an upload in the first frame would give.
 *
 * Ownership of the GPU buffer follows three.js: it is created by three.js for
 * a stand-in geometry (rendered once, invisibly, into a 1x1 target) with
 * allocation only - the data comes from the bands - and is released either by
 * disposing that stand-in (abandoned or never claimed) or, once claimed, by
 * disposing the cloud's own geometry, exactly like any other attribute.
 */

/** Positions handed over per band, as the depth worker posts them. */
export interface PositionBand {
  /** Points the whole cloud can have (the image's valid pixels). */
  capacity: number;
  /** First point of the band in the joined array. */
  at: number;
  vertices: Float32Array;
}

/** Receives a conversion's positions as they are projected (DepthWorkerClient). */
export interface PositionBandSink {
  /** The bands will fill `capacity` points; sent before the first of them. */
  reserve(requestId: number, capacity: number): void;
  band(requestId: number, band: PositionBand): void;
  /**
   * Raw bytes of the positions from byte `offset` on, for senders that cut
   * the array anywhere (the VS Code transport's 1 MB pieces). Optional.
   */
  bytes?(requestId: number, capacity: number, offset: number, data: Uint8Array): void;
  /** The conversion finished with `vertices`, or failed (null). */
  finish(requestId: number, vertices: Float32Array | null): void;
}

interface Upload {
  attribute: THREE.BufferAttribute;
  /** Stand-in that owns the GPU buffer until the cloud's geometry claims it. */
  geometry: THREE.BufferGeometry;
  buffer: WebGLBuffer;
  capacity: number;
  /** Bytes written so far; ranges never overlap, so all are in at 12 x capacity. */
  written: number;
  failed: boolean;
}

/**
 * A finished upload not claimed by then gives its GPU memory back: the cloud
 * is built right after its conversion settles, but a superseded live update
 * or a conversion whose result builds no geometry never claims it.
 */
const UNCLAIMED_MS = 2_000;
/** Smaller clouds upload in the first frame quickly enough. */
const MIN_POINTS = 1_000_000;

export class PositionPreupload implements PositionBandSink {
  private readonly uploads = new Map<number, Upload>();
  /**
   * By the positions' buffer: the geometry may get another view of the same
   * memory than the one the conversion returned.
   */
  private readonly finished = new Map<
    ArrayBufferLike,
    { upload: Upload; view: Float32Array; timer: ReturnType<typeof setTimeout> }
  >();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  private readonly material = new THREE.PointsMaterial({ visible: false });
  private readonly target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly gl: WebGL2RenderingContext;
  private readonly bufferData: WebGL2RenderingContext['bufferData'];
  /** The stand-in array whose upload is to allocate rather than copy. */
  private allocating: Float32Array | null = null;
  private allocated: WebGLBuffer | null = null;
  private disposed = false;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    /** False while the context is lost: nothing can be uploaded then. */
    private readonly usable: () => boolean
  ) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    this.gl = gl;
    const bufferData = gl.bufferData.bind(gl) as (...args: unknown[]) => void;
    this.bufferData = bufferData as WebGL2RenderingContext['bufferData'];
    // three.js uploads an attribute's whole array when it creates its buffer.
    // For the stand-in only the size matters; the bands bring the data.
    (gl as unknown as { bufferData: (...args: unknown[]) => void }).bufferData = (
      ...args: unknown[]
    ) => {
      const [target, data, usage] = args as [number, unknown, number];
      if (data !== null && data === this.allocating) {
        bufferData(target, this.allocating.byteLength, usage);
        this.allocated = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
        return;
      }
      bufferData(...args);
    };
  }

  reserve(requestId: number, capacity: number): void {
    this.uploadFor(requestId, capacity);
  }

  band(requestId: number, band: PositionBand): void {
    this.write(
      requestId,
      band.capacity,
      band.at * 12,
      new Uint8Array(band.vertices.buffer, band.vertices.byteOffset, band.vertices.byteLength)
    );
  }

  bytes(requestId: number, capacity: number, offset: number, data: Uint8Array): void {
    this.write(requestId, capacity, offset, data);
  }

  private write(requestId: number, capacity: number, offset: number, data: Uint8Array): void {
    const upload = this.uploadFor(requestId, capacity);
    if (!upload) {
      return;
    }
    if (
      upload.capacity !== capacity ||
      upload.failed ||
      offset < 0 ||
      offset + data.byteLength > upload.capacity * 12 ||
      !this.usable()
    ) {
      upload.failed = true;
      return;
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, upload.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, offset, data);
    upload.written += data.byteLength;
  }

  finish(requestId: number, vertices: Float32Array | null): void {
    const upload = this.uploads.get(requestId);
    if (!upload) {
      return;
    }
    this.uploads.delete(requestId);
    // Bands never overlap, so every point is written exactly when the counts
    // match; a band with rejected pixels leaves a gap the worker closes by
    // moving points, and the buffer no longer matches.
    if (
      !vertices ||
      upload.failed ||
      upload.written !== upload.capacity * 12 ||
      vertices.length !== upload.capacity * 3 ||
      this.finished.has(vertices.buffer) ||
      !this.usable()
    ) {
      this.release(upload);
      return;
    }
    const timer = setTimeout(() => {
      this.finished.delete(vertices.buffer);
      this.release(upload);
    }, UNCLAIMED_MS);
    this.finished.set(vertices.buffer, { upload, view: vertices, timer });
  }

  /**
   * The attribute whose GPU buffer already holds `positions`, for the cloud's
   * geometry; null when they were not uploaded ahead (build one as usual).
   */
  take(positions: Float32Array): THREE.BufferAttribute | null {
    const entry = this.finished.get(positions.buffer);
    if (
      !entry ||
      entry.view.byteOffset !== positions.byteOffset ||
      entry.view.length !== positions.length
    ) {
      return null;
    }
    this.finished.delete(positions.buffer);
    clearTimeout(entry.timer);
    const { upload } = entry;
    if (!this.usable()) {
      this.release(upload);
      return null;
    }
    // The stand-in array was never written; the attribute now describes the
    // array its buffer was filled from. Same length, so three.js keeps it.
    upload.attribute.array = positions;
    // Let the stand-in go without deleting the buffer the cloud now uses.
    upload.geometry.deleteAttribute('position');
    upload.geometry.dispose();
    return upload.attribute;
  }

  dispose(): void {
    this.disposed = true;
    for (const upload of this.uploads.values()) {
      this.release(upload);
    }
    this.uploads.clear();
    for (const { upload, timer } of this.finished.values()) {
      clearTimeout(timer);
      this.release(upload);
    }
    this.finished.clear();
    this.target.dispose();
    this.material.dispose();
  }

  private uploadFor(requestId: number, capacity: number): Upload | null {
    let upload = this.uploads.get(requestId) ?? null;
    if (!upload && !this.disposed && capacity >= MIN_POINTS && this.usable()) {
      upload = this.allocate(capacity);
      if (upload) {
        this.uploads.set(requestId, upload);
      }
    }
    return upload;
  }

  /**
   * A GPU buffer of `capacity` points that three.js counts as the stand-in
   * attribute's, created by rendering the stand-in, invisible, into 1x1.
   */
  private allocate(capacity: number): Upload | null {
    // Never written: allocation is lazy, so the stand-in costs no memory.
    const placeholder = new Float32Array(capacity * 3);
    const attribute = new THREE.BufferAttribute(placeholder, 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', attribute);
    // Set, so three.js never measures the stand-in.
    geometry.boundingSphere = new THREE.Sphere();
    geometry.boundingBox = new THREE.Box3();
    const points = new THREE.Points(geometry, this.material);
    points.frustumCulled = false;
    this.scene.add(points);
    const renderer = this.renderer;
    const previous = renderer.getRenderTarget();
    this.allocating = placeholder;
    this.allocated = null;
    try {
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene, this.camera);
    } catch (error) {
      console.warn('Position pre-upload unavailable:', error);
    } finally {
      renderer.setRenderTarget(previous);
      this.allocating = null;
      this.scene.remove(points);
    }
    const buffer = this.allocated;
    this.allocated = null;
    if (!buffer) {
      geometry.dispose();
      return null;
    }
    // Submit the allocation now. Left queued, the GPU process made it - a few
    // hundred milliseconds for a 33M-point cloud - only once the first band's
    // upload flushed the queue, after the projection.
    this.gl.flush();
    return { attribute, geometry, buffer, capacity, written: 0, failed: false };
  }

  private release(upload: Upload): void {
    // three.js deletes the stand-in's buffer with it.
    upload.geometry.dispose();
  }
}
