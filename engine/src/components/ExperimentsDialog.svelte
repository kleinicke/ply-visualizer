<script lang="ts">
  // Design experiments (../experiments.ts): one switch per proposal, all off
  // by default. VS Code keeps them in its settings; elsewhere they are kept
  // in browser storage and applied at once.
  import { experimentsForHost, setStoredExperiment, type ExperimentKey } from '../experiments';
  import { experimentState } from '../state/experiments.svelte';
  import { isJetBrainsHost, isWebExtension } from '../hosts/ideEnvironment';

  let { host }: { host: any } = $props();
  // Seeded once: the host does not change while the panel lives.
  // svelte-ignore state_referenced_locally
  const inVsCode = !!host.runningInVSCode || isWebExtension;
  const list = experimentsForHost(inVsCode ? 'vscode' : isJetBrainsHost ? 'jetbrains' : 'web');
  let open = $state(false);

  function openSettings() {
    host.vscode.postMessage({ type: 'openExperimentsSettings' });
  }
</script>

<div class="panel-section">
  <h4>Design experiments</h4>
  {#if inVsCode}
    <button class="control-button" id="open-experiments" onclick={openSettings}>
      Open experiment settings…
    </button>
  {:else}
    <button
      class="control-button"
      id="open-experiments"
      aria-expanded={open}
      aria-controls="experiments-list"
      onclick={() => (open = !open)}
    >
      {open ? 'Hide' : 'Show'} design experiments
    </button>
    {#if open}
      <div class="experiments-list" id="experiments-list">
        {#each list as experiment (experiment.key)}
          <label>
            <input
              type="checkbox"
              checked={experimentState.on[experiment.key as ExperimentKey] === true}
              onchange={event =>
                setStoredExperiment(
                  experiment.key as ExperimentKey,
                  (event.currentTarget as HTMLInputElement).checked
                )}
            />
            <span><b>{experiment.title}</b><small>{experiment.summary}</small></span>
          </label>
        {/each}
      </div>
    {/if}
  {/if}
  <p class="setting-description">
    Proposed design changes, each off by default, to compare before deciding.
  </p>
</div>

<style>
  .experiments-list {
    display: grid;
    gap: 4px;
    margin-top: 8px;
  }
  .experiments-list label {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 11px;
    cursor: pointer;
  }
  .experiments-list input {
    margin-top: 2px;
  }
  .experiments-list span {
    display: grid;
    gap: 2px;
  }
  .experiments-list small {
    opacity: 0.75;
    line-height: 1.35;
  }
</style>
