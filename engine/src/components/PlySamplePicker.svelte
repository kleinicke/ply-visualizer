<script lang="ts">
  import { tick } from 'svelte';
  import { sampleBrowserFile } from '../parsers/browserSample';
  import { loadsSettled, loadSignal, trackLoad } from '../utils/loadStop';
  import { errorText } from '../utils/errorText';
  import { fileSource, showPlySamples, type SampleTarget, type SampleHost } from '../plySampleChange';
  import {
    parsePointLimit,
    inspectPlySample,
    sampleInstructions,
    sampleSummary,
    sampleSize,
    sampleExtensions,
  } from '../parsers/plySample';

  let { host }: { host: SampleHost } = $props();
  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let field: HTMLInputElement;
  let files = $state.raw<SampleTarget[]>([]);
  let value = $state('');
  const limit = $derived(parsePointLimit(value));
  const changing = $derived(files[0]?.entryId !== undefined);
  const unchanged = $derived(changing && files.every(file =>
    limit && sampleSize(file.count, limit) === host.fileEntries.get(file.entryId!)?.spatial?.data.sampledPointCount
  ));
  let busy = $state(false);

  export function choose() {
    if (busy || dialog.open || host.lifetime.disposed) return;
    if (host.runningInVSCode) {
      host.vscode.postMessage({ type: 'addPlySample' });
    } else {
      input.click();
    }
  }

  async function prompt(targets: SampleTarget[], initial: string) {
    files = targets;
    value = initial;
    await tick();
    if (host.lifetime.disposed) return;
    dialog.showModal();
    field.select();
  }

  export function change(ids: readonly number[]) {
    if (busy || dialog.open || host.lifetime.disposed) return;
    const targets: SampleTarget[] = [];
    const choices = new Set<string>();
    for (const entryId of ids) {
      const data = host.fileEntries.get(entryId)?.spatial?.data;
      if (!data?.plySampleSource || !data.sourcePointCount) continue;
      const { source, bytesPerPoint, value } = data.plySampleSource;
      targets.push({ name: data.fileName ?? 'Point cloud', source, entryId, count: data.sourcePointCount, bytesPerPoint });
      choices.add(value);
    }
    if (targets.length) void prompt(targets, choices.size === 1 ? [...choices][0] : '');
  }

  async function inspect() {
    const picked = Array.from(input.files ?? []);
    input.value = '';
    if (!picked.length || busy) return;
    busy = true;
    host.clearError();
    const targets: SampleTarget[] = [];
    const signal = AbortSignal.any([host.lifetime.signal, loadSignal()]);
    try {
      for (const file of picked) {
        const ply = /\.ply$/i.test(file.name);
        if (!ply) host.showImmediateLoading({ fileName: file.name });
        try {
          const info = ply
            ? await inspectPlySample(fileSource(file), signal)
            : await trackLoad(sampleBrowserFile(file, signal, fraction => {
                host.setLoadingDetail('Inspecting points… ' + Math.round(fraction * 100) + '%');
              }));
          signal.throwIfAborted();
          targets.push({ name: file.name, source: file, ...info });
        } finally {
          if (!ply && !host.lifetime.disposed) host.endImmediateLoading();
        }
      }
      await prompt(targets, targets.some(f => f.count > 1000000) ? '1000000' : '10%');
    } catch (error) {
      if (!signal.aborted) {
        const name = picked[targets.length]?.name;
        host.showError((name ? name + ' — ' : '') + errorText(error));
      }
    } finally {
      busy = false;
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!limit || unchanged || busy) return;
    const picked = files;
    const choice = value.trim();
    busy = true;
    dialog.close();
    try {
      await loadsSettled();
      if (host.lifetime.disposed) return;
      host.clearError();
      await trackLoad(showPlySamples(host, picked, choice));
    } catch (error) {
      if (!host.lifetime.disposed) host.showError(errorText(error));
    } finally {
      busy = false;
    }
  }
</script>

<input
  hidden type="file" aria-label="Select point clouds to sample" accept={sampleExtensions.map(ext => '.' + ext).join(',')} multiple
  bind:this={input} onchange={inspect}
/>
<dialog bind:this={dialog} aria-labelledby="sample-title" onclose={() => { files = []; }}>
  <form onsubmit={submit}>
    <h3 id="sample-title">{changing ? 'Change sample size' : 'Open a point cloud sample'}</h3>
    <p>{files.length === 1 ? files[0].name : files.length + ' point clouds'}</p>
    <p>{sampleSummary(files)}</p>
    <label for="sample-points">{sampleInstructions}</label>
    <input
      id="sample-points" type="text" bind:this={field} bind:value
      aria-invalid={!limit} aria-describedby="sample-estimate"
    />
    <p id="sample-estimate" aria-live="polite">
      {limit ? sampleSummary(files, limit) : 'Choose a positive count or a percentage up to 100%.'}
    </p>
    {#if changing}
      <p>{unchanged ? 'This is the current sample size.' : 'The viewer will reread each original file and keep your view and file settings.'}</p>
    {:else}
      <p>Files with the same point count use the same rows. Opening files normally still shows the full scan.</p>
    {/if}
    <div>
      <button type="button" class="secondary-button" onclick={() => dialog.close()}>Cancel</button>
      <button type="submit" class="primary-button" disabled={!limit || unchanged || busy}>{changing ? 'Apply' : 'Open sample'}</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    color: var(--vscode-editor-foreground);
    background: var(--vscode-editor-background);
    border: 1px solid var(--vscode-panel-border);
    border-radius: 6px;
    padding: 18px;
    width: min(390px, 85vw);
    box-sizing: border-box;
    overflow-wrap: anywhere;
    line-height: 1.5;
    font-size: 13px;
  }
  dialog::backdrop { background: rgb(0 0 0 / 55%); }
  h3 { margin-top: 0; }
  input[type=text] {
    box-sizing: border-box;
    width: 100%;
    padding: 6px 8px;
    margin-top: 6px;
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    border: 1px solid var(--vscode-panel-border);
  }
  input:focus-visible { outline: 1px solid var(--vscode-focusBorder); }
  div { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
  button { flex: 0 0 auto; }
</style>
