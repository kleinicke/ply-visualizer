<script lang="ts">
  import { viewerState } from '../state/viewer.svelte';
  import NavigationSlider from './NavigationSlider.svelte';
  import type { FlyNavigation } from '../flyNavigation';

  let { navigation }: { navigation: FlyNavigation } = $props();
  const ui = $derived(navigation.state);
</script>

<div class="panel-section navigation">
  <h4>Flight</h4>
  <label>
    <input
      id="enable-fly"
      type="checkbox"
      bind:checked={ui.flight}
      onclick={event => {
        if (event.detail) event.currentTarget.blur();
      }}
      onchange={() => navigation.controlsChanged()}
    />
    Fly with W A S D and Q E
  </label>
  <p>
    <strong>Arrow keys</strong>
    {viewerState.controlScheme === 'aim' ? 'look around in place.' : 'orbit the rotation center.'}
  </p>
  {#if ui.flight}
    <p>Q moves down, E moves up. Drag to aim while moving. Hold Shift to speed up. Esc stops flight.</p>
    <NavigationSlider {navigation} setting="speed" />
  {/if}
</div>
<style>
  .navigation { font-size: 11px; }
  label { display: flex; align-items: center; gap: 5px; margin-top: 8px; }
  p { color: var(--vscode-descriptionForeground); margin: 4px 0; line-height: 1.4; }
</style>
