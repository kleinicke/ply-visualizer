<script lang="ts">
  import type { FileListHost, FileRow } from './fileListTypes';
  import { filesState, samplePicker } from '../state/files.svelte';
  import { uiState } from '../state/ui.svelte';
  import { sourceFile } from '../comparison/files';
  import type { Grouping } from '../comparison/groups';
  import { batchModes, setMode } from '../comparison/batch';

  let {host, rows, labels}: {host: FileListHost; rows: FileRow[]; labels: Map<number,string>} = $props();
  const comparison = $derived(host.comparison);
  const ui = $derived(comparison.state);
  const current = $derived(rows.findIndex(row => row.entry.id === ui.solo));
  const title = $derived(current < 0 ? '' : labels.get(rows[current].entry.id) ?? sourceFile(rows[current].entry).name);
  const collapsed = $derived(rows.every(row => row.entry.state.collapsed));
  const modes = $derived(ui.selecting ? batchModes(host, filesState.entries) : []);
  const selected = $derived(ui.selected.length);
  const selectedIds = $derived(new Set(ui.selected));
  const samples = $derived(rows.filter(row => row.data?.plySampleSource && selectedIds.has(row.entry.id)));
  const shown = $derived(rows.filter(row => selectedIds.has(row.entry.id) && row.entry.state.visible).length);
  let names = $state(false);
  let custom = $state(false);
  let pattern = $state('');

  $effect(() => {
    if (!ui.open) custom = false;
  });

  function chooseGrouping(event: Event) {
    const select = event.currentTarget as HTMLSelectElement;
    const value = select.value as Grouping;
    custom = value === 'pattern';
    select.value = custom ? value : ui.grouping;
    if (custom) {
      pattern = ui.pattern || pattern;
    } else {
      void comparison.regroup(value);
    }
    select.blur();
  }

  function applyPattern(event: Event) {
    event.preventDefault();
    void comparison.regroup('pattern', pattern).then(() => {
      if (ui.grouping === 'pattern' && !ui.warning && ui.pattern === pattern) {
        const input = document.activeElement;
        if (input instanceof HTMLInputElement && input.list?.id === 'scene-patterns') input.blur();
      }
    });
  }

  function toggleCollapsed() {
    const next = !collapsed;
    for (const row of rows) row.entry.state.collapsed = next;
  }

  function toggleNames() {
    names = !names;
    if (!names) ui.editingNames = false;
  }
</script>

