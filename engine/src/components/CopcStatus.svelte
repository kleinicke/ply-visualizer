<script lang="ts">
  import { copcState } from '../state/copc.svelte';

  let { entryId }: { entryId: number } = $props();
  const scan = $derived(copcState.byEntry[entryId]);

  /** 358 million as "358M": the exact counts are in the tooltip. */
  function short(points: number): string {
    const millions = points / 1e6;
    return millions >= 1
      ? `${millions.toFixed(millions < 100 ? 1 : 0)}M`
      : points.toLocaleString();
  }
</script>

{#if scan}
  <div
    class="copc-status"
    role="status"
    title={`${scan.shown.toLocaleString()} of ${scan.total.toLocaleString()} points are loaded. The viewer loads the points you can see at this zoom. Measuring, aligning and saving use the loaded points only.`}
  >
    Showing {short(scan.shown)} of {short(scan.total)} points
    <span class="copc-hint">
      {scan.status === 'loading'
        ? 'Loading more detail…'
        : scan.status === 'limited'
          ? 'Zoom in to see more detail'
          : 'All detail for this view'}
    </span>
  </div>
{/if}

<style>
  .copc-status {
    margin: 2px 0 6px;
    padding: 4px 6px;
    border-left: 3px solid var(--vscode-charts-blue, #3794ff);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .copc-hint {
    display: block;
    opacity: 0.75;
  }
</style>
