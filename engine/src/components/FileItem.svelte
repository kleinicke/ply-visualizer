<script lang="ts">
  import { viewerDefaultsState } from '../state/viewerDefaults.svelte';
  import CopcStatus from './CopcStatus.svelte';
  import ClassList from './ClassList.svelte';
  import ColorRange from './ColorRange.svelte';
  import { hasPointSize, pointSizeLimit, pointSizeTargets } from './pointSizeControls';
  import { pointSizeText } from '../utils/pointSizeText';
  import { parseUserNumber } from '../utils/userNumber';
  import { longPressFileReorder } from './longPressFileReorder';
  import type { FileItemHost, FileRow } from './fileListTypes';
  import ModelAnimationPanel from './ModelAnimationPanel.svelte';
  import { filesState } from '../state/files.svelte';
  import { requestFileColors } from './fileColorChoice';
  import { runWithFileActivity } from '../fileActivity';
  import { getPointCloudColorOptions } from '../colorOptions';
  import { assignedColorIndex } from '../colorMode';
  import { ensureKeyboardModifierTracking, isShiftPressed } from '../keyboardModifiers';
  import { getRenderModeOptions } from '../renderModeOptions';
  import { batchModes, editIndices, modeActive, setMode } from '../comparison/batch';
  import CameraFrameList from './CameraFrameList.svelte';
  import E57CorrectionPanel from './E57CorrectionPanel.svelte';
  import DepthSettingsPanel from './DepthSettingsPanel.svelte';
  import TransformSection from './TransformSection.svelte';
  import VolumePanel from './VolumePanel.svelte';
  import {
    setStonexImageDistortion,
    setStonexImagesVisible,
    setStonexScannerVisible,
  } from '../visualization/stonexCameras';
  import {
    DEFAULT_STONEX_COLOR_CORRECTION,
    normalizeStonexColorCorrection,
    type StonexColorCorrection,
  } from '../visualization/stonexColorCorrection';

  let { host, row, label }: { host: FileItemHost; row: FileRow; label?: string } = $props();
  const comparison = $derived(host.comparison.state);
  const selected = $derived(comparison.selected.includes(row.entry.id));
  const solo = $derived(comparison.open && comparison.solo === row.entry.id);
  const pinned = $derived(comparison.pinned.includes(row.entry.id));

  function onName(event: MouseEvent) {
    const toggle = event.metaKey || event.ctrlKey;
    if (filesState.entries.length > 1 && (toggle || event.shiftKey || comparison.selecting)) {
      host.comparison.select(row.entry.id, toggle || !event.shiftKey, event.shiftKey);
    } else if (comparison.open) {
      host.comparison.focus(row.entry.id);
    } else {
      document.getElementById(`file-${index}`)?.click();
    }
  }

  function aliasKey(event: KeyboardEvent) {
    const input = event.currentTarget as HTMLInputElement;
    if (event.key === 'Escape') {
      input.value = row.entry.state.alias;
      event.stopPropagation();
      input.blur();
    } else if (event.key === 'Enter') {
      input.blur();
    }
  }
  ensureKeyboardModifierTracking();
  const index = $derived(row.index);
  const kind = $derived(row.kind);
  const data = $derived(row.data);
  const poseIndex = $derived(row.kindIndex);
  const cameraIndex = $derived(row.kindIndex);
  const meta = $derived(row.pose);
  const cameraGroup = $derived(row.cameraGroup);
  const cameraProfileName = $derived(row.cameraName);
  // Set by sources that fetch their images after the frames are on screen
  // (COLMAP). Absent for sources whose previews are embedded and already
  // decoded, so nothing extra is shown for those.
  const cameraImageProgress = $derived.by(() => {
    filesState.entries;
    return kind === 'camera'
      ? ((cameraGroup?.userData.imageProgress as { done: number; total: number } | undefined) ??
          null)
      : null;
  });

  const visible = $derived(row.entry.state.visible ?? true);
  const collapsed = $derived(row.entry.state.collapsed ?? false);
  const colorMode = $derived(row.entry.state.colorMode ?? 'assigned');

  const isDepthDerivedFile = $derived(
    kind === 'pointcloud' &&
      data &&
      (host.isDepthDerivedFile(data) || (data as any).isDepthDerived),
  );

  const colorOptions = $derived.by(() => {
    filesState.entries;

    return kind === 'pointcloud' && data
      ? getPointCloudColorOptions(host, data, index, colorMode === 'original')
      : [];
  });

  // Set when an E57's points were painted from its embedded photos because the
  // scan itself stored no colour. Worth saying out loud: those colours are a
  // projection result, not measured data.
  const photoColoredPoints = $derived.by(() => {
    filesState.entries;
    return kind === 'pointcloud'
      ? ((data?.metadata?.e57PhotographicallyColoredPoints as number | undefined) ?? null)
      : null;
  });
  const photoColoredPercent = $derived(
    photoColoredPoints && data?.vertexCount
      ? Math.round((photoColoredPoints / data.vertexCount) * 100)
      : 0,
  );

  function colorIndicatorStyle(): string {
    if (kind === 'pointcloud' && colorMode === 'original' && data?.hasColors) {
      return 'background: linear-gradient(45deg, #ff0000, #00ff00, #0000ff); border: 1px solid #666;';
    }
    if (
      kind === 'pointcloud' &&
      data &&
      colorMode?.startsWith('intensity') &&
      host.hasIntensityData(data)
    ) {
      return 'background: linear-gradient(90deg, #111, #fff); border: 1px solid #666;';
    }
    if (kind === 'pointcloud' && data && colorMode?.startsWith('scalar:')) {
      if (colorMode.endsWith(':grayscale')) {
        return 'background: linear-gradient(90deg, #111, #fff); border: 1px solid #666;';
      }
      if (colorMode.endsWith(':classes')) {
        return 'background: linear-gradient(90deg, #b07d46 25%, #6cc04a 25% 50%, #ff8c42 50% 75%, #3fa7ff 75%); border: 1px solid #666;';
      }
      // Viridis-ish ramp for scalar-field modes.
      return 'background: linear-gradient(90deg, #440154, #31688e, #35b779, #fde725); border: 1px solid #666;';
    }
    const color = host.fileColors[assignedColorIndex(index)];
    const colorHex = `#${Math.round(color[0] * 255)
      .toString(16)
      .padStart(2, '0')}${Math.round(color[1] * 255)
      .toString(16)
      .padStart(2, '0')}${Math.round(color[2] * 255)
      .toString(16)
      .padStart(2, '0')}`;
    return `background-color: ${colorHex}`;
  }

  function toggleCollapse(event: MouseEvent) {
    const newCollapsed = !collapsed;
    if (event.shiftKey) {
      for (let fileIndex = 0; fileIndex < host.fileEntries.length; fileIndex++) {
        host.fileEntries.require(fileIndex).state.collapsed = newCollapsed;
      }
    } else {
      row.entry.state.collapsed = newCollapsed;
    }
  }

  function onVisibilityClick(e: MouseEvent) {
    if (e.shiftKey || comparison.open) {
      const checkbox = e.currentTarget as HTMLInputElement;
      e.preventDefault();
      if (e.shiftKey) host.soloPointCloud(index);
      else host.toggleFileVisibility(index);
      // A checkbox's native checked toggle is finalized after its click
      // handler. The soloed entry remains logically true, so that same-value
      // state write does not necessarily make Svelte touch this DOM property.
      // Synchronize once the browser has completed the cancelled default
      // action; all other checkboxes update reactively through filesState.
      window.setTimeout(() => {
        checkbox.checked = row.entry.state.visible ?? true;
      }, 0);
      return;
    }
    host.toggleFileVisibility(index);
  }

  function onRemove() {
    host.requestRemoveFile(index);
  }

  function onColorModeChange(e: Event) {
    const select = e.target as HTMLSelectElement;
    const value = select.value;
    // The request may be superseded before the paint. Keep the picker on
    // the applied mode until the entry actually changes.
    select.value = colorMode;
    // A select's change Event has no modifier fields. Read the live keyboard
    // state here so Shift means "held while choosing this option", regardless
    // of whether it was held when the list was first opened.
    const applyToAll = kind === 'pointcloud' && isShiftPressed();
    if (!applyToAll) {
      requestFileColors(host, [index], value);
      return;
    }
    const indices: number[] = [];
    const files = host.spatialFiles;
    for (const fileIndex of editIndices(host, host.fileEntries.all)) {
      const fileData = files[fileIndex];
      if (
        fileData &&
        !host.splatMode?.isActive(fileIndex) &&
        getPointCloudColorOptions(host, fileData, fileIndex).some(
          (option) => option.value === value,
        )
      ) {
        indices.push(fileIndex);
      }
    }
    requestFileColors(host, indices, value);
  }

  const renderModeButtons = $derived(
    kind === 'pointcloud' && data ? getRenderModeOptions(host, data) : [],
  );
  const renderModeGridColumns = $derived(
    { 1: '1fr', 2: '1fr 1fr', 3: '1fr 1fr 1fr', 4: '1fr 1fr 1fr 1fr' }[
      renderModeButtons.length
    ] || '1fr',
  );
  const canRenderSplats = $derived(
    kind === 'pointcloud' && !!data && !!host.splatMode?.canEnable(data),
  );
  const splatActive = $derived.by(() => {
    return canRenderSplats && !!host.splatMode?.isActive(index);
  });

  function onRenderModeClick(event: MouseEvent, mode: string) {
    if (!event.shiftKey) {
      host.toggleUniversalRenderMode(index, mode);
      return;
    }

    const choice = batchModes(host, host.fileEntries.all).find(choice => choice.mode === mode);
    if (choice) setMode(host, choice.indices, mode, !modeActive(host, index, mode));
  }

  function isRenderModeActive(mode: string): boolean {
    return modeActive(host, index, mode);
  }

  function formatSplatSize(value: number): string {
    const magnitude = Math.abs(value);
    if (magnitude > 0 && (magnitude < 0.001 || magnitude >= 1000)) {
      return value.toExponential(3);
    }
    return Number(value.toPrecision(6)).toString();
  }

  function syncMaxSplatSizeControls(value: number) {
    const slider = document.getElementById(`max-splat-size-${index}`) as HTMLInputElement | null;
    const input = document.getElementById(
      `max-splat-size-value-${index}`,
    ) as HTMLInputElement | null;
    if (slider) {
      slider.value = String(host.splatMode.getMaxSplatSizeSlider(index));
    }
    if (input) {
      input.value = formatSplatSize(value);
    }
  }

  function onMaxSplatSizeSliderInput(e: Event) {
    const value = host.splatMode?.setMaxSplatSizeSlider(
      index,
      parseFloat((e.target as HTMLInputElement).value),
    );
    if (value !== undefined) {
      syncMaxSplatSizeControls(value);
    }
  }

  function onMaxSplatSizeCommit(e: Event) {
    const input = e.target as HTMLInputElement;
    const parsed = parseUserNumber(input.value);
    const value =
      Number.isFinite(parsed) && parsed > 0
        ? host.splatMode.setMaxSplatSizeValue(index, parsed)
        : host.splatMode.getMaxSplatSizeValue(index);
    syncMaxSplatSizeControls(value);
  }

  function onMaxSplatSizeKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      onMaxSplatSizeCommit(e);
      (e.target as HTMLInputElement).blur();
    }
  }

  function onMaxSplatSizeReset(e: MouseEvent) {
    e.preventDefault();
    syncMaxSplatSizeControls(host.splatMode.resetMaxSplatSize(index));
  }

  const openingPointSize = $derived(row.entry.state.openingPointSize);
  const pointSize = $derived(
    kind === 'pose'
      ? (row.entry.state.pointSize ?? 0.02)
      : kind === 'camera'
        ? (row.entry.state.pointSize ?? 1.0)
        : row.entry.state.pointSize || openingPointSize,
  );
  const sizeText = (value: number): string =>
    kind === 'pose'
      ? value.toFixed(3)
      : kind === 'camera'
        ? value.toFixed(1)
        : pointSizeText(value);
  const pointSizeSliderMax = $derived(pointSizeLimit(openingPointSize));

  function defaultPointSize(): number {
    return kind === 'pose' ? 0.02 : kind === 'camera' ? 1.0 : openingPointSize;
  }

  const isDefaultPointSize = $derived(
    viewerDefaultsState.pointSizeMode !== 'automatic' &&
      row.entry.state.pointSize === row.entry.state.openingPointSize,
  );

  /** Other open clouds keep their size: only files opened from now on follow. */
  function usePointSizeAsDefault() {
    host.usePointSizeAsDefault(pointSize);
  }

  let sizeShiftToAll = false;

  function setPointSizeForIndex(fileIndex: number, value: number) {
    host.updatePointSize(fileIndex, value);

    const slider = document.getElementById(`size-${fileIndex}`) as HTMLInputElement | null;
    const input = document.getElementById(`size-input-${fileIndex}`) as HTMLInputElement | null;
    if (slider) slider.value = String(value);
    if (input) input.value = sizeText(value);
  }

  function setPointSize(value: number, applyToAll = false) {
    if (applyToAll && kind === 'pointcloud') {
      for (const fileIndex of pointSizeTargets(host.fileEntries.all, host.comparison.editIds)) {
        setPointSizeForIndex(fileIndex, value);
      }
    } else {
      setPointSizeForIndex(index, value);
    }
    host.requestRender();
  }

  function onSizeSliderInput(e: Event) {
    const newSize = parseFloat((e.target as HTMLInputElement).value);
    setPointSize(newSize, sizeShiftToAll);
  }

  function onSizeSliderPointerDown(e: PointerEvent) {
    sizeShiftToAll = kind === 'pointcloud' && e.shiftKey;
  }

  function onSizeSliderPointerEnd() {
    sizeShiftToAll = false;
  }

  function onSizeSliderReset(e: MouseEvent) {
    e.preventDefault();
    setPointSize(defaultPointSize());
  }

  function onSizeInputCommit(e: Event) {
    const input = e.target as HTMLInputElement;
    const newSize = parseUserNumber(input.value);
    if (!isNaN(newSize) && newSize > 0) {
      setPointSize(newSize);
    } else {
      const currentSize = row.entry.state.pointSize || defaultPointSize();
      input.value = sizeText(currentSize);
    }
  }

  function onSizeInputKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      onSizeInputCommit(e);
      (e.target as HTMLInputElement).blur();
    }
  }

  function onSizeInputFocus(e: Event) {
    (e.target as HTMLInputElement).select();
  }

  const isObjFile = $derived(kind === 'pointcloud' && (data as any)?.isObjFile);
  const isObjWireframeOrFile = $derived(
    kind === 'pointcloud' && ((data as any)?.isObjWireframe || (data as any)?.isObjFile),
  );

  function onLoadMtl() {
    host.requestLoadMtl(index);
  }

  function onPoseDatasetColorsChange(e: Event) {
    host.fileEntries.pose(poseIndex).useDatasetColors = (e.target as HTMLInputElement).checked;
    host.updatePoseAppearance(index);
  }
  function onPoseShowLabelsChange(e: Event) {
    host.fileEntries.pose(poseIndex).showLabels = (e.target as HTMLInputElement).checked;
    host.updatePoseLabels(index);
  }
  function onPoseScaleScoreChange(e: Event) {
    host.fileEntries.pose(poseIndex).scaleByScore = (e.target as HTMLInputElement).checked;
    host.updatePoseScaling(index);
  }
  function onPoseScaleUncertaintyChange(e: Event) {
    host.fileEntries.pose(poseIndex).scaleByUncertainty = (e.target as HTMLInputElement).checked;
    host.updatePoseScaling(index);
  }
  function onPoseConventionChange(e: Event) {
    const val = (e.target as HTMLSelectElement).value === 'opencv' ? 'opencv' : 'opengl';
    host.applyPoseConvention(index, val);
  }
  function onPoseMinScoreInput(e: Event) {
    const v = Math.max(0, Math.min(1, parseFloat((e.target as HTMLInputElement).value)));
    host.fileEntries.pose(poseIndex).minScoreThreshold = v;
    const value = document.getElementById(`pose-minscore-val-${index}`);
    if (value) value.textContent = v.toFixed(2);
    host.applyPoseFilters(index);
  }
  function onPoseMinScoreReset(e: MouseEvent) {
    e.preventDefault();
    (e.currentTarget as HTMLInputElement).value = '0';
    onPoseMinScoreInput(e);
  }
  function onPoseMaxUncInput(e: Event) {
    const v = Math.max(0, Math.min(1, parseFloat((e.target as HTMLInputElement).value)));
    host.fileEntries.pose(poseIndex).maxUncertaintyThreshold = v;
    const value = document.getElementById(`pose-maxunc-val-${index}`);
    if (value) value.textContent = v.toFixed(2);
    host.applyPoseFilters(index);
  }
  function onPoseMaxUncReset(e: MouseEvent) {
    e.preventDefault();
    (e.currentTarget as HTMLInputElement).value = '1';
    onPoseMaxUncInput(e);
  }

  function onCameraShowLabelsChange(e: Event) {
    host.toggleCameraProfileLabels(cameraIndex, (e.target as HTMLInputElement).checked);
  }
  function onCameraShowCoordsChange(e: Event) {
    host.toggleCameraProfileCoordinates(cameraIndex, (e.target as HTMLInputElement).checked);
  }
  // Seeded once from the group so a re-created panel keeps the scene's current
  // state; the scene, not this component, owns it from then on.
  const initialCameraUserData = () => cameraGroup?.userData ?? {};
  let imagesVisible = $state(initialCameraUserData().imagesVisible === true);
  let imagesDistorted = $state(initialCameraUserData().imagesDistorted !== false);
  let imageDistortionAvailable = $state(
    initialCameraUserData().imageDistortionAvailable !== false,
  );

  async function applyImageDistortion(distorted: boolean) {
    if (!cameraGroup) return;
    imagesDistorted = await setStonexImageDistortion(cameraGroup, distorted);
    imageDistortionAvailable = cameraGroup.userData.imageDistortionAvailable !== false;
    host.requestRender();
  }
  // Bumped whenever this panel changes plane visibility for the whole
  // profile, so CameraFrameList's per-camera checkboxes re-read the scene.
  let cameraSceneTick = $state(0);

  async function onCameraShowImagesChange(e: Event) {
    imagesVisible = (e.target as HTMLInputElement).checked;
    if (cameraGroup) setStonexImagesVisible(cameraGroup, imagesVisible);
    cameraSceneTick++;
    host.requestRender();
    if (imagesVisible) {
      await applyImageDistortion(imagesDistorted);
    }
  }
  async function onCameraDistortImagesChange(e: Event) {
    await applyImageDistortion((e.target as HTMLInputElement).checked);
  }
  function onCameraShowScannerChange(e: Event) {
    if (!cameraGroup) return;
    setStonexScannerVisible(cameraGroup, (e.target as HTMLInputElement).checked);
    host.requestRender();
  }

  // Photographic colour correction. The parser keeps the raw samples and a
  // per-point frame index, so every mode here is a colour-array pass rather
  // than a reload.
  let colorCorrection = $state(
    normalizeStonexColorCorrection(initialCameraUserData().colorCorrection),
  );
  // Matches the double-click-to-reset every other slider in the panel offers.
  function onColorSliderReset(
    e: MouseEvent,
    key: 'manualRedGain' | 'manualBlueGain' | 'exposureStops',
  ) {
    e.preventDefault();
    const value = DEFAULT_STONEX_COLOR_CORRECTION[key];
    (e.currentTarget as HTMLInputElement).value = String(value);
    applyColorCorrection({ [key]: value });
  }
  let colorCorrectionVersion = 0;
  async function applyColorCorrection(patch: Partial<StonexColorCorrection>) {
    colorCorrection = { ...colorCorrection, ...patch };
    const version = ++colorCorrectionVersion;
    await runWithFileActivity(() => {
      // Slider input can enqueue several values before the browser paints.
      if (version !== colorCorrectionVersion || !cameraGroup) {
        return;
      }
      host.setCameraColorCorrection(cameraGroup, colorCorrection);
      host.requestRender();
    });
  }

  const matrixText = $derived.by(() => {
    filesState.entries;
    const arr = host.getTransformationMatrixAsArray(index);
    let str = '';
    for (let r = 0; r < 4; ++r) {
      str += arr
        .slice(r * 4, r * 4 + 4)
        .map((v: number) => v.toFixed(6))
        .join(' ');
      str += '\n';
    }
    return str;
  });

  const name = $derived(
    kind === 'pointcloud'
      ? data?.fileName || `File ${index + 1}`
      : kind === 'pose'
        ? meta?.fileName || `Pose ${poseIndex + 1}`
        : `📷 ${cameraProfileName}`,
  );
  const shortPath = $derived(
    kind === 'pointcloud'
      ? data?.shortPath || data?.fileName || ''
      : kind === 'pose'
        ? (meta as any)?.shortPath || meta?.fileName || ''
        : cameraProfileName,
  );
  const removeTitle = $derived(
    kind === 'pointcloud'
      ? 'Remove file'
      : kind === 'pose'
        ? 'Remove object'
        : 'Remove camera profile',
  );
