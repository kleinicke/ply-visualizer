# Supported File Formats - Technical Specifications

This document describes the formats the viewer can load or use as auxiliary
inputs. "Auxiliary" files are selected from controls inside the viewer, for
example MTL materials, color images or calibration files.

## Summary

| Data                                | File types                                                                              | How to open                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Point clouds                        | PLY, XYZ, XYZN, XYZRGB, PCD, PTS, LAS, LAZ, COPC, E57, X3A, X3R                         | Open a file. X3A and X3R support is experimental.                             |
| NumPy points                        | NPY                                                                                     | Use an array whose last dimension is 3.                                       |
| LiDAR frames                        | BIN                                                                                     | Use **Open With…** for KITTI or nuScenes data.                                |
| Tables and height grids             | CSV, TSV, TXT, ASC                                                                      | Use **Open With…** and choose the XYZ columns or a height grid.               |
| Meshes and CAD                      | PLY, OBJ, STL, OFF, glTF, GLB, FBX, DAE, 3DS, 3MF, AMF, WRL, STEP, STP, IGES, IGS, BREP | See [models and animations](docs/models-and-animations.md).                   |
| Gaussian splats                     | 3DGS PLY, SPZ, SPLAT, KSPLAT, SOG                                                       | Choose **Points** to see the centers.                                         |
| Depth and disparity                 | TIFF, PNG, PFM, DPT, NPY, NPZ, EXR                                                      | Use **Convert Depth Image to Point Cloud**.                                   |
| Volumes                             | NRRD, NHDR, DICOM series                                                                | Open NRRD or NHDR directly. For a series use **Open DICOM Folder as Volume**. |
| Reconstruction                      | COLMAP                                                                                  | Use **Open COLMAP Reconstruction**.                                           |
| Pose data                           | JSON                                                                                    | Use **Load JSON as 3D Pose**.                                                 |
| Camera profiles                     | JSON                                                                                    | Supply a top-level `cameras` object.                                          |
| [Auxiliary files](#auxiliary-files) | Materials, color images, calibration files                                              | Load from the model or depth settings.                                        |

## Point Cloud Files

### PLY Files (`.ply`)

- **Format**: ASCII, binary little endian and binary big endian.
- **Vertices**: `x y z` are required.
- **Colors**: `red green blue` vertex properties.
- **Normals**: `nx ny nz` vertex properties.
- **Faces**: Optional polygon faces; faces are triangulated for rendering.
- **Data types**: common PLY scalar types including `char`, `uchar`, `short`,
  `ushort`, `int`, `uint`, `float` and `double` variants.
- **Scalar coloring**: vertex properties named `intensity`, `reflectivity`,
  `reflectance` or `remission` are exposed through Intensity color modes.

### XYZ Files (`.xyz`)

- **Format**: ASCII text, one point per line.
- **Coordinates**: `x y z`.
- **Colors**: optional `x y z r g b`.
- **Intensity**: optional `x y z intensity`.
- **Notes**: plain `.xyz` is parsed through the PLY/XYZ parser. RGB values may
  be 0-255 integers or normalized 0-1 values depending on the loading path.

### XYZN Files (`.xyzn`)

- **Format**: ASCII text, one point per line.
- **Columns**: `x y z nx ny nz`.
- **Rendering**: normals are stored as typed arrays and can be visualized with
  the normals display controls.

### XYZRGB Files (`.xyzrgb`)

- **Format**: ASCII text, one point per line.
- **Columns**: `x y z r g b`.
- **Colors**: RGB can be normalized 0-1 or 0-255; normalized values are scaled
  to bytes.

### PCD Files (`.pcd`)

- **Format**: ASCII, binary and binary_compressed Point Cloud Data.
- **Coordinates**: required `x y z` fields.
- **Colors**: packed `rgb`/`rgba` or separate `r g b`/`red green blue`.
- **Normals**: `normal_x normal_y normal_z` or `nx ny nz`.
- **Viewpoint**: `VIEWPOINT` is preserved and applied as an initial transform
  when non-identity.
- **NaN filtering**: points with NaN coordinates are removed; colors, normals
  and intensity values are compacted with the remaining points.
- **Scalar coloring**: `intensity`, `reflectivity`, `reflectance` and
  `remission` fields are exposed through Intensity color modes.

### PTS Files (`.pts`)

- **Format**: ASCII text, optional leading point count.
- **Coordinates**: `x y z`.
- **Colors**: `x y z r g b` or `x y z intensity r g b`.
- **Normals**: `x y z r g b nx ny nz`.
- **Intensity**: `x y z intensity` and `x y z intensity r g b`.

### Stonex X300 RAW Archives and Scans (`.x3a`, `.x3r`, experimental)

- **Container**: proprietary `CRAX` archive containing X300 `.x3r` scan, `.x3i`
  camera and `.cal` calibration records.
- **Standalone scans**: extracted `.x3r` members can be opened directly; without
  the parent archive they retain geometry and intensity but have no X3I/CAL
  photographic context.
- **Geometry**: organized X3R range columns are projected through the X300's
  90-degree vertical field of view; invalid/no-return samples are discarded.
- **Intensity**: the raw pulse-width return is exposed as normalized intensity.
- **Photographic color**: embedded `.x3i` GRBG Bayer frames are demosaiced while
  loading and projected with the paired OpenCV `.cal` intrinsics, distortion
  coefficients and camera poses. When an archive contains one photographed scan
  stem and several X3R passes in the same scanner frame, its panorama is reused
  for every pass; uncovered points fall back to intensity grayscale.
- **Calibration visualization**: X3A loads a separate, toggleable camera group
  with the scanner origin, calibrated U/D camera frustums, labels, coordinates,
  and optional image planes.

### NPY Point Clouds (`.npy`)

- **Detection**: an NPY file is treated as a point cloud when its array shape
  ends with dimension `3`.
- **Shapes**: `(N, 3)`, `(H, W, 3)`, batched arrays and higher-dimensional
  arrays ending in `3`.
- **Data types**: float32, float64, signed integers and unsigned integers with
  little, native or big endian descriptors.
- **Interpretation**: the final dimension is interpreted as `x y z`; other
  dimensions are flattened.

### Text tables and height grids (`.csv`, `.tsv`, `.txt`, `.asc`)

In VS Code, use **Open With… → 3D Visualizer (text / height grid)**. Choose
columns for X, Y and Z to import points. For a rectangular grid with one height
per cell, choose **Height grid** and set the horizontal spacing.

### LAS and LAZ Files (`.las`, `.laz`)

- **Decoder**: the same optimized Rust/WASM implementation is used by VS Code
  and the standalone browser host.
- **Coordinates**: LAS scale and offset are applied as 64-bit values. A
  source-space origin is retained separately while local float32 positions are
  sent to the GPU, avoiding visible precision loss for large survey coordinates.
- **Colors**: LAS RGB records are supported, including both commonly encountered
  8-bit-in-16-bit and full 16-bit channel encodings. The detected encoding is
  recorded in metadata. Because LAS has no color-depth flag, files whose full
  16-bit RGB values all happen to be at most 255 are inherently ambiguous and
  are interpreted as 8-bit-in-16-bit.
- **Scalar coloring**: intensity, classification, return number/count, scan
  angle, GPS time, user data and point source ID are available as scalar fields.
- **Metadata**: version, point format, bounds, scale/offset, creation software,
  GUID and VLR/EVLR summaries are retained with the loaded cloud. OGC WKT and
  GeoTIFF projection VLR values are decoded into the `crs` metadata object.
- **Compression**: LAZ uses the native Rust LAZ decoder behind the same API.

Cloud Optimized Point Cloud (COPC) files use the `.laz` extension. Large scans
can load
[only the detail in view](docs/viewer-guide.md#scans-larger-than-memory).

### E57 Files (`.e57`)

- **Decoder**: pure Rust/WASM E57 decoding with Cartesian and spherical-to-
  Cartesian point support.
- **Multiple scans**: every scan becomes a separate file-list entry. Scan poses
  are applied and all entries share one precision-preserving origin, so they
  remain correctly aligned.
- **Colors and intensity**: normalized RGB and intensity are available when
  present; row and column indices are exposed as scalar fields.
- **Invalid records**: invalid Cartesian/direction-only records are skipped and
  their count is retained in scan metadata. A damaged E57 scan is reported as a
  decoder warning while other independently decodable scans still load.
- **Memory behavior**: browser decoding runs in a worker and transfers packed
  buffers without blocking the renderer. Extension transfers above 64 MiB are
  split into awaited 250,000-point chunks. All valid points are still decoded at
  full quality; inputs estimated to require more than 1 GiB of decoded WASM
  buffers fail early with a clear error instead of risking a WASM memory trap.
  Automatic sampling is not currently performed.

## Mesh Files

### OBJ Files (`.obj`)

- **Format**: ASCII Wavefront OBJ.
- **Geometry**: vertices (`v`), points (`p`), lines (`l`) and faces (`f`).
- **Normals/textures**: normal (`vn`) and texture coordinate (`vt`) records are
  parsed when present.
- **Materials**: `mtllib` and `usemtl` groups are parsed. MTL files can be
  loaded separately to apply material colors.
- **Rendering**: OBJ files with faces render as meshes; line/point data can be
  shown as wireframe/point geometry.

### STL Files (`.stl`)

- **Format**: ASCII STL and binary STL.
- **Geometry**: triangle meshes with per-triangle normals.
- **Colors**: binary STL attribute colors are parsed when present.
- **Conversion**: duplicate triangle vertices are deduplicated into a mesh-like
  vertex/face structure for rendering.

### OFF Files (`.off`)

- **Format**: ASCII OFF-family files.
- **Variants**: `OFF`, `COFF`, `NOFF`, `CNOFF`.
- **Colors**: `COFF` and `CNOFF`.
- **Normals**: `NOFF` and `CNOFF`.
- **Faces**: triangles, quads and polygons; quads/polygons are triangulated.

### GLTF/GLB Files (`.gltf`, `.glb`)

- **Format**: glTF JSON and binary GLB, including Draco-compressed geometry.
- **Geometry**: mesh primitives with positions, indices and faces.
- **Colors**: vertex colors are parsed when present.
- **Normals**: normal attributes are parsed when present.
- **Materials**: material counts and metadata are preserved for display.

## Depth Images to Point Clouds

Depth images are converted to point clouds using camera intrinsics and a depth
interpretation selected in the UI.

### TIFF Files (`.tif`, `.tiff`)

- **Dimensions**: 2D image data.
- **Data types**: unsigned integer, signed integer and floating-point samples.
- **Compression** includes uncompressed, LZW, Deflate, PackBits, Zstd, CCITT
  G3/G4, JPEG, PNG, WebP, LZMA and LERC (including LERC with Deflate or Zstd).
  Lossy LERC preserves the encoded reconstruction. Masked float depths stay
  missing and do not produce points.
- **Layouts**: strips and tiles, chunky and planar configuration, predictors 2
  and 3, and packed samples such as 10, 12 and 14 bits.
- **Depth types**: Euclidean depth, orthogonal depth, disparity and inverse
  depth can be selected during conversion.

### PNG Files (`.png`)

- **Modes**: 8-bit/16-bit depth-style PNGs and RGB24-packed depth workflows.
  16-bit files are decoded at full precision by the WASM decoder.
- **Scale**: the **PNG stored steps per metre** setting divides every stored
  value once: metres = stored value / setting. The default 1000 reads a stored
  step as 1 mm (a 16-bit PNG then reaches 65.5 m); use 1 for values stored in
  metres. With the disparity depth type it is steps per disparity pixel (256 for
  KITTI-style disparity PNGs). The panel shows the resulting resolution as you
  type.
- **RGB24 extraction**: shift, multiply, red, green and blue channel extraction
  modes are available for packed-depth images.

### EXR Files (`.exr`)

- **Format**: OpenEXR, decoded by the Rust/WebAssembly decoder.
- **Depth selection** looks across parts for `depth`, `distance` or a depth
  layer's `Z`, then a root `Z` and other layers' `Z` channels. This works
  alongside RGB. With no depth plane, the reader uses `Y` if displayed or the
  first displayed channel.
- **Data types**: half and float samples are returned as 32-bit floats.

### PFM Files (`.pfm`)

- **Format**: Portable Float Map with ASCII header and binary float payload.
- **Channels**: grayscale and RGB PFM readers collapse to depth data as needed.
- **Endian**: scale sign controls endian handling.
- **Orientation**: bottom-up scanlines are flipped during load.

### Sintel depth maps (`.dpt`)

A Sintel depth map contains one float32 depth per pixel in metres. Choose
**Convert Depth Image to Point Cloud** and supply the matching camera
parameters. Optical flow files (`.flo`) use the same signature but contain two
values per pixel. See the
[depth guide](docs/viewer-guide.md#depth-and-disparity).

### NPY Depth Files (`.npy`)

- **Detection**: if the NPY array does not end in dimension `3`, it is treated
  as depth-like data.
- **Shapes**: 2D `(height, width)` and selected multi-channel arrays.
- **Data types**: float32, float64 and integer descriptors.

### NPZ Depth Archives (`.npz`)

- **Format**: ZIP archive containing NPY arrays.
- Supports stored and Deflate-compressed arrays, including files created by
  `numpy.savez_compressed`.
- **Array selection**: priority is `depth`, `disparity`, `distance`, `z`, then
  `range`.
- **Requirements**: at least one usable 2D array.

## JSON Data

### Pose JSON Files (`.json`)

- **Structures**: arrays of keypoints, nested pose data and OpenPose-like
  `people[].pose_keypoints_2d` / `pose_keypoints_3d`.
- **Coordinates**: 2D `[x, y]` or 3D `[x, y, z]`.
- **Confidence**: optional score/confidence values can be used for filtering and
  scaling controls.
- **Extras**: dataset keypoint/link colors are preserved when present.

### Camera Profile JSON Files (`.json`)

- **Detection**: JSON with a top-level `cameras` object is loaded as a camera
  profile instead of pose data.
- **Required fields**: each camera needs `local_extrinsics.params.location` and
  `local_extrinsics.params.rotation_quaternion`.
- **Rendering**: camera profiles are visualized as camera frustums/pyramids with
  optional labels and coordinate display.

## Auxiliary Files

### MTL Materials (`.mtl`)

- **Use case**: loaded alongside OBJ files to apply material colors.
- **Fields**: material names and diffuse colors are used for rendering.

### Color Images

- Supported sources include PNG, JPEG, BMP, GIF, TIFF, Netpbm, EXR, PFM and
  NumPy (NPY and NPZ).
- **Use case**: selected from the depth settings UI and projected onto a
  depth-derived point cloud.
- **Validation**: dimensions are checked against the depth image when possible.

### Calibration Files

- **JSON**: 3D Visualizer/RealSense-style camera profiles.
- **YAML/YML**: OpenCV, ROS, stereo and Kalibr-style camera calibration.
- **TXT**: Middlebury `calib.txt`, COLMAP `cameras.txt` and TUM camera text.
- **CONF**: ZED calibration files.
- **Use case**: populate depth conversion intrinsics, distortion and stereo
  baseline settings.

## Color Modes

- **Original**: uses RGB/RGBA data from the file when present.
- **Intensity**: grayscale mapping of scalar intensity/reflectivity values.
- **Intensity (Viridis)**: perceptual color map for scalar inspection.
- **Intensity (Colors)**: blue-green-yellow-red scalar color map.
- **Assigned**: per-file color chosen by the viewer.
- **Palette colors**: manually selected fixed colors.

Intensity color modes affect RGB color only. They do not change point opacity or
filter out low-intensity points.

## Depth Conversion Parameters

- **Focal length**: `fx`, `fy` in pixels.
- **Principal point**: `cx`, `cy` in pixels.
- **Camera models**: pinhole ideal, pinhole OpenCV, fisheye equidistant, OpenCV
  fisheye, explicitly ordered Kannala-Brandt KB3 and Project Aria Fisheye624.
- **Depth types**: Euclidean, orthogonal, disparity and inverse depth.
- **Coordinate conventions**: OpenGL and OpenCV.
- **Stereo options**: baseline and disparity offset.
- **Mono-depth options**: depth scale and depth bias.
