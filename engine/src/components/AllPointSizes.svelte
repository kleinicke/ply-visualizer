<script lang="ts">
  import SizeInput from './SizeInput.svelte';
  import { pointSizeText } from '../utils/pointSizeText';
  import { filesState } from '../state/files.svelte';
  import type { FileItemHost } from './fileListTypes';
  import { POINT_SIZE_STEP, pointSizeLimit, pointSizeTargets } from './pointSizeControls';

  let { host }: { host: FileItemHost } = $props();

  /**
   * One size for every cloud with a point size control, at the foot of the file list.
   *
   * Absolute rather than a multiplier: the per-file sliders show real sizes, and
   * a hidden factor between what they read and what is drawn is worse than
   * simply setting them.
   *
   * It stays *inactive* until used, and goes back to inactive whenever the
   * clouds disagree — which happens the moment someone adjusts one row on its
   * own. An active control claiming a single number while the scene holds three
   * different ones would be lying, and stepping such a slider would silently
   * flatten sizes the user had deliberately set.
   */
  const scope = $derived(host.comparison.editIds);
  const targets = $derived(pointSizeTargets(filesState.entries, scope));
  const sizes = $derived(targets.map(index => filesState.entries[index].state.pointSize));
  const cloudCount = $derived(targets.length);
  const inSync = $derived(
    cloudCount > 0 && sizes.every(size => Math.abs(size - sizes[0]) < 1e-9),
  );

  // Dimmed means one thing only: the clouds are not all on the same size, so
  // there is no single number for this control to honestly show. Clouds that
  // already agree - the normal case on load - leave it live.
  const active = $derived(inSync);
  const shownSize = $derived(inSync && cloudCount > 0 ? sizes[0] : 0);
  const sliderMax = $derived(
    targets.reduce(
      (max, index) => Math.max(max, pointSizeLimit(filesState.entries[index].state.openingPointSize)),
      0,
    ),
  );

  function applyToAll(size: number) {
    if (!(size > 0)) {
      return;
    }
    for (const index of targets) {
      host.updatePointSize(index, size);
    }
    host.requestRender();
  }

  function onSliderInput(event: Event) {
    applyToAll(parseFloat((event.target as HTMLInputElement).value));
  }

  /**
   * Double-click puts every cloud back on the size it opened with: the
   * user's default, a size its format recommends, or one pixel. Those can differ between clouds, so
   * there is no single default value for this slider to jump to.
   */
  function resetAll(event: MouseEvent) {
    event.preventDefault();
    for (const index of targets) {
      host.updatePointSize(index, host.fileEntries.require(index).state.openingPointSize);
    }
    host.requestRender();
  }

  /**
   * Clicking a dimmed control adopts the first cloud's size for everything,
   * which is what makes it meaningful again - and it is an explicit action
   * rather than a silent flattening of sizes someone chose per file.
   */
  function engage() {
    if (!inSync) {
      applyToAll(sizes[0] || 0.005);
    }
  }
</script>

{#if cloudCount > 1 || (scope && cloudCount > 0)}
  <!-- The file rows' own frame, without their class: several specs count
       `.file-item`, and this is a footer control rather than a file. -->
  <div
    class="all-point-sizes"
    style="background-color: var(--vscode-list-hoverBackground); border: 1px solid var(--vscode-sideBar-border); border-radius: 4px; margin-bottom: 8px; padding: 8px; font-size: 11px; opacity: {active
      ? 1
      : 0.65};"
  >
    <!-- Same markup and classes as a file row's own point-size control, so the
         shared one reads as the same kind of thing rather than as a stray
         widget with its own look. -->
    <div class="point-size-control" style="margin-top: 0;">
      <label for="all-point-sizes-slider">{scope ? `Size (${cloudCount})` : 'All Sizes:'}</label>
      <input
        type="range"
        id="all-point-sizes-slider"
        class="size-slider"
        min={POINT_SIZE_STEP}
        max={sliderMax}
        step={POINT_SIZE_STEP}
        value={shownSize}
        style="width: 100%;"
        oninput={onSliderInput}
        onpointerdown={engage}
        ondblclick={resetAll}
        title={active
          ? 'Sets the size for ' + cloudCount + ' compatible clouds. Double-click to reset each to its default'
          : 'The clouds are at different sizes - click to put them all on one'}
      />
      <SizeInput
        id="all-point-sizes-value"
        label={scope ? 'Point size for ' + cloudCount + ' files' : 'Point size for all clouds'}
        value={inSync ? pointSizeText(shownSize) : ''}
        width={44}
        placeholder="mixed"
        title="Type a size, including one beyond the slider's range"
        oncommit={applyToAll}
      />
    </div>
  </div>
{/if}