<div class="file-tools">
  <div class="tool-row">
    <button
      id="compare-files"
      aria-pressed={ui.open}
      title={ui.open ? 'Restore file visibility (Escape)' : 'Step through files in the same view'}
      onclick={() => {
        custom = false;
        if (ui.open) comparison.exit();
        else comparison.start();
      }}
    >{ui.open ? 'Exit compare' : 'Compare'}</button>
    <button
      id="select-files"
      aria-pressed={ui.selecting}
      title={ui.selecting ? 'Finish editing and clear the selection' : 'Edit several files together. Ctrl or Cmd-click a name to start. Shift-click for a range.'}
      onclick={() => { if (ui.selecting) comparison.clearSelection(); else ui.selecting = true; }}
    >{ui.selecting ? 'Done' : 'Batch edit'}</button>
    <button id="file-names" aria-expanded={names} onclick={toggleNames}>Names</button>
    <button id="collapse-files" class="end" title={collapsed ? 'Expand all files' : 'Collapse all files'} onclick={toggleCollapsed}>
      {collapsed ? 'Expand' : 'Collapse'}
    </button>
  </div>

  {#if names}
    <div class="tool-row names">
      <button aria-pressed={ui.compact} onclick={() => ui.compact = !ui.compact}>Shorten</button>
      <button aria-pressed={ui.paths} onclick={() => ui.paths = !ui.paths}>Paths</button>
      <button aria-pressed={ui.editingNames} onclick={() => ui.editingNames = !ui.editingNames}>Edit labels</button>
    </div>
    {#if ui.editingNames}
      <p>Labels only affect this view. Clear a label to restore its filename.</p>
    {/if}
  {/if}

  {#if ui.open}
    <div class="stepper">
      <button id="previous-file" aria-label="Previous file" title="Previous file ( [ )" onclick={() => comparison.step(-1)}>‹</button>
      <span class="current-name" role="status" title={title}>
        {#if current >= 0}
          <span class="counter">{current + 1} / {rows.length}</span> {title}
        {:else}
          {ui.pinned.length ? 'References only' : 'No matching file'}
        {/if}
      </span>
      <button id="next-file" aria-label="Next file" title="Next file ( ] )" onclick={() => comparison.step(1)}>›</button>
    </div>
    <div class="tool-row">
      <select id="group-files" aria-label="Group files by" value={custom ? 'pattern' : ui.grouping} onchange={chooseGrouping}>
        <option value="none">All files</option>
        <option value="folder">Folder</option>
        <option value="prefix">Name prefix</option>
        <option value="suffix">Name suffix</option>
        <option value="pattern">Pattern…</option>
      </select>
      {#if ui.groups.length}
        <select
          id="comparison-scene"
          aria-label="Scene"
          disabled={ui.busy}
          value={ui.group}
          onchange={(event) => {
            comparison.changeGroup(Number(event.currentTarget.value));
            event.currentTarget.blur();
          }}
        >
          {#each ui.groups as group, i}
            <option value={i}>{group.title} ({group.members.length})</option>
          {/each}
        </select>
      {:else}
        <span class="hint">{ui.pinned.length ? ui.pinned.length + ' pinned' : 'Pin a reference below'}</span>
      {/if}
    </div>
    {#if custom}
      <form class="tool-row" onsubmit={applyPattern}>
        <input aria-label="Scene pattern" placeholder="Regex, e.g. ^([^_]+)" list="scene-patterns" maxlength="256" bind:value={pattern} />
        <datalist id="scene-patterns">
          {#each ui.recent as item}
            <option value={item}></option>
          {/each}
        </datalist>
        <button type="submit" disabled={!pattern || ui.busy}>{ui.busy ? 'Matching…' : 'Apply'}</button>
      </form>
      <p>The first capture names the scene. The remaining text matches files across scenes.</p>
    {/if}
    {#if ui.warning}
      <p role="status" class="warning">{ui.warning}</p>
    {/if}
  {/if}

  {#if ui.selecting}
    <p>Click names to edit together. {ui.open ? 'Checkboxes pin references.' : 'Checkboxes control visibility.'}</p>
    <div class="tool-row">
      <span role="status" class="counter">{selected} selected</span>
      <button onclick={() => comparison.selectAll()}>Select all</button>
      {#if selected}
        <span class="hint">{shown}/{selected} visible</span>
      {/if}
    </div>
    {#if selected}
      <div class="tool-row">
        <button title="Show selected files and leave other files unchanged" onclick={() => comparison.showSelection(true)}>Show</button>
        <button title="Compare just these files. Press Escape to restore the previous view." onclick={() => comparison.isolateSelection()}>Show only</button>
        <button title="Hide selected files" onclick={() => comparison.showSelection(false)}>Hide</button>
        <button class="end" title="Remove selected files from this scene" onclick={() => comparison.removeSelection()}>Remove</button>
      </div>
      <div class="tool-row">
        {#if samples.length}
          <button class="change-ply-samples" disabled={uiState.fileLoading}
            onclick={() => samplePicker.current?.change(samples.map(row => row.entry.id))}
          >Change {samples.length === 1 ? 'sample' : samples.length + ' samples'}…</button>
        {/if}
        {#each modes as choice (choice.mode)}
          <button
            data-batch-mode={choice.mode}
            aria-pressed={choice.active === 0 ? 'false' : choice.active === choice.indices.length ? 'true' : 'mixed'}
            title={choice.active + ' of ' + choice.indices.length + ' compatible files enabled'}
            onclick={() => setMode(host, choice.indices, choice.mode, choice.active !== choice.indices.length)}
          >{choice.label} {choice.active}/{choice.indices.length}</button>
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  .file-tools {
    margin-bottom: 8px;
    color: var(--vscode-foreground);
    font-size: 11px;
  }
  .tool-row, .stepper {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 5px;
  }
  .tool-row { flex-wrap: wrap; }
  .file-tools button, .file-tools select, .file-tools input {
    font: inherit;
    min-height: 23px;
    min-width: 0;
    border-radius: 3px;
    padding: 2px 6px;
    color: inherit;
    border: 1px solid var(--vscode-sideBar-border);
    background-color: var(--vscode-button-secondaryBackground);
    cursor: pointer;
  }
  .file-tools button:hover { background-color: var(--vscode-button-secondaryHoverBackground); }
  .file-tools button[aria-pressed='true'], .file-tools button[aria-expanded='true'] {
    background-color: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
  }
  .file-tools button[aria-pressed='mixed'] { border-style: dashed; border-color: var(--vscode-focusBorder); }
  .file-tools button:focus-visible { outline: 1px solid var(--vscode-focusBorder); }
  .file-tools button:disabled { opacity: .6; cursor: default; }
  .file-tools input, .file-tools select {
    flex: 1 1 84px;
    color: var(--vscode-input-foreground);
    background-color: var(--vscode-input-background);
  }
  .file-tools input { cursor: text; }
  .end { margin-left: auto; }
  .file-tools .stepper button { font-size: 18px; line-height: 16px; width: 25px; padding: 0; }
  .current-name { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .counter { font-variant-numeric: tabular-nums; font-weight: 600; }
  .current-name .counter { padding-right: 4px; }
  .hint, p { color: var(--vscode-descriptionForeground); }
  p { margin: 4px 0; line-height: 1.4; overflow-wrap: anywhere; }
  .warning { color: var(--vscode-editorWarning-foreground, var(--vscode-foreground)); }
</style>
