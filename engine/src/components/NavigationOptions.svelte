<script lang="ts">
  import type { FlyNavigation } from '../flyNavigation';

  let { navigation }: { navigation: FlyNavigation } = $props();
  const ui = $derived(navigation.state);
  function toggle(event: Event, mode:'fly'|'trackpad') {
    const input=event.currentTarget as HTMLInputElement;
    navigation.setMode(mode,input.checked);
    input.blur();
  }

  function adjust(event: Event, key: 'speed'|'sensitivity') {
    const input=event.currentTarget as HTMLInputElement;
    ui[key] = 2 ** Number(input.value);
  }
</script>

<details class="navigation" open={ui.fly || ui.trackpad}>
  <summary>Fly and trackpad controls</summary>
  <label><input id="enable-fly" type="checkbox" checked={ui.fly} onchange={event=>toggle(event,'fly')} /> Fly through the scene</label>
  {#if ui.fly}
    <p>Use W A S D to move and Q / E to go down or up. Drag while moving to aim. Hold Shift to speed up. Escape exits flight.</p>
    <label><input id="always-aim" type="checkbox" bind:checked={ui.alwaysAim} onchange={event=>event.currentTarget.blur()} /> Aim while standing still</label>
    {#each ['speed','sensitivity'] as key}
      {@const prop = key === 'speed' ? 'speed' : 'sensitivity'}
      <label>
        {key==='speed' ? 'Speed' : 'Aim'}
        <input
          id={'fly-'+prop}
          type="range"
          min="-3"
          max="3"
          step="0.5"
          value={Math.log2(ui[prop])}
          oninput={event=>adjust(event,prop)}
          onpointerup={event=>event.currentTarget.blur()}
          title="Double-click to reset to 1×"
          ondblclick={event=>{event.preventDefault();ui[prop]=1;}}
        />
        <span>{Number(ui[prop].toPrecision(3))}×</span>
      </label>
    {/each}
  {/if}
  <label><input id="enable-trackpad" type="checkbox" checked={ui.trackpad} onchange={event=>toggle(event,'trackpad')} /> Trackpad gestures</label>
  {#if ui.trackpad}
    <p>Scroll to rotate, Shift-scroll to pan and pinch to zoom. This also changes how a mouse wheel works.</p>
  {/if}
</details>
<style>
  .navigation { margin-top: 10px; font-size: 11px; }
  summary { cursor: pointer; }
  label { display: flex; align-items: center; gap: 5px; margin-top: 8px; }
  p { color: var(--vscode-descriptionForeground); margin: 4px 0; line-height: 1.4; }
  input[type='range'] { flex: 1; min-width: 40px; }
  span { font-variant-numeric: tabular-nums; min-width: 34px; }
</style>
