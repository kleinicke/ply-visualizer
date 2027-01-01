<script lang="ts">
  import type { FlyNavigation } from '../flyNavigation';

  let { navigation, setting }: {
    navigation: FlyNavigation;
    setting: 'speed' | 'sensitivity';
  } = $props();

  const ui = $derived(navigation.state);
  const multiplier = $derived(Number(ui[setting].toPrecision(3)));
</script>

<label>
  {setting === 'speed' ? 'Speed' : 'Sensitivity'}
  <input
    id={'fly-' + setting}
    type="range"
    min="-3"
    max="3"
    step="0.5"
    value={Math.log2(ui[setting])}
    aria-valuetext={multiplier + '×'}
    oninput={event => (ui[setting] = 2 ** Number(event.currentTarget.value))}
    onpointerup={event => event.currentTarget.blur()}
    title="Double-click to reset to 1×"
    ondblclick={event => {
      event.preventDefault();
      ui[setting] = 1;
    }}
  />
  <span>{multiplier}×</span>
</label>

<style>
  label { display: flex; align-items: center; gap: 5px; margin-top: 8px; font-size: 11px; }
  input { flex: 1; min-width: 40px; }
  span { font-variant-numeric: tabular-nums; min-width: 34px; }
</style>
