# Viewer features and workflows

Start with [opening a file](getting-started.md). The features below belong to
the shared viewer; host-specific commands and input restrictions are described
in the [VS Code reference](vscode-commands.md),
[Python guide](../packages/python/README.md), and [MCP guide](mcp-workflows.md).

## Feature map

| Task                                                                         | Where to start                                       |
| ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| Show or compare loaded objects                                               | Files panel and per-file visibility                  |
| Inspect surfaces, wireframes, points, or normals                             | Per-file display buttons, where available            |
| Inspect RGB, intensity, or numeric labels                                    | Per-file Color selector                              |
| Adjust position, rotation, or scale                                          | Per-file Transform section                           |
| Change viewpoint and rotation center                                         | Camera and Controls tabs; double-click geometry      |
| Measure a distance or path                                                   | Shift-double-click visible geometry                  |
| Convert a depth or disparity image                                           | Depth settings and camera parameters                 |
| Register overlapping scans                                                   | Tools → Align point clouds                           |
| Play a model's animation clips                                               | [Model animation controls](models-and-animations.md) |
| Play a series of point-cloud files                                           | VS Code's Play Point Cloud Sequence command          |
| Record a camera path                                                         | Camera keyframes and recording controls              |
| Inspect point subsets, compare distances, or export selections with an agent | [MCP workflows](mcp-workflows.md)                    |

## Defaults for new files

Open **Info → Defaults for new files** to choose your point size, background,
mouse controls, camera orientation, lighting and units. To reuse the current
point size or background, click the star next to that control.

- Select **Units of the file** for the same point size slider as in **Files**,
  or **Pixels on screen** for a size relative to the fitted view.
- Choose **Back to automatic size** or double-click the default point size
  slider to let the viewer choose the size.
- Choose **Back to 13% background** or double-click the default background
  slider to restore the original gray.
- Choose **Reset defaults** to restore all settings in this section together.
  The button appears when you have changed a default.

## Working with several files

In **Files → Batch edit**, click file names to choose which scans to edit
together. Shift-click a name to extend the selection. Change their point size,
color or display mode while keeping other files in view. Click **Done** to
finish. Outside this mode, Ctrl-click or Cmd-click a name to start selecting.

The checkboxes control visibility. **Show** makes selected files visible and
**Hide** hides them. **Show only** temporarily isolates the selection. Press
Escape to restore the previous view.

To compare versions of the same scan, choose **Compare**. Pin a reference to
keep it visible and use `[` and `]` to step through the others from the same
viewpoint. In comparison the checkboxes pin and unpin files.

## Geometry and colors

Use the display buttons in a file's panel. Point clouds provide point rendering;
meshes can additionally offer surfaces, wireframes, and normals. Native scene
models retain their materials and offer mesh/wireframe controls. A point cloud
with no faces cannot become a surface merely by choosing a mesh mode.

**Info → Check mesh** says whether a mesh is closed, with its surface area and,
for a closed mesh, its volume. It counts open edges, edges shared by more than
two triangles and neighboring triangles that face opposite ways. Corners join
only where their coordinates are identical. glTF scenes are not checked.

The Color selector lists what is present in the loaded data: original RGB,
assigned colors, intensity, or numeric scalar fields. Select an attribute and a
color mapping to inspect its distribution. Whole-number fields named like a
class or label also offer **(Classes)**, which gives every value its own color.
LAS and LAZ classes show their standard names; for other files the viewer does
not infer what a label means. A cloud with such a field but no colors or
intensity, or with an intensity of 0 everywhere, opens in its class colors. So
does a LAS or LAZ scan without colors that has several classes, also when it has
an intensity.

Open **Show classes** below the selector to hide single classes. Shift-click a
class to show it alone, for example only the ground, and again to show all.
Hidden points stay in the file and in exports.

The two numbers below the selector are the values the first and last color stand
for. Type a range to compare clouds on the same scale, choose **2-98%** to leave
out a few outliers, or **Full** for the smallest to largest value in the file.

**Controls → Legend** shows the color ramp with its smallest and largest value,
or the classes present in the file.

Adjust point size to fill gaps or expose individual samples. Double-click or
double-tap a slider to restore its default. Eye-Dome Lighting defaults to Auto;
**Shift+L** cycles Auto, All, and Off. Brightness and gamma controls affect
presentation, so check these before interpreting unusually dark or bright source
colors.

## Scans larger than memory

A cloud-optimized scan (COPC, usually named `.copc.laz`) with more than about
250 million points loads only what the current view shows. The whole scan
appears coarsely first, and zooming in loads more points there. The file's panel
says how many of its points are loaded and whether this view is complete.
Measuring, aligning and saving use the loaded points only.

Smaller scans open whole. To load only the visible detail of COPC scans from 20
million points too, which shows them sooner, tick **Load only visible detail of
large COPC scans** under **Info → Defaults for new files**.

**Points loaded per COPC scan** limits how many points the viewer keeps in
memory at once for each streamed scan. The default is 20 million. Choose 10
million to save memory or 40 million for finer detail. Where the limit leaves
out detail, the viewer draws points up to 3 pixels wide to close the gaps.

