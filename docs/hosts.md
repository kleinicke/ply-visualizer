# Where each feature works

Every host runs the same viewer and the same decoders, so a file that opens in
one host is drawn the same way in the others. What differs is the layer around
the viewer: how files arrive, which helpers can reach neighbouring files, and
what is remembered between sessions.

| Capability                                   | VS Code desktop                                            | VS Code for the Web            | Website                                              | JetBrains IDEs                                              | Desktop app (preview)        |
| -------------------------------------------- | ---------------------------------------------------------- | ------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------------- |
| Formats                                      | All, plus KITTI `.bin` and text tables as optional editors | Same, including STEP/IGES/BREP | All, by picking or dropping files                    | All primary formats; text tables and `.bin` are not claimed | Shared decoders              |
| Model buffers and textures                   | Read from beside the model                                 | Read from the workspace        | Pick or drop them with the model, or drop the folder | Read from the model's folder                                | Read from the model's folder |
| Load MTL, color image, calibration           | VS Code file dialog                                        | VS Code file dialog            | Browser file picker                                  | Browser file picker                                         | Not verified                 |
| Dropping a folder                            | Explorer drag                                              | Explorer drag                  | Opens a model with its files, or the folder's scans  | Not verified in the IDE                                     | Not verified                 |
| Large files                                  | Streaming worker pool                                      | Whole-file transfer            | Whole file in a worker                               | Whole file from the IDE                                     | Bounded cache                |
| Datasets, DICOM folders, archive recolouring | Yes                                                        | Desktop only                   | No                                                   | No                                                          | Partial                      |
| Point-cloud alignment                        | Yes                                                        | Yes (WebAssembly)              | Yes                                                  | Shared viewer controls; not yet verified in the IDE         | Shared viewer controls       |
| Default depth settings, camera convention    | Kept by VS Code                                            | Kept by VS Code                | Kept in the browser                                  | Kept for the IDE session                                    | Session                      |
| Camera and scene state on reopen             | Restored                                                   | Restored                       | n/a                                                  | Not restored                                                | Session                      |

See [VS Code for the Web](web-extension.md), the
[JetBrains preview](../jetbrains/README.md) and the
[desktop preview](../apps/desktop/README.md) for each host's details.
