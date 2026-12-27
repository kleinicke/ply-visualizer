<script lang="ts">
  import { parseUserNumber } from '../utils/userNumber';
  import { viewerState } from '../state/viewer.svelte';
  import { captureScreenshot, copyCameraStateToClipboard } from '../utils/viewCapture';

  let { host }: { host: any } = $props();
  let screenshotScale = $state(1);

  function onFovSliderInput(e: Event) {
    const newFov = parseFloat((e.target as HTMLInputElement).value);
    setFov(newFov);
  }

  function setFov(newFov: number) {
    host.camera.fov = newFov;
    host.camera.updateProjectionMatrix();
    viewerState.cameraFov = newFov;
    host.requestRender();
  }

  function onFovSliderReset(e: MouseEvent) {
    e.preventDefault();
    setFov(75);
  }

  function onFovInputCommit(e: Event) {
    const input = e.target as HTMLInputElement;
    const newFov = parseUserNumber(input.value);
    if (!isNaN(newFov) && newFov > 0) {
      setFov(newFov);
    } else {
      input.value = host.camera.fov.toFixed(2);
    }
  }

  function onFovInputKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      onFovInputCommit(e);
      (e.target as HTMLInputElement).blur();
    }
  }

  function onFovInputFocus(e: Event) {
    (e.target as HTMLInputElement).select();
  }

  function onClipPlaneCommit(which: 'near' | 'far', e: Event) {
    const input = e.target as HTMLInputElement;
    const value = parseUserNumber(input.value);
    const valid =
      !isNaN(value) &&
      value > 0 &&
      (which === 'near' ? value < host.camera.far : value > host.camera.near);
    if (valid) {
      host.camera[which] = value;
      host.camera.updateProjectionMatrix();
      if (which === 'near') {
        viewerState.cameraNear = value;
      } else {
        viewerState.cameraFar = value;
      }
      host.requestRender();
    } else {
      input.value = String(host.camera[which]);
    }
  }

  function onClipPlaneKeydown(which: 'near' | 'far', e: KeyboardEvent) {
    if (e.key === 'Enter') {
      onClipPlaneCommit(which, e);
      (e.target as HTMLInputElement).blur();
    }
  }

  function onScreenshot() {
    captureScreenshot(host, screenshotScale);
  }

  function onCopyCameraState() {
    copyCameraStateToClipboard(host);
  }

  function onResetCamera() {
    host.resetCameraToDefault();
  }
  function onModifyPosition() {
    host.showCameraPositionDialog();
  }
  function onModifyRotation() {
    host.showCameraRotationDialog();
  }
  function onModifyRotationCenter() {
    host.showRotationCenterDialog();
  }
</script>

<div class="camera-controls-section">
  <label for="camera-fov" style="font-size:10px;">Field of View:</label><br />
  <input
    type="range"
    id="camera-fov"
    min="10"
    max="150"
    step="1"
    value={viewerState.cameraFov}
    style="width:100%;margin:2px 0;"
    oninput={onFovSliderInput}
    ondblclick={onFovSliderReset}
    title="Double-click to reset"
  />
  <input
    type="text"
    id="fov-input"
    aria-label="Field of view in degrees"
    value={viewerState.cameraFov.toFixed(2)}
    style="font-size: 10px; width: 30px; border: none; background: transparent; color: var(--vscode-foreground); text-align: left; padding: 0; margin: 0; outline: none; cursor: text;"
    onblur={onFovInputCommit}
    onkeydown={onFovInputKeydown}
    onfocus={onFovInputFocus}
  /><span style="font-size:10px;">°</span>
</div>

<div class="camera-controls-section">
  <span style="font-size:10px;font-weight:bold;">Camera Position &amp; Rotation:</span>
  <div class="matrix-display">
    <div style="font-size:10px;margin:4px 0;">
      <div><strong>Position:</strong> {viewerState.cameraPositionText}</div>
      <div><strong>Rotation:</strong> {viewerState.cameraRotationText}</div>
      <div><strong>Rotation Center:</strong> {viewerState.cameraTargetText}</div>
    </div>
  </div>
  <div style="display:flex;gap:4px;margin-top:4px;">
    <button
      id="modify-camera-position"
      class="control-button"
      style="flex:1;font-size:9px;"
      onclick={onModifyPosition}>Modify Position</button
    >
  </div>
  <div style="display:flex;gap:4px;margin-top:4px;">
    <button
      id="modify-camera-rotation"
      class="control-button"
      style="flex:1;font-size:9px;"
      onclick={onModifyRotation}>Modify Rotation</button
    >
  </div>
  <div style="display:flex;gap:4px;margin-top:4px;">
    <button
      id="modify-rotation-center"
      class="control-button"
      style="flex:1;font-size:9px;"
      onclick={onModifyRotationCenter}>Modify Rotation Center</button
    >
  </div>
  <button id="reset-camera-matrix" class="control-button" style="margin-top:12px;" onclick={onResetCamera}
    >Reset Camera</button
  >
</div>

<div class="camera-controls-section">
  <span style="font-size:10px;font-weight:bold;">Clip Planes (near / far):</span>
  <div style="display:flex;gap:4px;margin-top:2px;align-items:center;">
    <input
      type="text"
      id="camera-near-input"
      aria-label="Near clip plane distance"
      title="Near clip plane"
      value={String(viewerState.cameraNear)}
      style="font-size:10px;flex:1;min-width:0;"
      onblur={e => onClipPlaneCommit('near', e)}
      onkeydown={e => onClipPlaneKeydown('near', e)}
      onfocus={onFovInputFocus}
    />
    <input
      type="text"
      id="camera-far-input"
      aria-label="Far clip plane distance"
      title="Far clip plane"
      value={String(viewerState.cameraFar)}
      style="font-size:10px;flex:1;min-width:0;"
      onblur={e => onClipPlaneCommit('far', e)}
      onkeydown={e => onClipPlaneKeydown('far', e)}
      onfocus={onFovInputFocus}
    />
  </div>
  <div style="display:flex;gap:4px;margin-top:8px;">
    <!-- margin-bottom:0 overrides .camera-controls-section .control-button's
         4px stacking margin, which otherwise makes the non-last-child button
         4px shorter than its stretch-aligned sibling in this row. -->
    <button
      id="save-screenshot"
      class="control-button"
      style="flex:1;min-width:0;margin-bottom:0;font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
      onclick={onScreenshot}>Save Screenshot</button
    >
    <select
      id="screenshot-scale"
      bind:value={screenshotScale}
      aria-label="Screenshot size"
      title="Screenshot size: the same view with 1, 2 or 4 times the pixels per side"
      style="font-size:9px;"
    >
      <option value={1}>1x</option>
      <option value={2}>2x</option>
      <option value={4}>4x</option>
    </select>
    <button
      id="copy-camera-state"
      class="control-button"
      style="flex:1;min-width:0;margin-bottom:0;font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
      onclick={onCopyCameraState}>Copy Camera JSON</button
    >
  </div>
</div>
