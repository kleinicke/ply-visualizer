<script lang="ts">
  import type { SpatialData } from '../interfaces';
  import { filesState } from '../state/files.svelte';
  import { hiddenClasses, setHiddenClasses, toggledClasses } from '../utils/hiddenClasses';
  import { colorScale, colorScaleValues, presentClasses } from '../visualization/colorScale';
  import { gpuColormapFor } from '../visualization/scalarColormapGpu';

  let {
    host,
    index,
    data,
    colorMode,
  }: { host: any; index: number; data: SpatialData; colorMode: string } = $props();

  // The hidden classes live with the field, not in a rune; this follows a change.
  let version = $state(0);
  const scale = $derived.by(() => {
    filesState.entries;
    const current = colorScale(data, colorMode);
    return current?.kind === 'classes' && gpuColormapFor(host, data, colorMode) ? current : null;
  });
  const hidden = $derived.by(() => {
    filesState.entries;
    version;
    const values = scale && colorScaleValues(data, colorMode);
    return values ? hiddenClasses(values) : null;
  });

  function onClick(event: MouseEvent, value: number) {
    const values = colorScaleValues(data, colorMode);
    if (!values) return;
    const next = toggledClasses(presentClasses(values), hiddenClasses(values), value, event.shiftKey);
    setHiddenClasses(values, next);
    version++;
    // The click has flipped the box, also where the class stays as it was.
    (event.currentTarget as HTMLInputElement).checked = !next.has(value);
    host.onFileColorModeChange(index, colorMode);
    host.updateFileList();
  }
</script>

{#if scale}
  <details class="class-list">
    <summary
      >Show classes: {scale.classes.length + scale.more - (hidden?.size ?? 0)} of {scale.classes
        .length + scale.more}</summary
    >
    {#each scale.classes as item (item.value)}
      <label title="Click to show or hide this class. Shift-click to show it alone, and again to show all.">
        <input
          type="checkbox"
          checked={!hidden?.has(item.value)}
          onclick={event => onClick(event, item.value)}
        />
        <span class="swatch" style:background={item.color}></span>
        {item.label}
      </label>
    {/each}
    {#if scale.more}<small>and {scale.more} more</small>{/if}
  </details>
{/if}

<style>
  .class-list {
    flex-basis: 100%;
    margin-top: 4px;
    font-size: 10px;
  }
  summary {
    cursor: pointer;
  }
  label {
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 1px 0;
    user-select: none;
  }
  input {
    margin: 0;
  }
  .swatch {
    width: 10px;
    height: 10px;
    flex-shrink: 0;
    border: 1px solid #888;
    border-radius: 2px;
  }
</style>
