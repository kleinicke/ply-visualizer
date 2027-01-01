<script lang="ts">
  import type { FlyNavigation } from '../flyNavigation';

  let { navigation }: { navigation: FlyNavigation } = $props();
  const ui = $derived(navigation.state);
  function change(event: Event) {
    navigation.controlsChanged();
    (event.currentTarget as HTMLSelectElement).blur();
  }

  function adjust(event: Event, key: 'speed'|'sensitivity') {
    const input=event.currentTarget as HTMLInputElement;
    ui[key] = 2 ** Number(input.value);
  }
</script>

<details class="navigation">
  <summary>Fly and trackpad controls</summary>
  <label>
    Fly through the scene
    <select id="enable-fly" class="control-input" bind:value={ui.flight} onchange={change}>
      <option value="hold">Hold keys</option>
      <option value="immediate">Fly immediately</option>
      <option value="off">Off</option>
    </select>
  </label>
  {#if ui.flight !== 'off'}
    <p>
      {ui.flight === 'hold' ? 'Tap for shortcuts. Hold to fly.' : 'Flight replaces the letter shortcuts.'}
      Move with W A S D, down with Q and up with E. Drag to aim while moving.
      Shift speeds up. Esc stops flight.
    </p>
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
  <label>
    Scroll input
    <select id="enable-trackpad" class="control-input" bind:value={ui.scroll} onchange={change}>
      <option value="auto">Automatic</option>
      <option value="mouse">Mouse</option>
      <option value="trackpad">Trackpad</option>
    </select>
  </label>
  {#if ui.scroll !== 'mouse'}
    <p>
      {#if ui.scroll === 'auto'}Use the wheel to zoom. If it rotates instead, choose Mouse.{/if}
      On a trackpad, scroll to rotate, Shift-scroll to pan and pinch to zoom.
    </p>
  {/if}
</details>
<style>
  .navigation { margin-top: 10px; font-size: 11px; }
  summary { cursor: pointer; }
  label { display: flex; align-items: center; gap: 5px; margin-top: 8px; }
  p { color: var(--vscode-descriptionForeground); margin: 4px 0; line-height: 1.4; }
  select { margin-left: auto; width: auto; min-width: 0; max-width: 54%; }
  input[type='range'] { flex: 1; min-width: 40px; }
  span { font-variant-numeric: tabular-nums; min-width: 34px; }
</style>
