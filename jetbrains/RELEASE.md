# 3D JetBrains release plan

Progress and remaining gates are recorded in [VALIDATION.md](VALIDATION.md).

## Before an update

1. Build the standalone ZIP and verify it against the target IDE. Gradle
   defaults to the local installation. See
   [build instructions](README.md#build-and-try).
2. Test the ZIP in a clean IDE. Open and reopen files, add another model,
   rotate, zoom, measure and toggle visibility. Test file picking, drag and
   drop, save, cancel, overwrite and recovery after a failed read.
3. Check that defaults survive a restart and that reopening a file starts a
   fresh scene. Test previews, companion files and large point clouds.
4. Verify representative files from each advertised format family and record the
   IDE and OS versions tested. Run the [live checks](README.md#checks).
5. Review the Marketplace description, screenshots, changelog, license notices
   and support links. Sign and verify the archive before updating the
   [existing listing](MARKETPLACE.md).

## Documentation

Keep the feature overview, illustrations and general concepts shared. Keep
installation, file-opening commands, shortcuts and limitations
platform-specific. Document host limitations in the plugin README and listing.

Sources:
[Publishing a plugin](https://plugins.jetbrains.com/docs/intellij/publishing-plugin.html)
and
[JCEF integration](https://plugins.jetbrains.com/docs/intellij/embedded-browser-jcef.html).

## 0.1.3 macOS scroll adapter

Plain Mac wheel events are consumed before JCEF OSR conversion and delivered
once as precise pixel wheel events to the existing viewer controls. Other
platforms and modified gestures retain their existing path. The shared engine
and VS Code controls are unchanged.

Java tests and signing checks pass.
`node jetbrains/scripts/check-scroll-ide.mjs` checks 60-event scroll sequences
in each direction in actual PyCharm JCEF, verifying one delivery per event and a
decaying camera tail. This exercises the DOM relay and camera, not physical
trackpad input; user verification remains.

## 0.1.4 IDE startup shell

Both IDE wrappers remove the website welcome mount point before loading HTML.
The shared welcome component also checks the host before mounting, and its
visibility state stays disabled in both IDEs. Website startup retains the
welcome message and examples. JetBrains retains the hidden file input used by
its bridge.

Three browser startup checks pass (JetBrains query, simulated VS Code API,
standalone). A MutationObserver verifies that no welcome DOM briefly mounts. The
VS Code extension builds successfully; its installed extension is unchanged.
JetBrains Java tests, package signing and signature verification pass.

## 0.1.5 large PLY file transfer

Reproduced on test_pc7.ply in actual PyCharm JCEF: response.blob() fails, while
response.arrayBuffer() receives HTTP 200 and all 24,513,927 bytes. The bridge
now reads bytes directly and reports the loading stage and HTTP failures.
Transfer diagnostics are also forwarded to idea.log with the prefix
`[3D Visualizer] IDE file transfer failed`. Use Help → Show Log in Finder for
the regular IDE; the isolated profile writes
build/current-ide-check/log/idea.log.

Regression: `node jetbrains/scripts/check-large-file-ide.mjs 1634248` with
test_pc7.ply open in the isolated IDE. Checks original open, reload, point
count, and injected HTTP-error diagnostics followed by recovery.
