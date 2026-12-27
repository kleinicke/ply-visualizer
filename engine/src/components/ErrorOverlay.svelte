<script lang="ts">
  import { uiState } from '../state/ui.svelte';
  import { clearError } from '../ui/status';

  // Only notices (a file with nothing to draw, a file cut short): nothing
  // failed, so the overlay is not titled or coloured as an error.
  const noticeOnly = $derived(
    uiState.errorEntries.length > 0 && uiState.errorEntries.every(entry => entry.kind === 'notice')
  );
  const allText = $derived(uiState.errorEntries.map(entry => entry.message).join('\n\n'));

  // Escape closes the message, as it closes every dialog. A dialog on top
  // handles its own Escape first (modalDialog stops the event).
  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && uiState.isErrorVisible && !event.defaultPrevented) {
      clearError();
    }
  }

  async function copyError() {
    try {
      await navigator.clipboard.writeText(allText);
    } catch (_err) {
      // Fallback for older browsers without Clipboard API access
      const textArea = document.createElement('textarea');
      textArea.value = allText;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div
  id="error"
  class="error"
  class:notice={noticeOnly}
  class:hidden={!uiState.isErrorVisible}
  role="region"
  aria-labelledby="error-title"
  aria-live="assertive"
>
  <div class="error-header">
    <h3 id="error-title">{noticeOnly ? 'Notice' : 'Error'}</h3>
    <div class="error-buttons">
      <button
        id="error-copy"
        class="error-copy-btn"
        title="Copy message"
        aria-label="Copy message"
        onclick={copyError}
      >
        📋
      </button>
      <button
        id="error-close"
        class="error-close-btn"
        title="Close message (Esc)"
        aria-label="Close message"
        onclick={clearError}
      >
        ✕
      </button>
    </div>
  </div>
  <div
    id="error-message"
    style="user-select: text; -webkit-user-select: text; -moz-user-select: text; -ms-user-select: text;"
  >
    {#each uiState.errorEntries as entry (entry.message)}
      <p class="error-entry" class:error-entry-notice={entry.kind === 'notice'}>{entry.message}</p>
    {/each}
  </div>
</div>
