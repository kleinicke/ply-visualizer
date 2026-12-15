<script lang="ts">
  import type { Snippet } from 'svelte';
  import { modalDialog } from '../utils/modalDialog';

  let { onClose, children }: { onClose: () => void; children: Snippet } = $props();

  function onBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;"
  onclick={onBackdropClick}
>
  <div
    use:modalDialog={{ onEscape: onClose }}
    style="background: white; padding: 20px; border-radius: 8px; box-sizing: border-box; min-width: min(300px, calc(100vw - 16px)); max-width: min(400px, calc(100vw - 16px)); max-height: calc(100vh - 16px); overflow: auto; outline: none;"
  >
    {@render children()}
  </div>
</div>
