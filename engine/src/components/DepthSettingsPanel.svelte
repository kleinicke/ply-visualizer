<script lang="ts">
  import { isPngDerivedFile } from '../depth/commentSettings';
  import { depthExtent } from '../depth/depthExtent';
  import {
    PNG_DEPTH_PRESETS,
    PNG_DISPARITY_PRESETS,
    PNG_SCALE_LABEL,
    PNG_SCALE_LABEL_DISPARITY,
    describePngScale,
  } from '../depth/pngScale';
  import {
    CAMERA_MODEL_COEFFICIENT_GROUPS,
    groupsFromCoefficients,
  } from '../depth/cameraModels';
  import type { CameraModel } from '../depth/types';
  import CalibrationSection from './CalibrationSection.svelte';

  let { host, fileIndex, data }: { host: any; fileIndex: number; data: any } = $props();

  const open = $derived(host.fileEntries.require(fileIndex).state.depthPanelOpen);
  let principalPointOpen = $state(false);
  let distortionOpen = $state(false);
  let disparityOffsetOpen = $state(false);
  let monoParamsOpen = $state(false);
  let rgb24Open = $state(false);
  let conventionOpen = $state(false);
  let colorImageOpen = $state(false);

  const form = $derived(host.fileEntries.require(fileIndex).state.depthForm!);
  const cameraModel = $derived(form.cameraModel);
  const depthType = $derived(form.depthType);
  const isDefault = $derived(host.fileEntries.require(fileIndex).state.depthIsDefault);
  $effect(() => host.updateSingleDefaultButtonState(fileIndex));

  const isDisparity = $derived(depthType === 'disparity');
  const extent = $derived(open ? depthExtent(data) : null);
  const scalePresets = $derived(isDisparity ? PNG_DISPARITY_PRESETS : PNG_DEPTH_PRESETS);
  const scalePreset = $derived(
    scalePresets.findIndex(preset => preset.steps === Number(form.pngScaleFactor)),
  );
  const isPinholeOpencv = $derived(cameraModel === 'pinhole-opencv');
  const isFisheyeOpencv = $derived(cameraModel === 'fisheye-opencv');
  const isKb3 = $derived(cameraModel === 'fisheye-kb3');
  const isFisheye624 = $derived(cameraModel === 'fisheye624');
  const showDistortionGroup = $derived(
    isPinholeOpencv || isFisheyeOpencv || isKb3 || isFisheye624,
  );
  const coefficientLayout = $derived(
    isPinholeOpencv
      ? 'k1,k2,p1,p2,k3,k4,k5,k6,s1,s2,s3,s4,tauX,tauY'
      : isFisheye624
        ? 'k0,k1,k2,k3,k4,k5,p0,p1,s0,s1,s2,s3'
        : isKb3
          ? 'k0,k1,k2,k3'
          : 'k1,k2,k3,k4',
  );
  // OpenCV's fisheye k1..k4 and Kannala-Brandt's k0..k3 are the same four
  // numbers in the same four positions — only the counting differs — so a
  // calibration from either goes into the first four slots unchanged.
  const coefficientNote = $derived(
    isFisheye624
      ? 'OpenCV fisheye k1..k4 and Kannala-Brandt k0..k3 are these first four; leave the rest at 0.'
      : isPinholeOpencv
        ? 'All zero is an ideal pinhole. OpenCV calibrations paste in directly.'
        : '',
  );
  const coefficientDefaults = $derived(
    coefficientLayout
      .split(',')
      .map(() => '0')
      .join(','),
  );
  // One box per family of terms — all the radial k's together, the tangential
  // p's together — rather than one ordered run to count positions in. Missing
  // values are zero, so a calibration giving two radial terms is two numbers.
  const coefficientGroups = $derived(
    CAMERA_MODEL_COEFFICIENT_GROUPS[cameraModel as CameraModel] ?? [],
  );

  const liveUpdateEnabled = $derived(host.fileEntries.require(fileIndex).state.liveDepth);

  function toggle() {
    host.fileEntries.require(fileIndex).state.depthPanelOpen = !open;
  }

  function blurOnWheel(e: WheelEvent) {
    (e.target as HTMLInputElement).blur();
  }

  function onFieldInput() {
    host.updateSingleDefaultButtonState(fileIndex);
  }

  function onScalePresetChange(e: Event) {
    const preset = scalePresets[Number((e.target as HTMLSelectElement).value)];
    if (preset) {
      form.pngScaleFactor = preset.steps;
    }
  }

  // A pinhole's distortion is not the calibration of a fisheye.
  // Keep the text (even unfinished input) when switching back and forth.
  const lensDrafts = new Map<CameraModel, string[]>();

  function onCameraModelChange(e: Event) {
    const next = (e.currentTarget as HTMLSelectElement).value as CameraModel;
    lensDrafts.set(form.cameraModel, [...form.coefficientGroups]);
    form.cameraModel = next;
    form.coefficientGroups = lensDrafts.get(next) ?? groupsFromCoefficients(next, []);
    host.updateSingleDefaultButtonState(fileIndex);
  }

  function onDepthTypeChange(e: Event) {
    host.updateSingleDefaultButtonState(fileIndex);
  }

  function onConventionChange() {
    host.updateSingleDefaultButtonState(fileIndex);
  }

  function onLiveUpdateChange(e: Event) {
    const checked = (e.target as HTMLInputElement).checked;
    host.setLiveDepthUpdateEnabled(fileIndex, checked);
    if (checked) {
      host.scheduleLiveDepthUpdate(fileIndex, 0);
    }
  }

  // Delegated commit handling for the whole panel, matching the original
  // depthPanel-level keydown/focusout/change listeners in updateFileList().
  function onPanelKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || !host.isDepthCommitTarget(event.target)) {
      return;
    }
    event.preventDefault();
    (event.target as HTMLElement).blur();
    host.scheduleLiveDepthUpdate(fileIndex, 0);
  }

  function onPanelFocusout(event: FocusEvent) {
    if (host.isDepthCommitTarget(event.target)) {
      host.scheduleLiveDepthUpdate(fileIndex);
    }
  }

  function onPanelChange(event: Event) {
    if (!host.isDepthCommitTarget(event.target)) {
      return;
    }
    host.updateSingleDefaultButtonState(fileIndex);
    host.scheduleLiveDepthUpdate(fileIndex, 0);
  }

  async function applyDepthSettings() {
    await host.applyDepthSettings(fileIndex);
  }
  async function useAsDefaultSettings() {
    await host.useAsDefaultSettings(fileIndex);
  }
  async function resetToDefaultSettings() {
    lensDrafts.clear();
    await host.resetToDefaultSettings(fileIndex);
  }
  function savePlyFile() {
    host.savePlyFile(fileIndex);
  }
  function selectColorImage() {
    host.requestColorImageForDepth(fileIndex);
  }
  async function removeColorImage() {
    await host.removeColorImageFromDepth(fileIndex);
  }
  function resetMonoParams() {
    host.resetMonoParameters(fileIndex);
  }
  function resetDisparityOffset() {
    host.resetDisparityOffset(fileIndex);
  }
  function resetPrinciplePoint() {
    host.resetPrinciplePoint(fileIndex);
  }
