<script lang="ts">
  import { tick } from 'svelte';
  import type { BrowserFileDragDropHost } from '../browserFileDragDrop';
  import { loadSignal, loadsSettled, trackLoad } from '../utils/loadStop';
  import { errorText } from '../utils/errorText';
  import {
    parsePointLimit,
    inspectPlySample,
    readPlySample,
    sampleInstructions,
    sampleSummary,
    type SampleInfo,
    type PointLimit,
    type SampleSource,
  } from '../parsers/plySample';

  interface Host extends BrowserFileDragDropHost {
    runningInVSCode: boolean;
    setLoadingDetail(text: string): void;
  }

  let { host }: { host: Host } = $props();
  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let field: HTMLInputElement;
  let files = $state.raw<File[]>([]);
  let info = $state.raw<SampleInfo[]>([]);
  let value = $state('');
  const limit = $derived(parsePointLimit(value));
  let busy = $state(false);

  export function choose() {
    if (busy || dialog.open || host.lifetime.disposed) return;
    if (host.runningInVSCode) {
      host.vscode.postMessage({ type: 'addPlySample' });
    } else {
      input.click();
    }
  }

  function source(file: File): SampleSource {
    return {
      byteLength: file.size,
      slice: (start, end) => file.slice(start, end).arrayBuffer(),
    };
  }

  async function inspect() {
    const picked = Array.from(input.files ?? []);
    input.value = '';
    if (!picked.length || busy) return;
    busy = true;
    host.clearError();
    const data: SampleInfo[] = [];
    try {
      for (const file of picked) {
        data.push(await inspectPlySample(source(file), host.lifetime.signal));
      }
      files = picked;
      info = data;
      value = data.some(f => f.count > 1000000) ? '1000000' : '10%';
      await tick();
      if (host.lifetime.disposed) return;
      dialog.showModal();
      field.select();
    } catch (error) {
      if (!host.lifetime.disposed) {
        const name = picked[data.length]?.name;
        host.showError((name ? name + ' — ' : '') + errorText(error));
      }
    } finally {
      busy = false;
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!limit || busy) return;
    const picked = files;
    const choice = limit;
    busy = true;
    dialog.close();
    try {
      await loadsSettled();
      if (host.lifetime.disposed) return;
      host.clearError();
      await trackLoad(readFiles(picked, choice));
    } catch (error) {
      if (!host.lifetime.disposed) host.showError(errorText(error));
    } finally {
      busy = false;
    }
  }

  async function readFiles(picked: File[], choice: PointLimit) {
    const signal = AbortSignal.any([host.lifetime.signal, loadSignal()]);
    for (const file of picked) {
      if (signal.aborted) return;
      host.showImmediateLoading({ fileName: file.name });
      try {
        const data = await readPlySample(source(file), choice, signal, fraction => {
          host.setLoadingDetail('Sampling points… ' + Math.round(fraction * 100) + '%');
        });
        if (signal.aborted) return;
        data.fileName = file.name;
        data.shortPath = file.webkitRelativePath || file.name;
        data.fileSizeInBytes = file.size;
        await host.displayFiles([data]);
      } catch (error) {
        if (signal.aborted) return;
        host.showError(file.name + ' — ' + errorText(error));
      } finally {
        if (!host.lifetime.disposed) host.endImmediateLoading();
      }
    }
  }
</script>

<input
  hidden type="file" aria-label="Select PLY files to sample" accept=".ply" multiple
  bind:this={input} onchange={inspect}
/>
<dialog bind:this={dialog} aria-labelledby="sample-title" onclose={() => { files = []; info = []; }}>
  <form onsubmit={submit}>
    <h3 id="sample-title">Open a PLY sample</h3>
    <p>{files.length === 1 ? files[0].name : files.length + ' PLY files'}</p>
    <p>{sampleSummary(info)}</p>
    <label for="sample-points">{sampleInstructions}</label>
    <input
      id="sample-points" type="text" bind:this={field} bind:value
      aria-invalid={!limit} aria-describedby="sample-estimate"
    />
    <p id="sample-estimate" aria-live="polite">
      {limit ? sampleSummary(info, limit) : 'Choose a positive count or a percentage up to 100%.'}
    </p>
    <p>Files with the same point count use the same rows. Opening files normally still shows the full scan.</p>
    <div>
      <button type="button" class="secondary-button" onclick={() => dialog.close()}>Cancel</button>
      <button type="submit" class="primary-button" disabled={!limit || busy}>Open sample</button>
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
