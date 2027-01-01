# 3D Visualizer

Open point clouds, meshes, Gaussian splats and depth images in VS Code or
[in your browser](https://3d.f-kleinicke.de). Compare scans, inspect individual
points and measure distances.

![Depth image converted to a point cloud](https://github.com/kleinicke/ply-visualizer/releases/download/v1.0.0/disp2pc.gif)

## Getting started

Open a 3D file, or right-click it in Explorer and choose **Visualizer → Open
with 3D Visualizer**. Use **Open Multiple Point Cloud Files** to compare files
in the same scene.

- Double-click a point to center the view and inspect its coordinates and
  attributes in **Info**.
- Shift-double-click to measure a path. Choose the units if the model leaves
  them unspecified.
- Use the **Color** selector to switch between RGB, intensity, classes and other
  point attributes. You can hide individual classes.
- Set your preferred point size, background and mouse controls in **Info →
  Defaults for new files**. Choose **Reset defaults** to restore the original
  settings.

## Supported formats

| Data                    | Formats                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| Point clouds            | PLY, XYZ, XYZN, XYZRGB, PCD, PTS, NPY, LAS, LAZ, COPC, E57, KITTI/nuScenes BIN, Stonex X3A/X3R (experimental) |
| Tables and height grids | CSV, TSV, TXT, ASC                                                                                            |
| Meshes and CAD          | PLY, OBJ, STL, OFF, glTF, GLB, FBX, DAE (Collada), 3DS, 3MF, AMF, WRL, STEP, IGES, BREP                       |
| Gaussian splats         | 3DGS PLY, SPZ, SPLAT, KSPLAT, SOG                                                                             |
| Depth and disparity     | TIFF, PNG, PFM, Sintel DPT, NPY, NPZ, EXR                                                                     |
| Volumes                 | NRRD, NHDR, DICOM series                                                                                      |
| Poses and cameras       | JSON body poses (experimental), [camera profiles](CAMERA_CALIBRATION_FORMATS.md)                              |

Use **Open With…** for BIN files, tables and height grids. For a DICOM series,
run **Open DICOM Folder as Volume**. For a supported JSON pose, choose
**Visualizer → Load JSON as 3D Pose**. See the
[format reference](SUPPORTED_FORMATS.md) for supported layouts, including NumPy
arrays and companion files.

## Compare and inspect

Shift-click a visibility checkbox to isolate a scan. Shift-click it again to
restore the previous visibility settings. For several versions of a scan, choose
**Files → Compare**, pin the original and step through the others with `[` and
`]`. Press Escape to finish.

![Comparing two point clouds](https://github.com/kleinicke/ply-visualizer/releases/download/v0.0.14/load2.gif)

- **Large scans.** Explore COPC files larger than memory by loading detail as
  you zoom. For a large point cloud, run **Open Point Cloud Sample…** and choose
  how many points to keep. Use **Stop** to cancel a load.
- **Meshes.** Switch between surfaces, wireframes, points and normals. **Check
  mesh** in the Info tab reports surface area, volume and whether the mesh is
  closed.
- **Gaussian splats.** Switch between the rendered splats and their centers.
  Pick points and measure distances in either mode.
- **Eye-Dome Lighting.** Press `Shift+L` to change the shading and bring out the
  shape of scans without colors.

![Eye-Dome Lighting on an uncolored scan](https://github.com/kleinicke/ply-visualizer/releases/download/v1.0.0/EyeDome.gif)

## Convert a depth or disparity image

Right-click the file in Explorer and choose **Visualizer → Convert Depth Image
to Point Cloud**. Set the depth type, camera parameters and scale. For a depth
PNG stored in millimetres, use 1000 stored steps per metre.

To try a calibrated example, run **Select Dataset Scene** in VS Code and choose
a Middlebury or ETH3D scene. The viewer loads the disparity map with its camera
calibration and color image. See the
[depth guide](docs/viewer-guide.md#depth-and-disparity).

## Documentation

Start with the [viewer guide](docs/viewer-guide.md) for controls, measurements,
scan alignment and camera recording. There are also guides for
[models and animations](docs/models-and-animations.md),
[remote files](docs/remote-files.md) and
[VS Code commands](docs/vscode-commands.md).

- Install from the
  [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=kleinicke.ply-visualizer)
  or [Open VSX](https://open-vsx.org/extension/kleinicke/ply-visualizer).
- Try the [website](https://3d.f-kleinicke.de),
  [JetBrains plugin](jetbrains/README.md) or
  [desktop preview](apps/desktop/README.md).
- Use the [Python package and command line](packages/python/README.md) with
  `uv add 3d-visualizer`, or connect to the
  [local MCP server](packages/python/MCP.md).

[Report an issue or suggest a format](https://github.com/kleinicke/ply-visualizer/issues).
An example file helps reproduce problems.
