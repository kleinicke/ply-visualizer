# Design experiments

Some design changes are built but switched off, so they can be compared in the
real viewer before one is kept or dropped. Every switch is off by default, and
with all of them off the viewer behaves exactly as before. The list lives in
`engine/src/experiments.ts`; `src/test/suite/experiments.test.ts` checks that
the VS Code settings and the registry agree.

## Turning them on

- **VS Code:** Settings, search for `plyViewer.experiments`, or Controls tab ›
  Design experiments › "Open experiment settings…". Changes reach open viewers
  immediately.
- **Website and JetBrains:** Controls tab › Design experiments, one checkbox per
  switch. The website also accepts `?experiments=all` or a comma-separated list
  such as `?experiments=zoomSafeLayout,pageLandmarks`. The choice is kept in
  local storage.

## The switches

| Switch               | Hosts | What changes                                                                                                                 | Where to look                                      |
| -------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `pageLandmarks`      | all   | A hidden "3D Visualizer" heading; the welcome card and the loading and error overlays become named regions. Nothing visible. | Screen reader or the accessibility tree.           |
| `edlLabelsMatchText` | all   | Screen readers read the Eye Dome Lighting buttons by their visible text plus the shortcut E. Nothing visible.                | Screen reader.                                     |
| `zoomSafeLayout`     | all   | At 200% page zoom or in a narrow window, the welcome card moves beside or below the panel instead of under it.               | Zoom to 200% or narrow the window to about 640 px. |

## Already decided

- Kept and now normal behaviour: Eye Dome Lighting Auto shades every uncoloured
  point cloud, including point-only OBJ and glTF/GLB point primitives.
- Dropped: the light canvas in light themes the arrow on the active tab, and a
  keyboard-shortcuts entry in Tools (H still opens the list).

## Decisions that are not switches

- **README text:** wording only; decide when the kept switches are known.
- "+ Add File" and the visible focus ring were already applied.

## Removing an experiment

Keep it: make the behaviour unconditional, delete its `experimentOn` checks and
its entry in `engine/src/experiments.ts` and `package.json`, and update this
page. Drop it: delete the same entries and the code behind them.
