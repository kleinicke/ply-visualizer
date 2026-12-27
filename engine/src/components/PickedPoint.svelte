<script lang="ts">
  import { filesState } from '../state/files.svelte';
  import { pickedPointState } from '../state/pickedPoint.svelte';
  import { uiState } from '../state/ui.svelte';
  import type { PickedPoint } from '../utils/pickedPoint';

  let { host }: { host: any } = $props();

  // A removed file takes its point along; so does the last file.
  const picked = $derived.by(() => {
    filesState.entries;
    filesState.statsTick;
    const current = pickedPointState.current;
    return current && (current.data ? host.spatialFiles.includes(current.data) : host.fileEntries.length)
      ? current
      : null;
  });

  // Double-clicking also sets the rotation centre, so attributes the file was
  // opened without are only read for someone looking at them.
  $effect(() => {
    const shown = uiState.activeTab === 'info' ? picked : null;
    shown?.complete?.().then(
      full => replace(shown, full),
      error => {
        replace(shown, { ...shown, complete: undefined });
        host.showError(error instanceof Error ? error.message : String(error));
        host.updateFileList();
      }
    );
  });

  function replace(shown: PickedPoint, next: PickedPoint) {
    if (pickedPointState.current === shown) {
      pickedPointState.current = next;
    }
  }

  async function copy() {
    if (!picked) return;
    const position = picked.rows.slice(0, 3).map(row => row.value).join(' ');
    try {
      await navigator.clipboard.writeText(position);
      host.showStatus('Coordinates copied to clipboard.');
    } catch {
      host.showStatus(position);
    }
  }
</script>

{#if picked}
  <div id="picked-point" style="margin-top: 12px;">
    <div style="display: flex; align-items: center; justify-content: space-between;">
      <strong>{picked.title}</strong>
      <button id="copy-picked-point" class="control-button" style="width: auto; margin: 0; padding: 2px 8px;" onclick={copy}
        >Copy X Y Z</button
      >
    </div>
    {#if picked.data?.fileName && host.fileEntries.length > 1}
      <div style="overflow-wrap: anywhere;">{picked.data.fileName}</div>
    {/if}
    {#each picked.rows as row (row.label)}
      <div><strong>{row.label}:</strong> <span style="user-select: text;">{row.value}</span></div>
    {/each}
    {#if picked.complete}
      <div>Reading the other attributes…</div>
    {/if}
  </div>
{/if}