### Open a point cloud sample

In desktop VS Code run **3D Visualizer → Open Point Cloud Sample…**. In the
viewer choose **Sample points…** or **Tools → Add point cloud sample…**. Choose
one or more local files and enter a maximum point count or a percentage per
file. You can mix PLY, XYZ, XYZN, XYZRGB, PTS, PCD, LAS, LAZ (including COPC),
E57, KITTI or nuScenes BIN, NumPy point arrays and Stonex X3A/X3R scans.

Files with the same point count and limit use the same row numbers. This lets
you compare results when the point order matches. Invalid coordinates can reduce
the number of visible points. The memory estimate covers the point buffers.
Decoding, transfer and rendering need additional memory.

Text clouds can take time to count. Compressed files may need a full pass
through the data, even for a small sample. An E57 or Stonex sample combines the
scans in the file into a single entry. Open the file normally for separate scans
and photographs, or for adaptive detail in COPC. Use normal opening for meshes,
Gaussian splats and depth images.

Expand a sampled file and choose **Change sample…** to adjust the count or
percentage. To change several samples together, select them in **Batch edit**.
The viewer reads each original file again and keeps your camera and alignment.
**Stop** keeps the current file's previous sample. Files already updated keep
their new samples.

**Save sample as PLY…** saves the points in the sample and includes their
zero-based row numbers as `source_vertex_index` (with a suffix if that name is
taken).

### Reopen LAZ and E57 scans faster

In desktop VS Code, set `plyViewer.decodedCache.maxSizeGB` to allow a local disk
cache. It starts at zero (off). A decoded scan can be several times as large as
the original. The viewer removes older entries when it reaches the limit and
expires unused entries after 30 days.

Deleting the original can leave a copy in VS Code storage. Run **Clear Decoded
File Cache** to remove all cached scans.

## Multiple objects and transforms

Add the files you want to inspect together. Toggle individual visibility, or
Shift-click a checkbox to isolate one object and repeat to restore the group.
Assign contrasting colors when inspecting overlapping clouds.

Expand **Transform** to edit an object's pose. Matrix input in the settings UI
uses row-major order; quaternion and angle-axis inputs are also available.
Transforms affect the displayed object. Verify the resulting position and scale
before exporting or using it for alignment.

