<script lang="ts">
  import type { CameraParams } from '../interfaces';
  import { modalDialog } from '../utils/modalDialog';

  let {
    fileName,
    onSubmit,
    onCancel,
  }: {
    fileName: string;
    onSubmit: (params: CameraParams) => void;
    onCancel: () => void;
  } = $props();

  // Shown in the dialog: a browser alert() is silently blocked in VS Code webviews.
  let validationError = $state('');
  let depthType = $state<'euclidean' | 'orthogonal' | 'disparity' | 'inverse_depth'>('euclidean');

  let fxInputEl: HTMLInputElement;

  $effect(() => {
    setTimeout(() => fxInputEl?.focus(), 100);
  });

  function submit() {
    const fx = parseFloat((document.getElementById('depth-fx') as HTMLInputElement).value);
    const fyRaw = (document.getElementById('depth-fy') as HTMLInputElement).value;
    const fy = fyRaw ? parseFloat(fyRaw) : fx;
    const cxRaw = (document.getElementById('depth-cx') as HTMLInputElement).value;
    const cyRaw = (document.getElementById('depth-cy') as HTMLInputElement).value;
    const cx = cxRaw ? parseFloat(cxRaw) : undefined;
    const cy = cyRaw ? parseFloat(cyRaw) : undefined;
    const cameraModel = (document.getElementById('camera-model') as HTMLSelectElement).value as
      | 'pinhole-ideal'
      | 'pinhole-opencv'
      | 'fisheye-equidistant'
      | 'fisheye-opencv'
      | 'fisheye-kb3'
      | 'fisheye624';
    const coefficientCounts: Record<string, number> = {
      'pinhole-opencv': 14,
      'fisheye-opencv': 4,
      'fisheye-kb3': 4,
      fisheye624: 12,
    };
    const coefficientText = (document.getElementById('camera-coefficients') as HTMLInputElement).value;
    const coefficientCount = coefficientCounts[cameraModel] ?? 0;
    const coefficients = coefficientCount
      ? coefficientText.split(',').slice(0, coefficientCount).map(value => Number(value.trim()))
      : undefined;
    const baseline = parseFloat((document.getElementById('depth-baseline') as HTMLInputElement).value);
    const disparityOffset = parseFloat(
      (document.getElementById('depth-disparity-offset') as HTMLInputElement).value
    );

    if (isNaN(fx) || fx <= 0) {
      validationError = 'Invalid focal length X (fx)';
      return;
    }
    if (!Number.isFinite(fy) || fy <= 0) {
      validationError = 'Invalid focal length Y (fy)';
      return;
    }
    if ((cx !== undefined && !Number.isFinite(cx)) || (cy !== undefined && !Number.isFinite(cy))) {
      validationError = 'Invalid principal point (cx, cy)';
      return;
    }
    if (coefficientCount && (coefficients?.length !== coefficientCount || coefficients.some(value => !Number.isFinite(value)))) {
      validationError = `This model requires exactly ${coefficientCount} finite comma-separated coefficients`;
      return;
    }
    if (depthType === 'disparity' && (isNaN(baseline) || baseline <= 0)) {
      validationError = 'Invalid baseline for disparity mode';
      return;
    }

    onSubmit({
      fx,
      fy,
      cx,
      cy,
      depthType,
      cameraModel,
      baseline: depthType === 'disparity' ? baseline : undefined,
      disparityOffset: depthType === 'disparity' ? disparityOffset : undefined,
      coefficients,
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
          value="525"
          style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        />
      </div>
      <div>
        <label for="depth-fy" style="display: block; margin-bottom: 5px;">Focal Length Y (fy):</label>
        <input
          type="number"
          id="depth-fy"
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
          placeholder="Auto (width/2)"
          style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
        />
      </div>
      <div>
        <label for="depth-cy" style="display: block; margin-bottom: 5px;">Principal Point Y (cy):</label>
        <input
          type="number"
          id="depth-cy"
          step="0.1"
          placeholder="Auto (height/2)"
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
            value="120"
            style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
          />
        </div>
        <div>
          <label for="depth-disparity-offset" style="display: block; margin-bottom: 5px;">Disparity Offset:</label>
          <input
            type="number"
            id="depth-disparity-offset"
            step="0.1"
            value="0"
            style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
          />
        </div>
      </div>
    </div>

    <div style="margin-bottom: 20px;">
      <label for="camera-model" style="display: block; margin-bottom: 5px;">Camera Model:</label>
      <select
        id="camera-model"
        style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;"
      >
        <!-- Two general models; every other one is a special case with
             coefficients left at zero, and unused terms cost nothing because
             `resolveCameraModel` reduces to the cheapest equivalent model. -->
        <option value="pinhole-opencv">Pinhole</option>
        <option value="fisheye624">Fisheye</option>
      </select>
      <label for="camera-coefficients" style="display: block; margin: 8px 0 5px;">Ordered distortion coefficients:</label>
      <input id="camera-coefficients" value="0,0,0,0,0,0,0,0,0,0,0,0,0,0" style="width: 100%; padding: 8px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); border-radius: 4px;" />
      <div style="font-size: 10px; color: var(--vscode-descriptionForeground); margin-top: 3px;">All zero is an ideal pinhole or an equidistant fisheye. Pinhole: k1,k2,p1,p2,k3,k4,k5,k6,s1,s2,s3,s4,tauX,tauY · Fisheye: k0..k5,p0,p1,s0..s3 — OpenCV fisheye k1..k4 and Kannala-Brandt k0..k3 are the first four of these</div>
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