</script>

<div class="depth-controls" style="margin-top: 8px;">
  <button
    class="depth-settings-toggle"
    data-file-index={fileIndex}
    style="background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: 1px solid var(--vscode-panel-border); padding: 4px 8px; border-radius: 2px; cursor: pointer; font-size: 11px; width: 100%;"
    onclick={toggle}
  >
    <span class="toggle-icon">{open ? '▼' : '▶'}</span> Depth Settings
  </button>
  <!-- The listeners only delegate for events bubbling from the form controls
       inside; the panel itself is not interactive -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="depth-settings-panel"
    id={`depth-panel-${fileIndex}`}
    role="group"
    style="display:{open ? 'block' : 'none'}; margin-top: 8px; padding: 8px; background: var(--vscode-input-background); border: 1px solid var(--vscode-panel-border); border-radius: 2px;"
    onkeydown={onPanelKeydown}
    onfocusout={onPanelFocusout}
    onchange={onPanelChange}
  >
    <div
      style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 1px; margin-bottom: 6px;"
    >
      <div
        id={`image-size-${fileIndex}`}
        style="font-size: 9px; color: var(--vscode-descriptionForeground); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"
      >
        {host.getImageSizeDisplay(fileIndex)}
      </div>
      <label
        title="Apply depth settings when a field is committed"
        style="display: inline-flex; align-items: center; gap: 3px; flex: 0 0 auto; font-size: 9px; color: var(--vscode-descriptionForeground); white-space: nowrap; cursor: pointer;"
      >
        <input
          type="checkbox"
          class="live-depth-update"
          data-file-index={fileIndex}
          checked={liveUpdateEnabled}
          style="margin: 0; width: 12px; height: 12px;"
          onchange={onLiveUpdateChange}
        /> Live
      </label>
    </div>

    <CalibrationSection {host} {fileIndex} />

    <div class="depth-group" style="margin-bottom: 8px;">
      <label for={`camera-model-${fileIndex}`} style="display: block; font-size: 10px; font-weight: bold; margin-bottom: 2px;"
        >Camera Model ⭐:</label
      >
      <select
        id={`camera-model-${fileIndex}`}
        style="width: 100%; padding: 2px; font-size: 11px;"
        value={form.cameraModel}
        onchange={onCameraModelChange}
      >
        <!-- Two general models, because every other one is a special case of
             these with coefficients left at zero: an ideal pinhole is an
             OpenCV pinhole with no distortion, and the equidistant, OpenCV and
             Kannala-Brandt fisheyes are the general fisheye with its later
             terms unused. Unused terms are free - `resolveCameraModel` reduces
             a configuration to the cheapest exactly-equivalent model before it
             reaches the kernel - so the short list costs nothing. -->
        <option value="pinhole-opencv">Pinhole</option>
        <option value="fisheye624">Fisheye</option>
      </select>
      <div style="margin-top: 4px; font-size: 9px; color: var(--vscode-descriptionForeground);">
        Distortion applies only where a coefficient is non-zero. Leave them all
        at zero for an ideal pinhole or an equidistant fisheye — that is the
        same model, and it takes the faster closed-form path.
      </div>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <label for={`depth-type-${fileIndex}`} style="display: block; font-size: 10px; font-weight: bold; margin-bottom: 2px;"
        >Depth Type ⭐:</label
      >
      <select
        id={`depth-type-${fileIndex}`}
        style="width: 100%; padding: 2px; font-size: 11px;"
        bind:value={form.depthType}
        onchange={onDepthTypeChange}
      >
        <option value="euclidean">Euclidean</option>
        <option value="orthogonal">Orthogonal</option>
        <option value="disparity">Disparity</option>
        <option value="inverse_depth">Inverse Depth</option>
      </select>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <span style="display: block; font-size: 10px; font-weight: bold; margin-bottom: 2px;">Focal Length (px) ⭐:</span>
      <div style="display: flex; gap: 4px;">
        <div style="flex: 1;">
          <label for={`fx-${fileIndex}`} style="display: block; font-size: 9px; margin-bottom: 1px; color: var(--vscode-descriptionForeground);">fx:</label>
          <input
            type="number"
            id={`fx-${fileIndex}`}
            bind:value={form.fx}
            min="1"
            step="0.1"
            style="width: 100%; padding: 2px; font-size: 11px;"
            oninput={onFieldInput}
            onwheel={blurOnWheel}
          />
        </div>
        <div style="flex: 1;">
          <label for={`fy-${fileIndex}`} style="display: block; font-size: 9px; margin-bottom: 1px; color: var(--vscode-descriptionForeground);">fy:</label>
          <input
            type="number"
            id={`fy-${fileIndex}`}
            bind:value={form.fy}
            step="0.1"
            style="width: 100%; padding: 2px; font-size: 11px;"
            placeholder="Same as fx"
            oninput={onFieldInput}
            onwheel={blurOnWheel}
          />
        </div>
      </div>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <button
        class="depth-section-toggle"
        data-section={`principal-point-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (principalPointOpen = !principalPointOpen)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{principalPointOpen ? '▼' : '▶'}</span> Principal Point (px)
      </button>
      <div
        class="depth-section-content"
        id={`principal-point-${fileIndex}`}
        style="display: {principalPointOpen ? 'block' : 'none'}; margin-top: 4px;"
      >
        <div style="display: flex; gap: 4px; align-items: end;">
          <div style="flex: 1;">
            <label for={`cx-${fileIndex}`} style="display: block; font-size: 9px; margin-bottom: 1px; color: var(--vscode-descriptionForeground);">cx:</label>
            <input
              type="number"
              id={`cx-${fileIndex}`}
              bind:value={form.cx}
              step="0.1"
              style="width: 100%; padding: 2px; font-size: 11px;"
              oninput={onFieldInput}
              onwheel={blurOnWheel}
            />
          </div>
          <div style="flex: 1;">
            <label for={`cy-${fileIndex}`} style="display: block; font-size: 9px; margin-bottom: 1px; color: var(--vscode-descriptionForeground);">cy:</label>
            <input
              type="number"
              id={`cy-${fileIndex}`}
              bind:value={form.cy}
              step="0.1"
              style="width: 100%; padding: 2px; font-size: 11px;"
              oninput={onFieldInput}
              onwheel={blurOnWheel}
            />
          </div>
          <div style="flex: 0 0 auto;">
            <button
              class="reset-principle-point"
              data-file-index={fileIndex}
              style="padding: 2px 6px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 9px; height: 24px;"
              title="Reset to auto-calculated center"
              onclick={resetPrinciplePoint}>↺</button
            >
          </div>
        </div>
        <div style="font-size: 9px; color: var(--vscode-descriptionForeground); margin-top: 1px;">
          Auto-calculated as (width-1)/2 and (height-1)/2
        </div>
      </div>
    </div>
    <div
      class="depth-group"
      id={`distortion-params-${fileIndex}`}
      style="margin-bottom: 8px; display: {showDistortionGroup ? '' : 'none'};"
    >
      <button
        class="depth-section-toggle"
        data-section={`distortion-content-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (distortionOpen = !distortionOpen)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{distortionOpen ? '▼' : '▶'}</span> Distortion Parameters
      </button>
      <div
        class="depth-section-content"
        id={`distortion-content-${fileIndex}`}
        style="display: {distortionOpen ? 'block' : 'none'}; margin-top: 4px;"
      >
        <label style="display: block; font-size: 10px; margin-bottom: 4px;">
          <input id={`depth-rectified-${fileIndex}`} type="checkbox" bind:checked={form.imageRectified} />
          Image already rectified (ignore distortion)
        </label>
        <div id={`camera-coefficient-params-${fileIndex}`}>
          {#each coefficientGroups as group, index (group.label)}
            <label
              for={`coefficient-group-${fileIndex}-${index}`}
              style="display: block; font-size: 9px; margin-bottom: 4px; color: var(--vscode-descriptionForeground);"
            >
              {group.label} ({group.terms.join(', ')}):
              <input
                type="text"
                id={`coefficient-group-${fileIndex}-${index}`}
                bind:value={form.coefficientGroups[index]}
                placeholder={group.terms.map(() => '0').join(',')}
                style="width: 100%; padding: 2px; font-size: 11px;"
                oninput={onFieldInput}
              />
            </label>
          {/each}
          {#if coefficientNote}
            <div style="font-size: 9px; color: var(--vscode-descriptionForeground); margin-top: 4px;">
              {coefficientNote}
            </div>
          {/if}
          <div style="font-size: 9px; color: var(--vscode-descriptionForeground); margin-top: 2px;">
            Separate terms with commas. Leave a box empty for all zeros.
            Use 0 for a missing term between two values.
            {isPinholeOpencv
              ? ' OpenCV layouts: radial/tangential (4/5), rational (8), thin prism (12), tilted sensor (14); trailing zero groups take the fast path.'
              : ''}
          </div>
        </div>
      </div>
    </div>
    <div class="depth-group" id={`baseline-group-${fileIndex}`} style="margin-bottom: 8px; {isDisparity ? '' : 'display:none;'}">
      <label for={`baseline-${fileIndex}`} style="display: block; font-size: 10px; font-weight: bold; margin-bottom: 2px;">Baseline (mm) ⭐:</label>
      <input
        type="number"
        id={`baseline-${fileIndex}`}
        bind:value={form.baseline}
        min="0.1"
        step="0.1"
        style="width: 100%; padding: 2px; font-size: 11px;"
        oninput={onFieldInput}
        onwheel={blurOnWheel}
      />
    </div>
    <div class="depth-group" id={`disparity-offset-group-${fileIndex}`} style="margin-bottom: 8px; {isDisparity ? '' : 'display:none;'}">
      <button
        class="depth-section-toggle"
        data-section={`disparity-offset-content-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (disparityOffsetOpen = !disparityOffsetOpen)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{disparityOffsetOpen ? '▼' : '▶'}</span> Disparity Offset
      </button>
      <div
        class="depth-section-content"
        id={`disparity-offset-content-${fileIndex}`}
        style="display: {disparityOffsetOpen ? 'block' : 'none'}; margin-top: 4px;"
      >
        <div style="display: flex; gap: 4px; align-items: center;">
          <input
            type="number"
            id={`disparity-offset-${fileIndex}`}
            bind:value={form.disparityOffset}
            step="0.1"
            style="flex: 1; padding: 2px; font-size: 11px;"
            placeholder="Offset added to disparity values"
            oninput={onFieldInput}
            onwheel={blurOnWheel}
          />
          <button
            class="reset-disparity-offset"
            data-file-index={fileIndex}
            style="padding: 2px 6px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 9px; height: 24px; flex: 0 0 auto;"
            title="Reset to 0"
            onclick={resetDisparityOffset}>↺</button
          >
        </div>
      </div>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <button
        class="depth-section-toggle"
        data-section={`mono-params-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (monoParamsOpen = !monoParamsOpen)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{monoParamsOpen ? '▼' : '▶'}</span> Depth from Mono Parameters ⭐
      </button>
      <div
        class="depth-section-content"
        id={`mono-params-${fileIndex}`}
        style="display: {monoParamsOpen ? 'block' : 'none'}; margin-top: 4px;"
      >
        <div style="display: flex; gap: 6px; align-items: end;">
          <div style="flex: 1;">
            <label for={`depth-scale-${fileIndex}`} style="display: block; font-size: 9px; font-weight: bold; margin-bottom: 2px;">Scale:</label>
            <input type="number" id={`depth-scale-${fileIndex}`} bind:value={form.depthScale} step="0.1" style="width: 100%; padding: 2px; font-size: 11px;" placeholder="Scale factor" oninput={onFieldInput} onwheel={blurOnWheel} />
          </div>
          <div style="flex: 1;">
            <label for={`depth-bias-${fileIndex}`} style="display: block; font-size: 9px; font-weight: bold; margin-bottom: 2px;">Bias:</label>
            <input type="number" id={`depth-bias-${fileIndex}`} bind:value={form.depthBias} step="0.1" style="width: 100%; padding: 2px; font-size: 11px;" placeholder="Bias offset" oninput={onFieldInput} onwheel={blurOnWheel} />
          </div>
          <div style="flex: 0 0 auto;">
            <button
              class="reset-mono-params"
              data-file-index={fileIndex}
              style="padding: 2px 6px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 9px; height: 24px;"
              title="Reset to Scale=1.0, Bias=0.0"
              onclick={resetMonoParams}>↺</button
            >
          </div>
        </div>
      </div>
    </div>
    {#if extent}
      <div class="depth-extent" style="font-size: 10px; margin-bottom: 8px;" title="Distance along the viewing direction. If this looks wrong, check the scale and the depth type.">
        Depth from {Number(extent[0].toPrecision(3))} to {Number(extent[1].toPrecision(3))} m
      </div>
    {/if}
    {#if isPngDerivedFile(data)}
      <div class="depth-group" style="margin-bottom: 8px;">
        <label for={`png-scale-factor-${fileIndex}`} style="display: block; font-size: 10px; font-weight: bold; margin-bottom: 2px;">{isDisparity ? PNG_SCALE_LABEL_DISPARITY : PNG_SCALE_LABEL} ⭐:</label>
        <input
          type="number"
          id={`png-scale-factor-${fileIndex}`}
          bind:value={form.pngScaleFactor}
          min="0.1"
          step="0.1"
          style="width: 100%; padding: 2px; font-size: 11px;"
          placeholder="1000 = millimetres, 256 = disparity / 256, 1 = metres"
          title={isDisparity
            ? 'Each stored value is divided by this to give disparity in pixels (256 for KITTI-style disparity PNGs)'
            : 'Each stored value is divided by this to give metres: 1000 when the PNG stores millimetres, 1 when it stores metres'}
          oninput={onFieldInput}
          onwheel={blurOnWheel}
        />
        <select
          id={`png-scale-preset-${fileIndex}`}
          aria-label="Common ways to store depth in a PNG"
          value={String(scalePreset)}
          style="width: 100%; padding: 2px; font-size: 11px; margin-top: 2px;"
          onchange={onScalePresetChange}
        >
          <option value="-1" disabled>Other scale</option>
          {#each scalePresets as preset, i}
            <option value={String(i)}>{preset.label}: {preset.steps}</option>
          {/each}
        </select>
        <div class="png-scale-resolution" style="font-size: 9px; color: var(--vscode-descriptionForeground); margin-top: 1px;">
          {describePngScale(Number(form.pngScaleFactor), isDisparity)}
        </div>
      </div>
    {/if}
    <div class="depth-group" style="margin-bottom: 8px;">
      <button
        class="depth-section-toggle"
        data-section={`rgb24-params-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (rgb24Open = !rgb24Open)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{rgb24Open ? '▼' : '▶'}</span> RGB to 24bit Conversion Mode
      </button>
      <div
        class="depth-section-content"
        id={`rgb24-params-${fileIndex}`}
        style="display: {rgb24Open ? 'block' : 'none'}; margin-top: 4px;"
      >
        <label for={`rgb24-conversion-mode-${fileIndex}`} style="display: block; font-size: 9px; font-weight: bold; margin-bottom: 2px;">Conversion Mode:</label>
        <select id={`rgb24-conversion-mode-${fileIndex}`} style="width: 100%; padding: 2px; font-size: 11px;" bind:value={form.rgb24ConversionMode} onchange={onFieldInput}>
          <option value="shift">RGB as 24-bit</option>
          <option value="multiply">Shift 255</option>
          <option value="red">Red Channel Only</option>
          <option value="green">Green Channel Only</option>
          <option value="blue">Blue Channel Only</option>
        </select>
        <div style="font-size: 9px; color: var(--vscode-descriptionForeground); margin-top: 1px;">How to extract depth from RGB channels (only used if image is RGB)</div>

        <label for={`rgb24-scale-factor-${fileIndex}`} style="display: block; font-size: 9px; font-weight: bold; margin-bottom: 2px; margin-top: 8px;">RGB24 Scale Factor:</label>
        <input type="number" id={`rgb24-scale-factor-${fileIndex}`} bind:value={form.rgb24ScaleFactor} style="width: 100%; padding: 2px; font-size: 11px;" step="1" min="1" oninput={onFieldInput} />
        <div style="font-size: 9px; color: var(--vscode-descriptionForeground); margin-top: 1px;">Divider for 24 bit image (e.g., 1000, so max value is 16777.215)</div>
      </div>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <button
        class="depth-section-toggle"
        data-section={`coordinate-convention-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (conventionOpen = !conventionOpen)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{conventionOpen ? '▼' : '▶'}</span> Coordinate Convention ⭐
      </button>
      <div
        class="depth-section-content"
        id={`coordinate-convention-${fileIndex}`}
        style="display: {conventionOpen ? 'block' : 'none'}; margin-top: 4px;"
      >
        <select id={`convention-${fileIndex}`} style="width: 100%; padding: 2px; font-size: 11px;" bind:value={form.convention} onchange={onConventionChange}>
          <option value="opengl">OpenGL (Y-up, Z-backward)</option>
          <option value="opencv">OpenCV (Y-down, Z-forward)</option>
        </select>
      </div>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <button
        class="depth-section-toggle"
        data-section={`color-image-${fileIndex}`}
        style="width: 100%; text-align: left; background: transparent; border: none; color: var(--vscode-foreground); cursor: pointer; padding: 2px 0; font-size: 10px; font-weight: bold; display: flex; align-items: center; gap: 4px;"
        onclick={() => (colorImageOpen = !colorImageOpen)}
      >
        <span class="toggle-icon" style="font-size: 8px;">{colorImageOpen ? '▼' : '▶'}</span> Color Image (optional)
      </button>
      <div
        class="depth-section-content"
        id={`color-image-${fileIndex}`}
        style="display: {colorImageOpen ? 'block' : 'none'}; margin-top: 4px;"
      >
        <button
          class="select-color-image"
          data-file-index={fileIndex}
          style="width: 100%; padding: 4px 8px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 11px; text-align: left;"
          onclick={selectColorImage}
          >📁 Select Color Image...</button
        >
        {#if host.getStoredColorImageName(fileIndex)}
          <div style="font-size: 9px; color: var(--vscode-textLink-foreground); margin-top: 2px; display: flex; align-items: center; gap: 4px;">
            📷 Current: {host.getStoredColorImageName(fileIndex)}
            <button
              class="remove-color-image"
              data-file-index={fileIndex}
              style="font-size: 8px; padding: 1px 4px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer;"
              onclick={removeColorImage}>✕</button
            >
          </div>
        {/if}
      </div>
    </div>
    <div class="depth-group" style="margin-bottom: 8px;">
      <div style="display: flex; gap: 4px;">
        <button
          class="apply-depth-settings"
          data-file-index={fileIndex}
          style="flex: 1; padding: 4px 8px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 11px; {liveUpdateEnabled ? 'display:none;' : ''}"
          onclick={applyDepthSettings}>Apply Settings</button
        >
        <button
          class="save-ply-file"
          data-file-index={fileIndex}
          style="flex: 1; padding: 4px 8px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 11px;"
          onclick={savePlyFile}>💾 Save as PLY</button
        >
      </div>
      <div style="display: flex; gap: 4px; margin-top: 4px;">
        <button
          class="use-as-default-settings"
          data-file-index={fileIndex}
          style="flex: 1; padding: 4px 8px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 11px;"
          onclick={useAsDefaultSettings}>{isDefault ? '✓ Current Default' : '⭐ Use as Default'}</button
        >
        <button
          class="reset-to-default-settings"
          data-file-index={fileIndex}
          style="flex: 1; padding: 4px 8px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 11px;"
          onclick={resetToDefaultSettings}>⭐ Reset to Default</button
        >
      </div>
    </div>
  </div>
</div>
