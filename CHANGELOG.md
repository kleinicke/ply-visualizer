# Change Log

## [1.10.0]

- Open large PLY, XYZ, LAZ and E57 point clouds faster and use less memory.
  Cancel a load with **Stop** or close the tab.
- Explore COPC scans larger than memory. The viewer loads more detail as you
  zoom in. Use **Open Point Cloud Sample…** to compare the same rows
  across large point clouds in different formats and change the sample size later.
- Double-click a point to see its coordinates, color and other stored values
  in **Info**. Copy its coordinates with one click.
- Color points by class, hide individual classes and adjust the range for
  intensity and other values. Scans without RGB colors can open in class colors.
- Save your preferred point size, background, camera orientation and mouse
  controls under **Info → Defaults for new files**. **Reset defaults** restores
  the original settings.
- Check whether a mesh is closed and see its surface area and volume. Distance
  measurements now use the file's units when available.
- Open Gaussian splat PLY files upright as splats. Choose **Points** to see
  their centers. PCD files now open with Z pointing up.
- Compare several versions of a scan from the same viewpoint. Pin a reference
  and step through the others, or use **Batch edit** to adjust files together.
- Gaussian splats keep their colors beside shaded clouds. The **All Sizes**
  slider keeps a steady range as you drag.
- Fly with **W A S D** and **Q E** in any control mode. Use the arrow keys
  to orbit or choose **Aim** to look around in place. In Classic Trackball,
  choose **Scroll action → Rotate** to orbit by scrolling. Drag two fingers
  on a touchscreen to pan.
  Thanks to [@deivse](https://github.com/kleinicke/ply-visualizer/pull/16)
  for comparison, navigation and sampling, and for the splat and slider fixes.
- Open Draco-compressed glTF models and use the photographs in E57 scans to
  color their points.
- Convert depth images faster and open Sintel `.dpt` files. Saved camera
  settings now apply on the first view.
- Fix the scale of 16-bit depth PNGs. If you adjusted the scale to compensate,
  set **PNG stored steps per metre** back to 1000 for millimetre data.
- Find the Explorer commands under **Visualizer**. **Convert Depth Image to
  Point Cloud** works for all supported depth formats.
- Fix files that stalled while loading and keep extra point attributes when
  opening, dropping or adding files to a scene.

## [1.9.0] - 2026-10-21

- Add support for animations for GLTF, GLB, FBX, DAE (Collada), 3DS
- Create jetbrains version, standalone tauri app, python, rest and mcp interface
- open remote files
- Provide AI Agents the commands to use the tools
- Memory and loading time improvements for all formats
- Speedup depth image to point cloud conversion
- Add VSCode Web extension support

## [1.8.0] - 2026-08-28

- Add Kitti's .bin file support
- Add Gaussian Splatting support
- Add unofficial Stonex x3r lidar scanner support, improve e57 support
- Depth images are now decoded only by the Rust/WASM decoder; the geotiff.js
  fallback is gone. TIFF support gains tiled and planar layouts, sub-byte bit
  depths (10/12/14-bit), ...
- Add EXR depth images

## [1.7.0] - 2026-07-17

- Internal refactoring - move to svelte
- Speedup for computing point clouds out of depth
- Add double click onto empty region to automatically fit to point cloud
- Color point clouds by any extra PLY scalar property (e.g. confidence, error)
  via Viridis/Gray colormaps in the Color dropdown
- Add Clip Planes (near / far), Save Screenshot (PNG) and Copy Camera JSON
  (position/target/up/fov) to the camera tab
- Add LAS/LAZ and E57 file formats
- Finally Inverse Camera Rotation
- Add video mode
- Add distance measurement paths

## [1.6.0] - 2026-06-07

- Visualizing points as round points instead of squares
- Add support for intensity values (for ply, pcd, pts and xyz)
- Speedup during loading of point clouds using rust decoders and strongly
  modifying loading routines

## [1.5.0] - 2026-05-02

- Fix pts, psd and xyz implementation to support bigger point clouds
- Add Eye-Dome Lighting
- Add brightness sliders for objects and background
- Drop an additional pc using shift plus drag and drop into the scene.

## [1.4.0] - 2025-11-24

- **Npy point clouds**: Add support for npy point clouds (dimension [...,3])
- **Collapsible File Items**: Added collapse/expand arrows to each point cloud,
  mesh, pose, and camera entry for cleaner UI organization
- **Resizable Panel**: Main UI panel can now be resized by dragging from the
  bottom edge
- **Distance Measuring**: Measure the distance between a shift double click
  selected point and the rotation center
- **24 bit mode**: Can convert 8 bit rgb images into 24 bit depth images to
  display as a point cloud
- **Name adaptation** Now the extension is called: 3D Point Cloud and Mesh
  Visualizer (PLY, ...)

## [1.3.0] - 2025-09-16

- Add easier selection of material
- Add support for fx, fy, cx, cy, disp offset, bias and scale and inverse depth
  support for depth images
- Add support for different camera distortion models for depth to point cloud
  conversion: Pinhole + OpenCV Distortion, Fisheye + OpenCV Distortion and
  Fisheye Kannala-Brandt
- Option to load calibration files (experimentally)
- Improve performance (for occluded points, idle state and removing transparency
  by default)

## [1.2.0] - 2025-08-25

- Add support for pfm depth/disparity predictions
- Add support for npy/npz depth/disparity predictions
- Add support for stl files
- Add support for pcd files (Point Cloud Data format)
- Add support for pts files (Point Cloud format)
- Add support for off files (Object File Format)
- Add support for gltf/glb files (3D model formats)
- Add support for some camera position profiles
- Add support for some body pose estimations
- Easier application of translation, quaternion or angle axis.
- The name of the extension is now: 3D Point Cloud Visualizer (PLY, ...)

## [1.1.0] - 2025-08-11

- Add support for obj files
- Add experimental Arcball camera rotation
- Add experimental pose estimation support
- Improve support for ply mesh files
- Fix gamma correction issues
- Add button toggling fixes

## [1.0.0] - 2025-08-04

- Improve Readme
- Add some tests

## [0.0.14] - 2025-07-23

- **Added Rotation Center Controls**: New "Modify Rotation Center" button in
  camera panel with coordinate display and editing dialog
- **Enhanced Camera Control Status**: Added visual indicator showing currently
  active camera control mode (Trackball, Orbit, etc.)
- **Fixed Matrix Formatting**: Ignores all additional symbols when interpreting
  a matrix, only focusses on the numbers.
- **Improved Camera Rotation Logic**: Fixed camera positioning relative to orbit
  controls target for stable rotation behavior

## [0.0.13] - 2025-07-18

- Add improved TIF to point cloud support for multiple depth types: Euclidean,
  Orthogonal, and Disparity
- Remove additional gamma correction
- Improved error messages and TIF processing stability
- Enhanced TIF controls UI with color mapping support

## [0.0.12] - 2025-07-17

- Added TIF to Point Cloud conversion feature
- Support for pinhole and fisheye camera models
- Interactive camera parameter prompts
- Seamless integration with PLY visualization workflow

## [0.0.11] - 2025-07-16

- Added multi-file support for simultaneous PLY visualization
- Implemented file management with visibility controls
- Performance optimization with binary data transfer
- Advanced camera controls and coordinate conventions
- Renamed the extension (that historical name has since been superseded)

## [0.0.1] - 2025-06-29

- Initial release of PLY Visualizer extension
- Support for PLY file visualization using Three.js
- Interactive 3D controls and multiple rendering modes
- Complete PLY parser with ASCII and binary format support
