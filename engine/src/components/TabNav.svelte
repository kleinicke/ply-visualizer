<script lang="ts">
  import { uiState } from '../state/ui.svelte';
  import { experimentState } from '../state/experiments.svelte';

  let { host }: { host: any } = $props();

  const tabs = [
    { id: 'files', label: 'Files' },
    { id: 'camera', label: 'Camera' },
    { id: 'controls', label: 'Controls' },
    { id: 'info', label: 'Info' },
  ];

  function onTabClick(tabId: string) {
    host.switchTab(uiState.activeTab === tabId ? null : tabId);
  }

  // Arrow keys walk the strip like any tab list; unlike a click they never
  // collapse the panel.
  function onTabKeydown(event: KeyboardEvent, position: number) {
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const target =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : step
            ? (position + step + tabs.length) % tabs.length
            : -1;
    if (target < 0) {
      return;
    }
    event.preventDefault();
    host.switchTab(tabs[target].id);
    const strip = (event.currentTarget as HTMLElement).parentElement;
    strip?.querySelector<HTMLElement>(`[data-tab="${tabs[target].id}"]`)?.focus();
  }
</script>

<div class="tab-navigation" role="tablist" aria-label="Viewer panels">
  {#each tabs as tab, position (tab.id)}
    <button
      class="tab-button"
      class:active={uiState.activeTab === tab.id}
      data-tab={tab.id}
      id="tab-button-{tab.id}"
      role="tab"
      aria-selected={uiState.activeTab === tab.id}
      aria-expanded={uiState.activeTab === tab.id}
      aria-controls="{tab.id}-tab"
      title={uiState.activeTab === tab.id
        ? `Click again to collapse the ${tab.label} panel`
        : uiState.activeTab === null
          ? `Show the ${tab.label} panel`
          : undefined}
      onkeydown={event => onTabKeydown(event, position)}
      onclick={() => onTabClick(tab.id)}
      >{tab.label}{#if experimentState.on.panelChevron && uiState.activeTab === tab.id}<span
          class="tab-chevron"
          aria-hidden="true">▾</span
        >{/if}</button
    >
  {/each}
</div>

<style>
  /* Design experiment `panelChevron`: the active tab folds the panel on a click. */
  .tab-chevron {
    display: inline-block;
    margin-left: 4px;
    font-size: 10px;
    opacity: 0.75;
  }
</style>
