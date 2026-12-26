<script lang="ts">
  import { BUILT_IN_DEFAULTS, VIEWER_DEFAULT_KEYS } from '../hosts/viewerDefaults';
  import type { ViewerDefaults } from '../hosts/viewerDefaults';
  import { viewerDefaultsState } from '../state/viewerDefaults.svelte';
  import { parseUserNumber } from '../utils/userNumber';
  import {
    changeViewerDefaults,
    resetViewerDefaults,
    type ViewerDefaultsHost,
  } from '../viewerDefaultsFeature';

  let { host }: { host: ViewerDefaultsHost } = $props();

  const changed = $derived(
    VIEWER_DEFAULT_KEYS.some(
      key =>
        viewerDefaultsState[key] !== BUILT_IN_DEFAULTS[key] &&
        // A leftover number means nothing while the size is automatic.
        !(key === 'pointSize' && viewerDefaultsState.pointSizeMode === 'automatic'),
    ),
  );

  function choose(key: keyof ViewerDefaults) {
    return (event: Event) =>
      changeViewerDefaults(host, { [key]: (event.target as HTMLSelectElement).value });
  }

  /** The two units differ by orders of magnitude, so a number never carries over. */
  function onPointSizeMode(event: Event) {
    const pointSizeMode = (event.target as HTMLSelectElement)
      .value as ViewerDefaults['pointSizeMode'];
    const firstCloud = host.fileEntries
      .ofKind('spatial')
      .find(entry => entry.spatial?.data.faceCount === 0);
    const pointSize =
      pointSizeMode === 'scene' ? (firstCloud?.state.pointSize ?? 0.01) : BUILT_IN_DEFAULTS.pointSize;
    changeViewerDefaults(host, { pointSizeMode, pointSize: Number(pointSize.toPrecision(3)) });
  }

  function onPointSize(event: Event) {
    const input = event.target as HTMLInputElement;
    const pointSize = parseUserNumber(input.value);
    if (pointSize > 0) {
      changeViewerDefaults(host, { pointSize });
    } else {
      input.value = String(viewerDefaultsState.pointSize);
    }
  }

  function onBackground(event: Event) {
    changeViewerDefaults(host, {
      background: parseFloat((event.target as HTMLInputElement).value),
    });
  }

  function resetBackground(event: MouseEvent) {
    event.preventDefault();
    changeViewerDefaults(host, { background: BUILT_IN_DEFAULTS.background });
  }
</script>

<div id="viewer-defaults" class="viewer-defaults">
  <p class="setting-description">
    Every file you open starts with these. Changes also show in the current view.
  </p>
  <div class="default-row">
    <label for="default-point-size-mode">Point size</label>
    <select
      id="default-point-size-mode"
      class="control-input"
      value={viewerDefaultsState.pointSizeMode}
      onchange={onPointSizeMode}
    >
      <option value="automatic">Automatic (smallest)</option>
      <option value="pixels">Pixels on screen</option>
      <option value="scene">Units of the file</option>
    </select>
  </div>
  {#if viewerDefaultsState.pointSizeMode !== 'automatic'}
    <div class="default-row">
      <label for="default-point-size">
        {viewerDefaultsState.pointSizeMode === 'pixels' ? 'Pixels' : 'Size'}
      </label>
      <input
        id="default-point-size"
        class="control-input"
        type="text"
        inputmode="decimal"
        value={viewerDefaultsState.pointSize}
        onchange={onPointSize}
      />
    </div>
    <p class="setting-description">
      {viewerDefaultsState.pointSizeMode === 'pixels'
        ? 'Measured with the whole cloud in view, so small and large clouds look alike. Points grow as you zoom in.'
        : 'The same number as the Point Size slider, for example 0.01 for 1 cm in a file in metres.'}
    </p>
  {/if}
  <div class="default-row">
    <label for="default-orientation">Camera orientation</label>
    <select
      id="default-orientation"
      class="control-input"
      title="LAS, LAZ, E57 and Stonex files always open Z up, as their formats define"
      value={viewerDefaultsState.orientation}
      onchange={choose('orientation')}
    >
      <option value="last-used">Last used (V / B)</option>
      <option value="y-up">Y up (OpenGL)</option>
      <option value="y-down">Y down (OpenCV)</option>
      <option value="z-up">Z up</option>
    </select>
  </div>
  <div class="default-row">
    <label for="default-controls">Mouse controls</label>
    <select
      id="default-controls"
      class="control-input"
      value={viewerDefaultsState.controls}
      onchange={choose('controls')}
    >
      <option value="legacy-trackball">Legacy Trackball</option>
      <option value="trackball">Trackball</option>
      <option value="orbit">Orbit</option>
      <option value="arcball">Arcball</option>
    </select>
  </div>
  <div class="default-row">
    <label for="default-edl">Eye Dome Lighting</label>
    <select
      id="default-edl"
      class="control-input"
      value={viewerDefaultsState.eyeDomeLighting}
      onchange={choose('eyeDomeLighting')}
    >
      <option value="auto">Auto</option>
      <option value="all">All</option>
      <option value="off">Off</option>
    </select>
  </div>
  <div class="default-row">
    <label for="default-background">Background</label>
    <input
      id="default-background"
      type="range"
      min="0"
      max="100"
      step="1"
      value={viewerDefaultsState.background}
      title="Double-click to reset"
      onchange={onBackground}
      ondblclick={resetBackground}
    />
    <span class="default-value">{Math.round(viewerDefaultsState.background)}%</span>
  </div>
  <div class="default-row">
    <label for="default-gamma">Gamma correction (brighter colors)</label>
    <input
      id="default-gamma"
      type="checkbox"
      checked={viewerDefaultsState.gammaCorrection}
      onchange={event =>
        changeViewerDefaults(host, {
          gammaCorrection: (event.target as HTMLInputElement).checked,
        })}
    />
  </div>
  {#if changed}
    <button id="reset-viewer-defaults" class="control-button" onclick={() => resetViewerDefaults(host)}>
      Reset defaults
    </button>
  {/if}
</div>

<style>
  .default-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 26px;
    margin-top: 6px;
    font-size: 11px;
  }
  .default-row label {
    flex: 0 0 44%;
    color: var(--vscode-foreground);
  }
  .default-row select,
  .default-row input[type='text'],
  .default-row input[type='range'] {
    flex: 1;
    min-width: 0;
    margin: 0;
  }
  .default-row label[for='default-gamma'] {
    flex: 1;
  }
  .default-row input[type='checkbox'] {
    margin: 0;
  }
  .default-value {
    min-width: 32px;
    text-align: right;
  }
  #reset-viewer-defaults {
    margin-top: 10px;
  }
</style>
