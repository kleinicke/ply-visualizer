# VS Code command reference

Open the command palette and search for **3D Visualizer**. File conversion
commands also appear in supported file context menus. Availability depends on
the selected file and installed extension version.

| Command                              | Purpose                                                                           | Command ID                                |
| ------------------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------- |
| Load Remote URL                      | Download and open a direct file URL; see [remote files](remote-files.md).         | `plyViewer.openRemoteUrl`                 |
| Open with 3D Visualizer              | Open a selected local file in the custom viewer.                                  | `plyViewer.openFile`                      |
| Open PLY Sample…                     | View a repeatable subset of local PLY point clouds in desktop VS Code.            | `plyViewer.openPlySample`                 |
| Open Multiple Point Cloud Files      | Load several local files together for inspection.                                 | `plyViewer.openMultipleFiles`             |
| Open COLMAP Reconstruction           | Choose a COLMAP reconstruction through its dedicated loader.                      | `plyViewer.openColmapReconstruction`      |
| Open DICOM Folder as Volume          | Choose a DICOM series directory and load it as a volume.                          | `plyViewer.openDicomFolder`               |
| Play Point Cloud Sequence (Wildcard) | Choose files using a wildcard and play them as a sequence.                        | `plyViewer.playPointCloudSequence`        |
| Show Timing Output                   | Show the viewer’s loading and timing diagnostics.                                 | `plyViewer.showTimingOutput`              |
| Convert Depth Image to Point Cloud   | Project a TIFF, PFM, NPY/NPZ, PNG or EXR depth image using camera/depth settings. | `plyViewer.convertDepthImageToPointCloud` |
| Load JSON as 3D Pose                 | Interpret a supported JSON pose layout as a 3D pose.                              | `plyViewer.loadJsonAsPose`                |
| Reset All Settings                   | Reset saved extension settings.                                                   | `plyViewer.resetSettings`                 |
| Select Dataset Scene                 | Choose a scene from the dataset integration.                                      | `plyViewer.selectDataset`                 |
| Clear Dataset Cache                  | Clear cached dataset data.                                                        | `plyViewer.clearDatasetCache`             |
| Clear Decoded File Cache             | Delete the decoded copies of LAZ and E57 files.                                   | `plyViewer.clearDecodedCache`             |

Without a selected file, **Convert Depth Image to Point Cloud** takes the image
in the active tab or asks for one. The format-named command IDs of earlier
versions (`plyViewer.convertTifToPointCloud`, `convertDepthToPointCloud`,
`convertNpyToPointCloud`, `convertPngToPointCloud`, `convertExrToPointCloud`) do
the same and keep working in keyboard shortcuts.

LAZ files can reopen in about half the time from decoded copies on disk. This is
off until the setting `plyViewer.decodedCache.maxSizeGB` gives it some space: a
copy takes roughly 1.2 to 4.5 times the size of the original. Copies unused for
30 days are deleted, and the longest unused ones first when space runs out. A
changed file is always decoded again. E57 files are kept too, but gain less.

Depth conversion needs valid camera parameters and a depth/disparity image; it
does not estimate depth from a normal photograph. See the
[depth workflow](viewer-guide.md#depth-and-disparity).

The remote URL input also supports previous/next history using Up/Down and its
arrow buttons. These are input actions, not separate workflow entry points.

MCP tools belong to the Python server and use a separate
[tool catalog](mcp-tools.md); they are not VS Code command IDs.
