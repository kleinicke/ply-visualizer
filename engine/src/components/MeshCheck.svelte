<script lang="ts">
  import type { SpatialData } from '../interfaces';
  import { measurementState } from '../state/measurement.svelte';
  import { filesState } from '../state/files.svelte';
  import { fileLengthUnit } from '../utils/lengthUnit';
  import { canCheckMesh, checkMesh, describeMeshCheck, type MeshCheck } from '../utils/meshCheck';

  let { host }: { host: any } = $props();

  // Keyed by the file's own data, so a result goes when its file does.
  const results = new WeakMap<SpatialData, MeshCheck>();
  let version = $state(0);
  let running = $state(false);

  const meshes = $derived.by(() => {
    filesState.entries;
    filesState.statsTick;
    version;
    return (host.spatialFiles as SpatialData[])
      .filter(canCheckMesh)
      .map(data => ({ data, check: results.get(data) }));
  });

  async function run() {
    running = true;
    // Two frames, so the button shows its state before the check blocks the page.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    try {
      for (const { data, check } of meshes) {
        const geometry = host.meshes[host.spatialFiles.indexOf(data)]?.geometry;
        if (!check && geometry) results.set(data, await checkMesh(geometry));
      }
    } catch (error) {
      host.showError(`Mesh check failed: ${error instanceof Error ? error.message : error}`);
    } finally {
      running = false;
      version++;
    }
  }
</script>

{#if meshes.length}
  <div id="mesh-check">
    {#each meshes as { data, check } (data)}
      {#if check}
        {#if meshes.length > 1}
          <div style="margin-top: 6px; overflow-wrap: anywhere;">{data.fileName}</div>
        {/if}
        {#each describeMeshCheck(check, fileLengthUnit(data, measurementState.unitChoice)) as row (row.label)}
          <div><strong>{row.label}:</strong> {row.value}</div>
        {/each}
      {/if}
    {/each}
    {#if meshes.some(mesh => !mesh.check)}
      <button
        id="check-mesh"
        class="control-button"
        style="width: auto; margin: 6px 0 0; padding: 2px 8px;"
        title="Is the surface closed, and what volume does it enclose?"
        disabled={running}
        onclick={run}>{running ? 'Checking...' : meshes.length > 1 ? 'Check meshes' : 'Check mesh'}</button
      >
    {/if}
  </div>
{/if}
