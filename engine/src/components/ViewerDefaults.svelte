<script lang="ts">
  import { CONTROL_SCHEMES } from '../controlSchemeSwitcher';
  import { BUILT_IN_DEFAULTS, VIEWER_DEFAULT_KEYS } from '../hosts/viewerDefaults';
  import type { ViewerDefaults } from '../hosts/viewerDefaults';
  import { viewerDefaultsState } from '../state/viewerDefaults.svelte';
  import { filesState } from '../state/files.svelte';
  import { LENGTH_UNIT_CHOICES } from '../utils/lengthUnit';
  import { POINT_SIZE_STEP, pointSizeLimit } from './pointSizeControls';
  import { pointSizeText } from '../utils/pointSizeText';
  import { parseUserNumber } from '../utils/userNumber';
  import {
    changeViewerDefaults,
    cloudsWithOwnSize,
    defaultSizeIn,
    resetViewerDefaults,
    useDefaultSizeEverywhere,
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

  const mode = $derived(viewerDefaultsState.pointSizeMode);
  const automatic = $derived(mode === 'automatic');
  const inScene = $derived(mode === 'scene');
  const position = $derived(automatic ? 1 : viewerDefaultsState.pointSize);
  // A slider edit also changes the opening size. Keep its range fixed as the
  // thumb moves, but let a value typed or starred elsewhere set a new range.
  let lastSlide = $state<{ mode: string; size: number; max: number } | null>(null);
  const sliderMax = $derived(
    lastSlide?.mode === mode && lastSlide.size === position
      ? lastSlide.max
      : inScene ? pointSizeLimit(position) : Math.max(20, position),
  );
  const sizeText = $derived(
    automatic ? 'Auto' : inScene || position < POINT_SIZE_STEP
      ? pointSizeText(position)
      : String(Number(position.toFixed(4))),
  );
  const ownSizes = $derived((filesState.entries, cloudsWithOwnSize(host).length));

  /** Moving the slider away from automatic starts in pixels, which suit clouds of any scale. */
  function movePointSize(event: Event, save: boolean) {
    const input = event.target as HTMLInputElement;
    const pointSize = input.valueAsNumber;
    const pointSizeMode = inScene ? 'scene' : 'pixels';
    lastSlide = { mode: pointSizeMode, size: pointSize, max: Number(input.max) };
    changeViewerDefaults(host, { pointSizeMode, pointSize }, true, save);
  }

  function typePointSize(event: Event) {
    const input = event.target as HTMLInputElement;
    const pointSize = parseUserNumber(input.value);
    if (pointSize > 0) {
      lastSlide = null;
      changeViewerDefaults(host, { pointSizeMode: inScene ? 'scene' : 'pixels', pointSize });
    } else {
      input.value = sizeText;
    }
  }

  function changeUnit(event: Event) {
    const unit = (event.target as HTMLSelectElement).value as ViewerDefaults['pointSizeMode'];
    if (unit === 'automatic') {
      backToAutomatic();
      return;
    }
    lastSlide = null;
    // Keep the full conversion precision so switching units and back doesn't
    // change the size. Only the displayed number is rounded.
    const pointSize = defaultSizeIn(host, unit) ?? (unit === 'scene' ? 0.01 : BUILT_IN_DEFAULTS.pointSize);
    changeViewerDefaults(host, { pointSizeMode: unit, pointSize });
  }

  function backToAutomatic(event?: MouseEvent) {
    event?.preventDefault();
    lastSlide = null;
    changeViewerDefaults(host, {
      pointSizeMode: 'automatic',
      pointSize: BUILT_IN_DEFAULTS.pointSize,
    });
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
    Every file you open from now on starts with these. You also see each change right away in the
    file that is open.
  </p>
  <div class="default-row">
    <label for="default-point-size">Point size</label>
    <input
      id="default-point-size"
      class="control-input size-field"
      type="text"
      inputmode="decimal"
      aria-label="Default point size value"
      value={sizeText}
      onfocus={event => (event.target as HTMLInputElement).select()}
      onchange={typePointSize}
    />
  </div>
  <div class="default-row slider-row">
    <input
      id="default-point-size-slider"
      type="range"
      aria-label="Default point size"
      min={POINT_SIZE_STEP}
      max={sliderMax}
      step={POINT_SIZE_STEP}
      value={position}
      aria-valuetext={automatic ? 'Automatic' : `${sizeText} ${inScene ? 'file units' : 'pixels'}`}
      title="Double-click for the automatic size"
      oninput={event => movePointSize(event, false)}
      onchange={event => movePointSize(event, true)}
      ondblclick={backToAutomatic}
    />
  </div>
  <div class="default-row">
    <label for="default-point-size-unit">Measured in</label>
    <select
      id="default-point-size-unit"
      class="control-input"
      value={mode}
      onchange={changeUnit}
    >
      <option value="automatic">Automatic</option>
      <option value="pixels">Pixels on screen</option>
      <option value="scene">Units of the file</option>
    </select>
  </div>
  {#if automatic}
    <p class="setting-description size-note">
      Move the slider to choose a size in pixels, or select file units to match the Files tab.
    </p>
  {:else}
    <p class="setting-description size-note">
      {inScene
        ? 'The same number as Point Size in the Files tab, for example 0.01 for 1 cm in a file in metres.'
        : 'With the whole cloud in view, so small and large clouds look alike. Points grow as you zoom in.'}
    </p>
    <button id="default-point-size-automatic" class="control-button" onclick={backToAutomatic}>
      Back to automatic size
    </button>
  {/if}
  {#if ownSizes > 0}
    <p id="own-point-sizes" class="setting-description size-note">
      {ownSizes === 1 ? '1 open cloud keeps its own size.' : `${ownSizes} open clouds keep their own sizes.`}
      <button class="inline-action" onclick={() => useDefaultSizeEverywhere(host)}>
        Use the default there too
      </button>
    </p>
  {/if}
  <div class="default-row">
    <label for="default-orientation">Camera orientation</label>
    <select
      id="default-orientation"
      class="control-input"
      title="LAS, LAZ, E57 and Stonex files always open Z up, as their formats define. PCD files open Z up unless you choose another orientation here."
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
      {#each CONTROL_SCHEMES as scheme}
        <option value={scheme.type}>{scheme.label}</option>
      {/each}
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
      title="Double-click to restore {BUILT_IN_DEFAULTS.background}%"
      onchange={onBackground}
      ondblclick={resetBackground}
    />
    <span class="default-value">{Math.round(viewerDefaultsState.background)}%</span>
  </div>
  {#if viewerDefaultsState.background !== BUILT_IN_DEFAULTS.background}
    <button id="default-background-reset" class="control-button" onclick={resetBackground}>
      Back to {BUILT_IN_DEFAULTS.background}% background
    </button>
  {/if}
  <div class="default-row">
    <label for="default-length-unit">Unit of distances</label>
    <select
      id="default-length-unit"
      class="control-input"
      title="For files that do not name their unit. Automatic: metres for scans, plain numbers for mesh formats. Numbers are not converted."
      value={viewerDefaultsState.lengthUnit}
      onchange={choose('lengthUnit')}
    >
      {#each LENGTH_UNIT_CHOICES as { value, label } (value)}
        <option {value}>{label}</option>
      {/each}
    </select>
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
  <div class="default-row">
    <label for="default-stream-copc">Load only visible detail of large COPC scans</label>
    <input
      id="default-stream-copc"
      type="checkbox"
      title="For COPC files (.copc.laz) above 20 million points: opens faster and uses less memory, but shows fewer points until you zoom in. Scans too large to open whole always load this way."
      checked={viewerDefaultsState.streamCopc}
      onchange={event =>
        changeViewerDefaults(host, {
          streamCopc: (event.target as HTMLInputElement).checked,
        })}
    />
  </div>
  <div class="default-row">
    <label for="default-copc-points">Points loaded of such a scan</label>
    <select
      id="default-copc-points"
      class="control-input"
      title="The most points held at once of a COPC scan that loads only its visible detail. More points show finer detail, but need more memory and a faster graphics card."
      value={viewerDefaultsState.copcMillionPoints}
      onchange={event =>
        changeViewerDefaults(host, {
          copcMillionPoints: Number((event.target as HTMLSelectElement).value) as 10 | 20 | 40,
        })}
    >
      <option value={10}>10 million</option>
      <option value={20}>20 million</option>
      <option value={40}>40 million</option>
    </select>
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
    flex: 0 0 38%;
    color: var(--vscode-foreground);
  }
  .default-row select,
  .default-row input[type='text'],
  .default-row input[type='range'] {
    flex: 1;
    min-width: 0;
    margin: 0;
  }
  .default-row input.size-field[type='text'] {
    flex: 0 0 76px;
    padding: 4px 6px;
    text-align: right;
  }
  .slider-row {
    margin-top: 0;
  }
  .default-row label[for='default-point-size'] {
    flex: 1;
  }
  .size-note {
    margin-top: 4px;
  }
  #default-point-size-automatic,
  #default-background-reset {
    margin: 6px 0 4px;
  }
  .inline-action {
    padding: 0;
    border: none;
    background: none;
    color: var(--vscode-textLink-foreground);
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
  }
  .default-row label[for='default-gamma'],
  .default-row label[for='default-stream-copc'] {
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
