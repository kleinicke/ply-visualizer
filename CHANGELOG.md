# Change Log

## [1.10.0]

### What works differently now

- **Explorer menu:** all right-click entries are in a **Visualizer** submenu,
  shared with the Scientific Image Visualizer. One command, **Convert Depth
  Image to Point Cloud**, replaces the ones per format.
- **Gaussian splat PLY** files open upright and as splats. The **Points** button
  shows them as points.
- **PCD** files open with the Z axis pointing up.
- **Scans without colors** open in class colors when they have several classes.
- **Eye Dome Lighting** also shades point clouds without colors in OBJ, glTF and
  GLB files.
- **Distances** have no unit for files that name none, except scans, which stay
  in metres. LAS and LAZ files in feet read in feet.
- **16-bit PNG depth images** are no longer 1000 times too large. A value you
  entered to correct for this has to be changed back.
- Point size, orientation, mouse controls, background and more can be set once
  for all files under **Info → Defaults for new files**.

### All changes

- Explain what to do when the computer provides no WebGL (VS Code on a machine
  without a graphics card): start VS Code with `--enable-unsafe-swiftshader`.
- Fix 16-bit PNG depth images coming out 1000x too large: stored values are now
  divided by the PNG setting once, so a millimetre PNG at the default 1000 gives
  metres, as documented. The setting is now labelled **PNG stored steps per
  metre** and shows the resulting resolution (e.g. "1 step = 1 mm (16-bit max
  65.5 m)"). Disparity PNGs are unchanged.
- Fix binary STL facet colours (VisCAM/SolidView and Materialise Magics)
  blending into each other where facets meet: each facet now keeps its own flat
  colour. Uncoloured STL files load exactly as before.
- Open files in VS Code's Restricted Mode: a dataset folder no longer has to be
  trusted before its 3D files can be viewed. The tools for AI agents still need
  a trusted folder.
- Stop labelling every measured distance in metres. STL, OBJ, OFF and other
  models that store no unit, and gaussian splats, show plain numbers: a 50 mm
  STL cube used to read "50.000 m". STEP, IGES and AMF read in millimetres, and
  FBX and NRRD in the unit the file names.
- Show a model's dimensions along X, Y and Z in the Info tab, in the file's unit
  where it is known.
- Double-clicking a point lists its coordinates, color, intensity and other
  stored values in the Info tab, with a button to copy the coordinates.
  Georeferenced clouds show the real coordinates.
- Stop a file while it loads with the new **Stop** button, which frees the
  memory it had taken. Closing the tab stops it too; VS Code used to decode the
  file to the end. For very large point clouds the loading view shows roughly
  how much memory they need.
- Open LAZ files with colors or intensity faster (point formats 6 to 10): GPS
  time, classification and the other attributes load when you first use them.
- Open LAZ files 12 to 18% faster with an improved decoder.
- ASCII PLY point clouds opened in VS Code keep every column (confidence, labels
  and others) for coloring, as the website already did. Float colors stored as 0
  to 255 are no longer shown as white, and a PLY or PCD that is cut short says so.
- Color LAS classes and segmentation labels with one distinct color per value:
  choose **(Classes)** in the Color selector. LAS and LAZ scans without color
  open that way when they have several classes, instead of in their intensity.
- The legend shows a color ramp with the smallest and largest value, or the
  classes in the file with their names for LAS and LAZ.
- Measurements list each segment's length along X, Y and Z.
- **Check mesh** in the Info tab says whether a mesh is closed, with its surface
  area and volume, and counts what keeps it from being closed.
- Set the value range that intensity and other scalar colors span, or leave out
  the lowest and highest 2%.
- Gaussian splat PLY files open upright instead of upside down. Their
  coordinates are unchanged.
- Point clouds with a class or label field but no colors or intensity (or an
  intensity of 0 everywhere, as in many LAZ files) open in class colors instead
  of one flat color.
- Depth images show the distance they cover, so that a wrong scale is easy to
  see. PNG depth offers the scales of KITTI, TUM RGB-D and other common sources.
- Point clouds whose colors are all 0, such as LAS files that were never
  colored, open by intensity or class instead of completely black. **Original**
  still shows the stored black.
- Show or hide single classes of a cloud in class colors, for example only the
  ground.
- Save a screenshot with 2 or 4 times the pixels per side.
- One command, **Convert Depth Image to Point Cloud**, replaces the separate ones
  for TIFF, PFM, NPY/NPZ, PNG and EXR. Shortcuts set for those keep working.
- Say in plain words what is wrong with a cut off or damaged GLB or glTF file,
  and report a damaged depth image before asking for camera parameters.
- **Defaults for new files** in the Info tab: choose the point size, camera
  orientation, mouse controls, Eye Dome Lighting, background and gamma
  correction every file opens with. The star beside a point size or the
  background makes the current value the default.
- Choose the unit of distances for files that name none, for one view or as a
  default: metres, centimetres, millimetres, feet, US survey feet or inches.
- LAS and LAZ files whose coordinate system is in feet read in feet. Their
  distances used to be labelled as metres.
- Open COPC scans (`.copc.laz`) with more points than fit into memory: the viewer
  loads the points the current view shows, says how many that are, and loads more
  as you zoom in. A new default does the same for scans from 20 million points.
  Another sets how many points are loaded at once: 10, 20 or 40 million.
- Gaussian splat PLY files open as splats, like SPZ and SPLAT files. The
  **Points** button still shows them as points.
- PCD files open with the Z axis pointing up, unless another camera orientation
  is chosen under Defaults for new files.
- Point Picking, Point Rendering and Performance moved under a closed
  **Advanced** heading at the end of the Controls tab.
- The axes and camera buttons say **Show** or **Hide**, whichever they do next,
  instead of Toggle or always Show.
- Lighting labels and loading errors say mesh or 3D data instead of PLY, because
  they apply to every mesh or file format.
- VS Code: files added with **+ Add Point Cloud**, added by path or dropped onto
  the viewer now load exactly like opened ones. NRRD volumes and JSON poses can
  be added every way, NPY point clouds are no longer taken for depth images,
  dropped XYZN and XYZRGB files load, ASCII Gaussian splat PLYs keep their
  colours, and an added or dropped OBJ gets its own materials.
- VS Code: ASCII PCD files keep extra columns such as `ring` when opened, and a
  file that cannot be added is reported in the viewer instead of a popup.
- VS Code lists an STL file under its own name instead of `<name>_mesh.ply`.
- Saving any file as PLY suggests a name that ends in `.ply`; a point cloud
  opened from `scan.xyz` used to suggest `scan.xyz`.
- JSON poses may contain `-Infinity`, which reads as a missing coordinate.
- Website and JetBrains: a PCD file's `VIEWPOINT` now places the cloud, as it
  already did in VS Code, and JSON poses may contain `NaN` and `Infinity`.
- Reopen LAZ files in about half the time, and E57 files a little faster, from
  decoded copies on disk. Off by default: set **Decoded Cache: Max Size GB** to
  the disk space it may use. **Clear Decoded File Cache** deletes the copies.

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