MCP matrix arguments use **column-major** order, so transpose a matrix copied
from the settings UI. The [MCP tool reference](mcp-tools.md#transform-3d-object)
describes transform composition and replacement.

## Camera and measurement

Use the selected control scheme to rotate, pan, and zoom; the **Controls** tab
shows its bindings. Double-click geometry to put the rotation center on a
specific feature, making close inspection easier. The **Info** tab then lists
the point's coordinates in the file, its color, intensity and other fields, with
a button to copy the coordinates. Use the camera controls for explicit camera
position and rotation-center coordinates.

Under **Controls → Control Type**, **Classic Trackball** (**I**) is the default.
**Virtual Trackball** (**T**) rolls the scene when you drag near the edge.
Choose **Aim** (**J**) to look around from a fixed position, even with flight
off. Its **Sensitivity** slider also adjusts how fast you turn while flying.

Use the arrow keys to orbit the rotation center. In **Aim**, they turn the
camera in place. Left and Right follow the current view, even when looking
steeply up or down. Hold Up or Down to keep turning past vertical in any mode.
The arrows work while flying and with flight switched off.

Hold **W A S D** to fly in any control mode. **Q** moves down and **E** moves
up. Release the keys to stop. Drag to aim while moving and hold **Shift** to
speed up. Use **Controls → Flight** to adjust speed or turn flight off.

Press **Shift+O** to set the rotation center to the world origin, **Shift+X** to
toggle axes, **P** for screen-space scaling and **Shift+L** to cycle Eye-Dome
Lighting.

Mouse wheels and two-finger scrolling both zoom by default. In Classic
Trackball, open **Controls → Control Type** and choose **Zoom** or **Rotate** to
change the scroll action for both devices. With **Rotate** selected,
Shift-scroll pans and pinch still zooms. In Safari and the JetBrains viewer on
macOS, twist two fingers on the trackpad to roll the view with either scroll
setting.

On a touchscreen, drag one finger to orbit (or look around in Aim) or two
together to pan. Pinch to zoom, twist to roll and double-tap to place the
rotation center.

Shift-double-click visible points to build measurement paths. The first point
measures from the rotation center. **Tools → Measure points** turns picking on
so that a plain double-click adds points instead. Use the measurement controls
to undo points, close a path, or clear measurements. Each segment also shows its
length along X, Y and Z. Distances are in scene units. Do not interpret a
distance as meters unless the source scale is known.

## Keyboard

Press **H** in the viewer to open the Info tab at the complete shortcut list.
Shortcuts are ignored while you type in a field. Tab reaches every control; the
arrow keys switch between the Files, Camera, Controls and Info tabs when one of
them has focus. **Esc** closes a dialog, an error or notice, and the Tools menu,
and returns focus to where it was.

## When a file does not open

The viewer names the file and the reason: an empty file, a file whose content
does not match its extension, or a format it does not read. Depth images are
checked before the camera-parameter dialog appears. When several files of one
load fail, each message is listed; the list stays until you close it or start
another load. A notice rather than an error means the file opened but has
nothing to draw or was cut short.

## Depth and disparity

1. Open a supported depth image or use its VS Code conversion command.
2. Set the image's camera model and intrinsics, including focal lengths and
   principal point where applicable.
3. Choose the correct depth/disparity interpretation, coordinate convention, and
   scale or bias for the source data.
4. Inspect the projected cloud. Return to the parameters if the shape or scale
   is wrong; decoding an image does not establish its calibration.

The depth settings show the distance the image covers ("Depth from 0.4 m to 8.2
m"), so a wrong scale is easy to see. For PNG depth, pick how the values are
stored from a list (millimetres, KITTI, TUM RGB-D and others) or enter a number.

**Euclidean** measures the distance along each viewing ray. **Orthogonal**
measures Z along the camera axis. **Inverse Depth** uses 1/Z. For rectified
stereo, **Disparity** gives Z in metres as
`fx × (baseline in mm / 1000) / (disparity + offset)`. Use pixels for fx,
disparity and offset. A constant disparity should produce a flat plane.

Depth inputs include TIFF, PNG, PFM, DPT, NPY/NPZ, and EXR. Supported camera
options include pinhole and fisheye variants. A normal color photograph is not a
depth map. This workflow does not estimate depth from RGB.

For an [MPI Sintel depth map](https://sintel.is.tuebingen.mpg.de/depth)
(`.dpt`), choose **Convert Depth Image to Point Cloud** and use the matching
camera parameters. The file contains one float32 depth in metres per pixel, with
no camera intrinsics. Optical flow (`.flo`) uses the same signature but stores
two components per pixel and cannot be opened as depth.

### Open a stereo example in VS Code

Run **Select Dataset Scene** from the Command Palette, choose Middlebury or
ETH3D, then choose a scene. The viewer uses the calibration and left image that
belong to the disparity map. A check mark means the files are cached locally.
You can reopen those scenes offline.

Middlebury downloads the three files for the selected scene. ETH3D distributes
the images and disparity maps in two archives, so the first download also caches
the other available training scenes. You can cancel the download from the
progress notification. To remove both datasets from extension storage, run
**Clear Dataset Cache** and confirm **Clear Cache**.

## Alignment

Load overlapping point clouds, then open **Tools → Align point clouds**. Choose
an anchor and the alignment/refinement workflow. Scene-wide operations work
across the loaded clouds; the per-file registration panel supports correcting a
single pair using automatic alignment, ICP, or picked correspondences.

ICP works best when the initial poses are already close. Correspondences need
matching landmarks on the two clouds. Inspect the overlap after alignment and
check per-cloud outcomes before accepting a multi-cloud result. The
[MCP alignment workflow](mcp-workflows.md#align-and-compare-clouds) explains the
agent interface and its job-status behavior.

## Splats, volumes, and reconstruction data

Gaussian splat files open as splats; **Points** shows them as colored points
instead. A 3DGS PLY shows its points until the splats are ready. Its Y axis
points down, so the view starts turned over and the scene stands upright; the
coordinates stay as they are in the file. Press **Y** if a file was already
turned. SPZ, SPLAT, KSPLAT, and SOG containers use the splat renderer. Use **Max
splat size** to limit oversized background splats. In **Points** mode, color the
centers by `opacity` to inspect stray points where that attribute is available.

Volume inputs have their own controls for presentation and slicing. In VS Code,
**Open DICOM Folder as Volume** opens a series from a directory. **Open COLMAP
Reconstruction** opens reconstruction data through its dedicated command. These
are distinct workflows from projecting a single depth image.

## Three kinds of playback

- **Model animation:** play clips stored in GLTF/GLB, FBX, or Collada files. See
  [models and animations](models-and-animations.md).
- **Point-cloud sequence:** use VS Code's **Play Point Cloud Sequence
  (Wildcard)** command to select a file sequence, then use its playback
  controls.
- **Camera path:** add camera keyframes, move to another viewpoint, and add
  more. Set travel/dwell times and loop behavior, preview the path, then use the
  recording controls to export a video in the available browser format.

MCP's `control_3d_video` manages camera-keyframe previews. It does not export
video or control a model's embedded animation clips.

## Automation and repeatable inspection

The Python API opens files or point arrays, supports local notebooks, and can
update training previews while retaining the camera. See the
[Python guide](../packages/python/README.md) for batches, target overlays,
vector arrows, and removable layer-inspection hooks.

MCP adds programmatic inspection, picking, measurements, selections, saved scene
states, comparisons, and subset export. These capabilities have explicit tool
arguments rather than requiring an agent to manipulate the viewer's settings
panel. Start with the [task walkthroughs](mcp-workflows.md).
