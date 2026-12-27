<script lang="ts">
  import type { SpatialData } from '../interfaces';
  import { loadRegistrationWasm } from '../registration/wasmLoader';
  import { filesState } from '../state/files.svelte';
  import { scalarRange, setScalarRange } from '../utils/scalarRange';
  import { colorScale, colorScaleValues, formatScaleValue } from '../visualization/colorScale';

  let {
    host,
    index,
    data,
    colorMode,
  }: { host: any; index: number; data: SpatialData; colorMode: string } = $props();

  // The range lives with the field, not in a rune; this follows a change.
  let version = $state(0);
  const scale = $derived.by(() => {
    filesState.entries;
    version;
    const current = colorScale(data, colorMode);
    return current?.kind === 'range' ? current : null;
  });
  const custom = $derived.by(() => {
    version;
    const values = scale && colorScaleValues(data, colorMode);
    return !!values && scalarRange(values) !== null;
  });

  function apply(range: readonly [number, number] | null) {
    const values = colorScaleValues(data, colorMode);
    if (!values) return;
    setScalarRange(values, range);
    version++;
    host.onFileColorModeChange(index, colorMode);
    host.updateFileList();
  }

  function onInput(event: Event, end: 0 | 1) {
    const input = event.currentTarget as HTMLInputElement;
    const value = input.valueAsNumber;
    const range: [number, number] = [scale!.min, scale!.max];
    range[end] = value;
    if (Number.isFinite(value) && range[0] < range[1]) {
      apply(range);
    } else {
      input.value = formatScaleValue(end ? scale!.max : scale!.min);
      host.showStatus('The largest value must be above the smallest.');
    }
  }

  async function withoutOutliers() {
    const values = colorScaleValues(data, colorMode);
    const wasm = (await loadRegistrationWasm()) as unknown as {
      scalar_percentiles(values: Float32Array, low: number, high: number): Float32Array;
    } | null;
    if (!values || !wasm) return;
    const floats = values instanceof Float32Array ? values : Float32Array.from(values);
    const [min, max] = wasm.scalar_percentiles(floats, 0.02, 0.98);
    if (min < max) apply([min, max]);
    else host.showStatus('Almost all points have the same value, so the full range stays.');
  }
</script>

{#if scale}
  <div class="color-range">
    <input
      type="number"
      step="any"
      aria-label="Smallest value on the color scale"
      title="Points at or below this value get the first color"
      value={formatScaleValue(scale.min)}
      onchange={event => onInput(event, 0)}
    />
    <span>to</span>
    <input
      type="number"
      step="any"
      aria-label="Largest value on the color scale"
      title="Points at or above this value get the last color"
      value={formatScaleValue(scale.max)}
      onchange={event => onInput(event, 1)}
    />
    <button
      type="button"
      title="Leave out the lowest and highest 2% of the values, so a few outliers do not flatten the colors"
      onclick={withoutOutliers}>2-98%</button
    >
    <button type="button" disabled={!custom} title="Smallest to largest value in the file" onclick={() => apply(null)}
      >Full</button
    >
  </div>
{/if}

<style>
  .color-range {
    display: flex;
    gap: 4px;
    align-items: center;
    flex-basis: 100%;
    margin-top: 4px;
    font-size: 10px;
  }
  input {
    flex: 1;
    min-width: 0;
    font-size: 10px;
    padding: 2px 4px;
    color: var(--vscode-input-foreground);
    background: var(--vscode-input-background);
    border: 1px solid var(--vscode-input-border, #666);
  }
  button {
    font-size: 10px;
    padding: 2px 6px;
    color: var(--vscode-button-secondaryForeground, inherit);
    background: var(--vscode-button-secondaryBackground, transparent);
    border: 1px solid var(--vscode-panel-border, #666);
    border-radius: 2px;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