</script>

<div
  class="file-item"
  class:comparison-current={solo}
  class:comparison-reference={pinned}
  class:file-selected={selected}
  data-entry-id={row.entry.id}
  use:longPressFileReorder={{ host, entryId: row.entry.id }}
  style:touch-action={collapsed ? 'none' : undefined}
>
  <div
    class="file-item-main"
    style="touch-action: none; user-select: none;"
    title="Drag the name or hold the header to reorder. Ctrl or Cmd-click a name to select."
  >
    <button
      class="collapse-toggle"
      data-file-index={index}
      title={collapsed ? 'Expand' : 'Collapse'}
      onclick={(e: MouseEvent) => {
        e.stopPropagation();
        toggleCollapse(e);
      }}
    >
      <span class="collapse-icon">{collapsed ? '▶' : '▼'}</span>
    </button>
    <input
      type="checkbox"
      id={`file-${index}`}
      aria-label={'Show ' + name}
      title={comparison.open ? 'Toggle reference. Shift-click to isolate or restore' : 'Shift-click to isolate or restore'}
      checked={visible}
      onclick={onVisibilityClick}
    />
    <span class="color-indicator" style={colorIndicatorStyle()}></span>
    <button
      type="button"
      class="file-name"
      data-short-path={shortPath}
      data-source-name={name}
      aria-pressed={comparison.selecting ? selected : undefined}
      onclick={onName}
    >{label || name}</button>
    {#if comparison.open}
      <button
        class="reference-button"
        aria-pressed={pinned}
        title={pinned ? 'Unpin this reference' : 'Keep this file visible while stepping'}
        onclick={() => host.comparison.pin(row.entry.id)}
      >{pinned ? 'Unpin' : 'Pin'}</button>
    {/if}
    <button class="remove-file" data-file-index={index} title={removeTitle} onclick={onRemove}
      >✕</button
    >
  </div>
  {#if comparison.editingNames && filesState.entries.length > 1}
    <input
      class="file-alias"
      aria-label={'Display name for ' + name}
      placeholder={name}
      maxlength="160"
      value={row.entry.state.alias}
      onblur={(event) => {
        row.entry.state.alias = event.currentTarget.value.trim();
        event.currentTarget.value = row.entry.state.alias;
      }}
      onkeydown={aliasKey}
    />
  {/if}
  {#if kind === 'pointcloud' && data?.sampledPointCount && data.sourcePointCount}
    <div class="file-info ply-sample-count">
      Sample · {data.vertexCount.toLocaleString()} of {data.sourcePointCount.toLocaleString()} points
      {#if data.sampledPointCount > data.vertexCount}
        {@const skipped = data.sampledPointCount - data.vertexCount}
        · {skipped.toLocaleString()} invalid {skipped === 1 ? 'row' : 'rows'} skipped
      {/if}
    </div>
  {/if}
  <div class="file-item-content" id={`file-content-${index}`} style="display: {collapsed ? 'none' : 'block'}">
    {#if kind === 'pointcloud' && data}
      {#if data.sampledPointCount}
        <button class="secondary-button save-ply-sample" onclick={() => host.savePlyFile(index)}>Save sample as PLY…</button>
      {:else}
        <div class="file-info">{data.vertexCount.toLocaleString()} vertices, {data.faceCount.toLocaleString()} faces{data.isGaussianSplat ? ' · 3DGS' : ''}</div>
      {/if}
      {#if data.copcScan}<CopcStatus entryId={row.entry.id} />{/if}

      {#if isDepthDerivedFile}
        <DepthSettingsPanel {host} fileIndex={index} {data} />
      {/if}

      {#if data.metadata?.volumeSessionId}
        <VolumePanel {host} {data} fileIndex={index} />
      {/if}

      {#if data.sceneModel}<ModelAnimationPanel model={data.sceneModel} {host} />{/if}
      <TransformSection {host} fileIndex={index} {matrixText} />

      <div class="rendering-controls" style="margin-top: 4px; margin-bottom: 6px;">
        <div style="display: grid; grid-template-columns: {renderModeGridColumns}; gap: 3px;">
          {#each renderModeButtons as btn (btn.mode)}
            <button
              class={`render-mode-btn ${btn.cls}`}
              class:active={isRenderModeActive(btn.mode)}
              data-file-index={index}
              data-mode={btn.mode}
              style={`padding: 3px 6px; border: 1px solid var(--vscode-panel-border); border-radius: 2px; font-size: 9px; cursor: pointer; background: ${isRenderModeActive(btn.mode) ? 'var(--vscode-button-background)' : 'var(--vscode-button-secondaryBackground)'}; color: ${isRenderModeActive(btn.mode) ? 'var(--vscode-button-foreground)' : 'var(--vscode-button-secondaryForeground)'};`}
              onclick={(event) => onRenderModeClick(event, btn.mode)}>{btn.label}</button
            >
          {/each}
        </div>
      </div>

      {#if canRenderSplats && splatActive}
        <div class="point-size-control max-splat-size-control" style="margin-top: 4px;">
          <label for={`max-splat-size-${index}`} style="font-size: 11px;">Max splat size:</label>
          <input
            type="range"
            id={`max-splat-size-${index}`}
            min="0"
            max="100"
            step="0.1"
            value={host.splatMode.getMaxSplatSizeSlider(index)}
            class="size-slider"
            title="Logarithmic scale from 0.01; double-click to reset"
            style="width: 100%;"
            oninput={onMaxSplatSizeSliderInput}
            ondblclick={onMaxSplatSizeReset}
          />
          <input
            type="text"
            id={`max-splat-size-value-${index}`}
            class="size-input"
            value={formatSplatSize(host.splatMode.getMaxSplatSizeValue(index))}
            title="Exact maximum size in scene units"
            aria-label="Maximum splat size in scene units"
            style="font-size: 10px; width: 64px; border: none; background: transparent; color: var(--vscode-foreground); text-align: left; padding: 0; margin: 0; outline: none; cursor: text;"
            onblur={onMaxSplatSizeCommit}
            onkeydown={onMaxSplatSizeKeydown}
            onfocus={(e) => (e.target as HTMLInputElement).select()}
          />
        </div>
      {/if}

      {#if !splatActive && hasPointSize(data)}
        <div class="point-size-control" style="margin-top: 4px;">
          <label for={`size-${index}`} style="font-size: 11px;">Point Size:</label>
          <input
            type="range"
            id={`size-${index}`}
            min="0.0001"
            max={pointSizeSliderMax}
            step="0.0001"
            value={pointSize}
            class="size-slider"
            style="width: 100%;"
            onpointerdown={onSizeSliderPointerDown}
            onpointerup={onSizeSliderPointerEnd}
            onpointercancel={onSizeSliderPointerEnd}
            oninput={onSizeSliderInput}
            ondblclick={onSizeSliderReset}
            title="Double-click to reset"
          />
          <input
            type="text"
            id={`size-input-${index}`}
            class="size-input"
            aria-label="Point size value"
            value={sizeText(pointSize)}
            style="font-size: 10px; width: 42px; border: none; background: transparent; color: var(--vscode-foreground); text-align: left; padding: 0; margin: 0; outline: none; cursor: text;"
            onblur={onSizeInputCommit}
            onkeydown={onSizeInputKeydown}
            onfocus={onSizeInputFocus}
          />
          {#if data?.faceCount === 0}
            <button
              type="button"
              class="default-star"
              class:active={isDefaultPointSize}
              aria-pressed={isDefaultPointSize}
              aria-label="Use this point size for new files"
              title={isDefaultPointSize
                ? 'This is the default point size (Info → Defaults for new files)'
                : 'Use this point size for every point cloud opened from now on'}
              onclick={usePointSizeAsDefault}>{isDefaultPointSize ? '★' : '☆'}</button
            >
          {/if}
        </div>
      {/if}

      {#if isObjWireframeOrFile}
        <div class="obj-controls" style="margin-top: 8px;">
          <button
            class="load-mtl-btn"
            data-file-index={index}
            style="background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: 1px solid var(--vscode-panel-border); padding: 4px 8px; border-radius: 2px; cursor: pointer; font-size: 11px; width: 100%; margin-bottom: 4px;"
            onclick={onLoadMtl}
          >
            🎨 Load MTL Material
          </button>
          {#if row.entry.resources.materialName}
            <div class="mtl-status" style="font-size: 9px; color: var(--vscode-textLink-foreground); margin-bottom: 4px; text-align: center;">
              📄 {row.entry.resources.materialName} applied
            </div>
          {/if}
        </div>
      {/if}

      {#if !splatActive && !data.sceneModel}
        <div class="color-control">
          <label for={`color-${index}`}>Color:</label>
          <select
            id={`color-${index}`}
            class="color-selector"
            value={colorMode}
            onchange={onColorModeChange}
          >
          {#each colorOptions as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
          </select>
          {#if photoColoredPoints}
            <div
              style="font-size:10px;opacity:0.75;margin-top:2px;"
              title={`Not original scan colour: this scan stored none, so ${photoColoredPoints?.toLocaleString()} of ${data.vertexCount.toLocaleString()} points were coloured by sampling the E57's embedded photos. Depends on the image alignment correction in the camera entry.`}
            >
              📷 Photo colour ({photoColoredPercent}%)
            </div>
          {/if}
        </div>
        <ColorRange {host} {index} {data} {colorMode} />
        <ClassList {host} {index} {data} {colorMode} />
      {/if}
    {:else if kind === 'pose' && meta}
      <div class="file-info">
        {meta.jointCount} joints, {meta.edgeCount} edges{meta.invalidJoints
          ? `, ${meta.invalidJoints} invalid`
          : ''}
      </div>
      <div class="panel-section" style="margin-top:6px;">
        <div class="control-buttons">
          <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
            <input
              type="checkbox"
              id={`pose-dataset-colors-${index}`}
              checked={host.poseUseDatasetColors[poseIndex]}
              onchange={onPoseDatasetColorsChange}
            />
            Use dataset colors
          </label>
          <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
            <input
              type="checkbox"
              id={`pose-show-labels-${index}`}
              checked={host.poseShowLabels[poseIndex]}
              onchange={onPoseShowLabelsChange}
            />
            Show labels
          </label>
          <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
            <input
              type="checkbox"
              id={`pose-scale-score-${index}`}
              checked={host.poseScaleByScore[poseIndex]}
              onchange={onPoseScaleScoreChange}
            />
            Scale by score
          </label>
          <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
            <input
              type="checkbox"
              id={`pose-scale-uncertainty-${index}`}
              checked={host.poseScaleByUncertainty[poseIndex]}
              onchange={onPoseScaleUncertaintyChange}
            />
            Scale by uncertainty
          </label>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:10px;">Pose Convention:</span>
            <select id={`pose-conv-${index}`} style="font-size:10px;" value={host.poseConvention[poseIndex]} onchange={onPoseConventionChange}>
              <option value="opengl">OpenGL</option>
              <option value="opencv">OpenCV</option>
            </select>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:10px;">Min score:</span>
            <input
              type="range"
              id={`pose-minscore-${index}`}
              min="0"
              max="1"
              step="0.01"
              value={(host.poseMinScoreThreshold[poseIndex] ?? 0).toFixed(2)}
              style="flex:1;"
              oninput={onPoseMinScoreInput}
              ondblclick={onPoseMinScoreReset}
              title="Double-click to reset"
            />
            <span id={`pose-minscore-val-${index}`} style="font-size:10px;">{(host.poseMinScoreThreshold[poseIndex] ?? 0).toFixed(2)}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:10px;">Max uncertainty:</span>
            <input
              type="range"
              id={`pose-maxunc-${index}`}
              min="0"
              max="1"
              step="0.01"
              value={(host.poseMaxUncertaintyThreshold[poseIndex] ?? 1).toFixed(2)}
              style="flex:1;"
              oninput={onPoseMaxUncInput}
              ondblclick={onPoseMaxUncReset}
              title="Double-click to reset"
            />
            <span id={`pose-maxunc-val-${index}`} style="font-size:10px;">{(host.poseMaxUncertaintyThreshold[poseIndex] ?? 1).toFixed(2)}</span>
          </div>
        </div>
      </div>
      <TransformSection {host} fileIndex={index} {matrixText} />
      <div class="point-size-control">
        <label for={`size-${index}`}>Joint Radius (m):</label>
        <input type="range" id={`size-${index}`} min="0.001" max="0.1" step="0.001" value={pointSize} class="size-slider" oninput={onSizeSliderInput} ondblclick={onSizeSliderReset} title="Double-click to reset" />
        <input
          type="text"
          id={`size-input-${index}`}
          class="size-input"
          aria-label="Size value"
          value={pointSize.toFixed(3)}
          style="font-size: 10px; width: 30px; border: none; background: transparent; color: var(--vscode-foreground); text-align: left; padding: 0; margin: 0; outline: none; cursor: text;"
          onblur={onSizeInputCommit}
          onkeydown={onSizeInputKeydown}
          onfocus={onSizeInputFocus}
        />
      </div>
      <div class="color-control">
        <label for={`color-${index}`}>Color:</label>
        <select id={`color-${index}`} class="color-selector" value={colorMode} onchange={onColorModeChange}>
          <option value="assigned">Assigned (Red)</option>
          {@html host.getColorOptions(index)}
        </select>
      </div>
    {:else if kind === 'camera' && cameraGroup}
      <div class="file-info" style="display:flex;justify-content:space-between;gap:8px;">
        <span>{cameraGroup.userData.cameraCount ?? cameraGroup.children.length} cameras</span>
        {#if cameraImageProgress}
          <!-- Shown from the first render with 0 loaded, so it is clear the
               photographs are still to come rather than absent. Cleared once
               every image has arrived. -->
          <span id={`camera-image-progress-${index}`} style="opacity:0.75;">
            images {cameraImageProgress.done} / {cameraImageProgress.total}
          </span>
        {/if}
      </div>
      <div class="panel-section" style="margin-top:6px;margin-bottom:6px;padding-bottom:6px;">
        <div class="control-buttons">
          <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
            <input
              type="checkbox"
              id={`camera-show-labels-${index}`}
              checked={host.cameraShowLabels[cameraIndex]}
              onchange={onCameraShowLabelsChange}
            />
            Show labels
          </label>
          <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
            <input
              type="checkbox"
              id={`camera-show-coords-${index}`}
              checked={host.cameraShowCoords[cameraIndex]}
              onchange={onCameraShowCoordsChange}
            />
            Show coordinates
          </label>
          {#if cameraGroup.userData.hasImagePlanes}
            <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
              <input
                type="checkbox"
                id={`camera-show-images-${index}`}
                checked={cameraGroup.userData.imagesVisible}
                onchange={onCameraShowImagesChange}
              />
              Show images
            </label>
            {#if imagesVisible && cameraGroup.userData.supportsDistortionToggle !== false}
              <label
                style="font-size:10px;display:flex;align-items:center;gap:6px;padding-left:14px;"
                title={imageDistortionAvailable
                  ? 'Shape the preview with the calibrated lens distortion, matching the projection used to colour the points'
                  : 'Unavailable: the Rust/WASM camera kernel did not initialise'}
              >
                <input
                  type="checkbox"
                  id={`camera-distort-images-${index}`}
                  checked={imagesDistorted}
                  disabled={!imageDistortionAvailable}
                  onchange={onCameraDistortImagesChange}
                />
                Apply lens distortion
              </label>
            {/if}
          {/if}
          {#if cameraGroup.userData.hasScannerMarker}
            <label style="font-size:10px;display:flex;align-items:center;gap:6px;">
              <input
                type="checkbox"
                id={`camera-show-scanner-${index}`}
                checked={cameraGroup.userData.scannerVisible}
                onchange={onCameraShowScannerChange}
              />
              Show scanner origin
            </label>
          {/if}
          {#if cameraGroup.userData.colorCorrectionAvailable}
            <div style="font-size:10px;opacity:0.7;margin-top:6px;">Photographic colour</div>
            <label
              style="font-size:10px;display:flex;align-items:center;gap:6px;"
              title="How red and blue are balanced against the raw sensor's green. Applies to the point colours and the image previews."
            >
              White balance
              <select
                id={`camera-wb-${index}`}
                value={colorCorrection.whiteBalance}
                onchange={e =>
                  applyColorCorrection({
                    whiteBalance: (e.currentTarget as HTMLSelectElement)
                      .value as StonexColorCorrection['whiteBalance'],
                  })}
              >
                <option value="band">Reference patch (per camera)</option>
                <option value="per-frame">Gray world (per frame)</option>
                <option value="manual">Manual</option>
                <option value="off">Off (raw sensor)</option>
              </select>
            </label>
            {#if colorCorrection.whiteBalance === 'manual'}
              <label
                style="font-size:10px;display:flex;align-items:center;gap:6px;padding-left:14px;"
              >
                Red gain
                <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.01"
                  value={colorCorrection.manualRedGain}
                  title="Double-click to reset"
                  oninput={e =>
                    applyColorCorrection({
                      manualRedGain: Number((e.currentTarget as HTMLInputElement).value),
                    })}
                  ondblclick={e => onColorSliderReset(e, 'manualRedGain')}
                />
                <span>{colorCorrection.manualRedGain.toFixed(2)}</span>
              </label>
              <label
                style="font-size:10px;display:flex;align-items:center;gap:6px;padding-left:14px;"
              >
                Blue gain
                <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.01"
                  value={colorCorrection.manualBlueGain}
                  title="Double-click to reset"
                  oninput={e =>
                    applyColorCorrection({
                      manualBlueGain: Number((e.currentTarget as HTMLInputElement).value),
                    })}
                  ondblclick={e => onColorSliderReset(e, 'manualBlueGain')}
                />
                <span>{colorCorrection.manualBlueGain.toFixed(2)}</span>
              </label>
            {/if}
            <label
              style="font-size:10px;display:flex;align-items:center;gap:6px;"
              title="Each X3I frame is auto-exposed on its own, so adjacent frames can differ in brightness. Matching levels them to the scan median and removes the seams."
            >
              Exposure
              <select
                id={`camera-exposure-${index}`}
                value={colorCorrection.exposure}
                onchange={e =>
                  applyColorCorrection({
                    exposure: (e.currentTarget as HTMLSelectElement)
                      .value as StonexColorCorrection['exposure'],
                  })}
              >
                <option value="off">Off (as captured)</option>
                <option value="match">Match frames to scan median</option>
                <option value="manual">Manual</option>
              </select>
            </label>
            {#if colorCorrection.exposure === 'manual'}
              <label
                style="font-size:10px;display:flex;align-items:center;gap:6px;padding-left:14px;"
              >
                Stops
                <input
                  type="range"
                  min="-2"
                  max="2"
                  step="0.05"
                  value={colorCorrection.exposureStops}
                  title="Double-click to reset"
                  oninput={e =>
                    applyColorCorrection({
                      exposureStops: Number((e.currentTarget as HTMLInputElement).value),
                    })}
                  ondblclick={e => onColorSliderReset(e, 'exposureStops')}
                />
                <span>{colorCorrection.exposureStops.toFixed(2)}</span>
              </label>
            {/if}
            <label
              style="font-size:10px;display:flex;align-items:center;gap:6px;"
              title="Clipping cuts red and blue at 255 first and leaves bright surfaces looking green. Preserving hue scales all three channels down instead."
            >
              Highlights
              <select
                id={`camera-highlight-${index}`}
                value={colorCorrection.highlight}
                onchange={e =>
                  applyColorCorrection({
                    highlight: (e.currentTarget as HTMLSelectElement)
                      .value as StonexColorCorrection['highlight'],
                  })}
              >
                <option value="clip">Clip per channel</option>
                <option value="preserve-hue">Preserve hue</option>
              </select>
            </label>
          {/if}
        </div>
        {#if cameraGroup.userData.imageCorrectionAvailable}
          <E57CorrectionPanel {host} {cameraGroup} {index} />
        {/if}
        <CameraFrameList {host} {cameraGroup} sceneTick={cameraSceneTick} />
      </div>
      <div class="size-control">
        <label for={`size-${index}`}>Scale:</label>
        <input type="range" id={`size-${index}`} min="0.1" max="5.0" step="0.1" value={pointSize} oninput={onSizeSliderInput} ondblclick={onSizeSliderReset} title="Double-click to reset" />
        <input
          type="text"
          id={`size-input-${index}`}
          class="size-input"
          aria-label="Size value"
          value={pointSize.toFixed(1)}
          style="font-size: 10px; width: 20px; border: none; background: transparent; color: var(--vscode-foreground); text-align: left; padding: 0; margin: 0; outline: none; cursor: text;"
          onblur={onSizeInputCommit}
          onkeydown={onSizeInputKeydown}
          onfocus={onSizeInputFocus}
        />
      </div>
      <TransformSection {host} fileIndex={index} {matrixText} matrixOnly variant="transformation" />
    {/if}
  </div>
</div>
