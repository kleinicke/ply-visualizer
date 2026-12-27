/**
 * What registration/index.ts uses from three.js at runtime, for the extension
 * host bundle only (see the `three` alias in webpack.config.js).
 *
 * The host runs registration for X3A archives and returns real Matrix4
 * objects, but loading the whole of three.js for that one class cost about
 * 30 ms and 600 KB of every activation. If registration/index.ts starts
 * using another three.js class at runtime, export it here too.
 */
export { Matrix4 } from 'three/src/math/Matrix4.js';
