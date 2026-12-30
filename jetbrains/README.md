# 3D Visualizer for JetBrains

This builds a standalone 3D plugin from this repository's engine. It does not
need the TIFF repository or bundle an image viewer. The VS Code extension and
website retain their builds.

The plugin logo in `src/main/resources/META-INF/pluginIcon.svg` is a vector
adaptation of the repository's `icon.png`: the same blue/turquoise dotted logo
used by VS Code. Keep this branding aligned when updating either asset. Gradle
includes it automatically in future plugin distributions.

The Marketplace description is generated from the repository's root `README.md`,
the same source used by the VS Code listing. The Gradle `prepareDescription`
task renders Markdown to HTML and resolves relative links to GitHub before
`patchPluginXml` embeds it. Edit the root README to update both listings;
`build/marketplace-description.html` can also be copied into the Marketplace
description editor for an existing release.

## Build and try

Use Node 24, the root npm dependencies (`npm ci`), JDK 21 and a local IDE. The
build uses the bundled compiler in a macOS IDE app. Gradle builds against
`/Applications/PyCharm.app` by default. Pass `-PlocalIde=/path/to/IDE` to choose
another installation.

```sh
cd jetbrains
./gradlew test buildPlugin
./gradlew runIde
```

Without a local IDE, `scripts/test-host.sh` compiles and runs the tests for the
IDE-independent host classes with a plain JDK; CI runs it on every build.

The default test project is `../../test_data`. Override it with
`-PviewerTestProject=/path/to/examples`. The development IDE uses a separate
sandbox under `build/idea-sandbox`; JCEF debugging uses port 9224.

To test the ZIP, choose Settings → Plugins → gear menu → Install Plugin from
Disk. Select the newly built `ply-visualizer-jetbrains-<version>.zip` in
`build/distributions`. Remove the earlier combined image/3D prototype from the
test IDE first to avoid competing editors.

Identity: `de.kleinicke.plyvisualizer`, displayed as **3D Visualizer**. This is
the published Marketplace identity, independent of the VS Code extension ID.

## IDE compatibility

The plugin requires build 243 (2024.3) or newer and a JCEF-enabled runtime.
There is no `until-build` limit. The optional JCEF dependency supports the
separate browser plugin introduced in 2026.2. Use `./gradlew verifyPlugin` to
check the local IDE or specify another installation for verification.

```sh
./gradlew verifyPlugin -PverificationIde=/Applications/PyCharm.app
```

Each run checks one IDE. See [validation](VALIDATION.md) for the versions
tested.

## Scope and current limitations

`formats.json` records associations generated from the VS Code manifest.
Registration is not a claim that every format is release-validated.

- Local selected files are delivered to the existing Svelte/Three.js viewer.
- Website legal links, analytics and installation metadata are removed from the
  embedded build only.
- Buffers and textures referenced by glTF, FBX, DAE, 3DS and WRL models are read
  from the model's folder or its subfolders (`companion/` endpoint, limited to
  companion suffixes). OBJ materials and detached volumes are not resolved yet;
  prefer self-contained fixtures for those.
- Use **Tools → Convert Depth Image to 3D…** to open a TIFF, PNG, PFM, DPT, EXR,
  NPY or NPZ depth image. The IDE leaves generic BIN, JSON and detached NHDR
  files to other editors.
- Viewer preferences (defaults for new files, theme, default depth settings,
  camera convention) carry across editors and IDE restarts; camera and scene
  state are not restored when an editor is closed and reopened.
- File picking, multi-object workflows, save/export/cancel/overwrite, large
  files and all claimed format families need explicit release-candidate
  validation.

No image-specific status widgets or Mac image pan/pinch adapters are included.
3D interaction uses the existing 3D engine controls.

## Checks

See [current release-candidate validation](VALIDATION.md) for completed checks,
the tested IDE builds and remaining release checks.

```sh
node scripts/register-formats.mjs --check
./gradlew test buildPlugin
./gradlew verifyPlugin
JAVA_HOME=/path/to/jdk-21 node scripts/smoke-viewer.mjs /path/to/points.ply /path/to/mesh.stl
```

The smoke check opens and reopens each supplied file through the Java resource
server and Chromium. For the IDE’s embedded browser, open only
`engine/examples/example-point-cloud.ply` in the isolated `runIde` window and
run the following checks from the repository root. They use port 9224 by
default. Set `JCEF_ENDPOINT` for another test instance.

```sh
node jetbrains/scripts/check-large-file-ide.mjs 40256
node jetbrains/scripts/check-scroll-ide.mjs
node jetbrains/scripts/check-live-ide.mjs
```

The first check verifies the point count on open, on reload and after recovery
from a simulated HTTP error. For another point cloud, replace `40256` with its
expected count. The last check adds `testfiles/stl/test_cube_ascii.stl` and
exercises measurements.

See the [release checklist](RELEASE.md) before publishing. The repository's
[license](../LICENSE) applies. Review the dependency notices for each release.
