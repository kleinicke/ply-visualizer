<script lang="ts">
  import { uiState } from '../state/ui.svelte';

  let { onStop, onLoadAgain }: { onStop: () => void; onLoadAgain: () => void } = $props();
</script>

<div id="loading" class="loading" class:hidden={!uiState.loadingVisible} role="region" aria-label="Loading">
  <div class="spinner"></div>
  <p>{uiState.loadingTitle}</p>
  {#if uiState.loadingDetail !== null}
    <p class="loading-detail">{uiState.loadingDetail}</p>
  {/if}
  {#if uiState.loadingMemory !== null}
    <p class="loading-detail" id="loading-memory">{uiState.loadingMemory}</p>
  {/if}
  <button id="stop-loading" class="loading-button" onclick={onStop}>Stop</button>
</div>
{#if uiState.stoppedFileName !== null && !uiState.loadingVisible}
  <div id="loading-stopped" class="loading">
    <p>Stopped loading {uiState.stoppedFileName}.</p>
    <button id="load-again" class="loading-button" onclick={onLoadAgain}>Load again</button>
  </div>
{/if}
