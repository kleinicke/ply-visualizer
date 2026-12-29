<script lang="ts">
  import { untrack } from 'svelte';
  import type { CameraParams } from '../interfaces';
  import {
    ACCEPTED_COEFFICIENT_COUNTS,
    parseCoefficientList,
    fitCoefficientsToModel,
    normalizeToOfferedCameraModel,
  } from '../depth/cameraModels';
  import { modalDialog } from '../utils/modalDialog';

  let {
    fileName,
    initial,
    onSubmit,
    onCancel,
  }: {
    fileName: string;
    initial: CameraParams;
    onSubmit: (params: CameraParams) => void;
    onCancel: () => void;
  } = $props();

  // Each file gets a fresh form. Later defaults must not overwrite edits.
  const defaults = untrack(() => initial);
  const lens = normalizeToOfferedCameraModel(defaults.cameraModel, defaults.coefficients);
  let fx = $state<number | undefined>(defaults.fx);
  let fy = $state(defaults.fy);
  let cx = $state<number>();
  let cy = $state<number>();
  let depthType = $state(defaults.depthType);
  let baseline = $state<number | undefined>(defaults.baseline ?? 120);
  let disparityOffset = $state<number | undefined>(0);
  let imageRectified = $state(defaults.imageRectified ?? false);
  let cameraModel = $state<'pinhole-opencv' | 'fisheye624'>(
    lens.model === 'fisheye624' ? 'fisheye624' : 'pinhole-opencv'
  );

  // The models use different slots. Keep both drafts if the user switches.
  const coefficients = $state({
    'pinhole-opencv': (lens.model === 'pinhole-opencv' ? lens.coefficients : Array(14).fill(0)).join(','),
    fisheye624: (lens.model === 'fisheye624' ? lens.coefficients : Array(12).fill(0)).join(','),
  });
  const layouts = {
    'pinhole-opencv': ACCEPTED_COEFFICIENT_COUNTS['pinhole-opencv'],
    // OpenCV and Kannala-Brandt use the first four radial slots.
    fisheye624: [...ACCEPTED_COEFFICIENT_COUNTS['fisheye-opencv'], ...ACCEPTED_COEFFICIENT_COUNTS.fisheye624],
  };

  let validationError = $state('');
  let fxInputEl: HTMLInputElement;

  $effect(() => {
    const timer = setTimeout(() => fxInputEl?.focus(), 100);
    return () => clearTimeout(timer);
  });

  function submit() {
    if (fx === undefined || !Number.isFinite(fx) || fx <= 0) {
      validationError = 'Invalid focal length X (fx)';
      return;
    }
    // A cleared number input is null in Svelte. Treat it exactly like
    // an optional field left empty when the form opened.
    const focalY = fy ?? fx;
    if (!Number.isFinite(focalY) || focalY <= 0) {
      validationError = 'Invalid focal length Y (fy)';
      return;
    }
    if (!Number.isFinite(cx ?? 0) || !Number.isFinite(cy ?? 0)) {
      validationError = 'Invalid principal point (cx, cy)';
      return;
    }
    const terms = parseCoefficientList(coefficients[cameraModel]);
    const lengths = layouts[cameraModel];
    if (!terms || !lengths.includes(terms.length)) {
      const counts = lengths.slice(0, -1).join(', ') + ' or ' + lengths.at(-1);
      validationError = `Enter ${counts} coefficients separated by commas. Use 0 for unused terms.`;
      return;
    }
    if (depthType === 'disparity' && (baseline === undefined || !Number.isFinite(baseline) || baseline <= 0)) {
      validationError = 'Invalid baseline for disparity mode';
      return;
    }

    if (depthType === 'disparity' && !Number.isFinite(disparityOffset ?? 0)) {
      validationError = 'Enter a finite disparity offset.';
      return;
    }

    onSubmit({
      ...defaults,
      fx,
      fy: focalY,
      cx: cx ?? undefined,
      cy: cy ?? undefined,
      depthType,
      cameraModel,
      baseline: depthType === 'disparity' ? baseline : undefined,
      disparityOffset: depthType === 'disparity' ? disparityOffset ?? 0 : undefined,
      coefficients: fitCoefficientsToModel(cameraModel, terms),
      imageRectified,
    });
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(0, 0, 0, 0.5); display: flex; align-items: center; justify-content: center; z-index: 10000;"
>
  <div
    use:modalDialog={{ onEscape: onCancel, labelledBy: 'depth-dialog-title' }}
    style="background-color: var(--vscode-editor-background); color: var(--vscode-editor-foreground); padding: 20px; border-radius: 8px; border: 1px solid var(--vscode-input-border); box-sizing: border-box; width: min(600px, calc(100vw - 16px)); max-height: calc(100vh - 16px); overflow: auto; outline: none;"
  >
    <h3 id="depth-dialog-title" style="margin-top: 0;">Camera Parameters for {fileName}</h3>
    <p style="color: var(--vscode-descriptionForeground); margin-bottom: 20px;">
      Enter camera intrinsic parameters to convert depth image to point cloud:
    </p>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
      <div>
        <label for="depth-fx" style="display: block; margin-bottom: 5px;">Focal Length X (fx):</label>
        <input
          bind:this={fxInputEl}
          type="number"
          id="depth-fx"
          step="0.1"
          bind:value={fx}
          style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        />
      </div>
      <div>
        <label for="depth-fy" style="display: block; margin-bottom: 5px;">Focal Length Y (fy):</label>
        <input
          type="number"
          id="depth-fy"
          bind:value={fy}
          step="0.1"
          placeholder="Same as fx"
          style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        />
      </div>
      <div>
        <label for="depth-cx" style="display: block; margin-bottom: 5px;">Principal Point X (cx):</label>
        <input
          type="number"
          id="depth-cx"
          step="0.1"
          bind:value={cx}
          placeholder="Auto (image centre)"
          style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        />
      </div>
      <div>
        <label for="depth-cy" style="display: block; margin-bottom: 5px;">Principal Point Y (cy):</label>
        <input
          type="number"
          id="depth-cy"
          step="0.1"
          bind:value={cy}
          placeholder="Auto (image centre)"
          style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        />
      </div>
    </div>

    <div style="margin-bottom: 20px;">
      <label for="depth-type" style="display: block; margin-bottom: 5px;">Depth Type:</label>
      <select
        id="depth-type"
        style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        bind:value={depthType}
      >
        <option value="euclidean">Euclidean Distance (depth)</option>
        <option value="orthogonal">Orthogonal Distance (z)</option>
        <option value="disparity">Disparity</option>
        <option value="inverse_depth">Inverse Depth</option>
      </select>
    </div>

    <div
      id="disparity-params"
      style="display: {depthType === 'disparity'
        ? 'block'
        : 'none'}; margin-bottom: 20px; padding: 15px; background: var(--vscode-sideBar-background); border-radius: 4px;"
    >
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
        <div>
          <label for="depth-baseline" style="display: block; margin-bottom: 5px;">Baseline (mm):</label>
          <input
            type="number"
            id="depth-baseline"
            step="0.1"
            bind:value={baseline}
            style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
          />
        </div>
        <div>
          <label for="depth-disparity-offset" style="display: block; margin-bottom: 5px;">Disparity Offset:</label>
          <input
            type="number"
            id="depth-disparity-offset"
            step="0.1"
            bind:value={disparityOffset}
            style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
          />
        </div>
      </div>
    </div>

    <div style="margin-bottom: 20px;">
      <label for="camera-model" style="display: block; margin-bottom: 5px;">Camera Model:</label>
      <select
        id="camera-model"
        bind:value={cameraModel}
        style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
      >
        <!-- Two general models; every other one is a special case with
             coefficients left at zero, and unused terms cost nothing because
             `resolveCameraModel` reduces to the cheapest equivalent model. -->
        <option value="pinhole-opencv">Pinhole</option>
        <option value="fisheye624">Fisheye</option>
      </select>
      <label for="camera-coefficients" style="display: block; margin: 8px 0 5px;">Ordered distortion coefficients:</label>
      <input id="camera-coefficients" bind:value={coefficients[cameraModel]} style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;" />
      <div style="font-size: 11px; color: var(--vscode-descriptionForeground); margin-top: 3px;">
        {#if cameraModel === 'pinhole-opencv'}
          OpenCV accepts 4, 5, 8, 12 or 14 terms in order k1,k2,p1,p2,k3,k4,k5,k6,s1,s2,s3,s4,tauX,tauY.
        {:else}
          Enter the four OpenCV or Kannala-Brandt radial terms, or all 12 Fisheye624 terms in order k0..k5,p0,p1,s0..s3.
        {/if}
      </div>
      <label style="display: block; margin-top: 10px;">
        <input id="depth-rectified" type="checkbox" bind:checked={imageRectified} />
        Image already rectified (use a pinhole and ignore distortion)
      </label>
    </div>

    {#if validationError}
      <div id="depth-validation-error" role="alert" style="margin-bottom: 10px; color: var(--vscode-errorForeground, #c62828); font-size: 12px;">{validationError}</div>
    {/if}
    <div style="display: flex; justify-content: flex-end; gap: 10px;">
      <button
        id="depth-cancel"
        style="padding: 10px 20px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: 1px solid var(--vscode-input-border); border-radius: 4px; cursor: pointer;"
        onclick={onCancel}>Cancel</button
      >
      <button
        id="depth-ok"
        style="padding: 10px 20px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; border-radius: 4px; cursor: pointer;"
        onclick={submit}>Convert to Point Cloud</button
      >
    </div>
  </div>
</div>

<style>
  /* width: 100% plus padding overflowed each column and the dialog edge. */
  input {
    box-sizing: border-box;
  }
</style>
