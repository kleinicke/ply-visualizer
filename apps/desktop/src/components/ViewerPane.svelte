<script lang="ts">
  import { onMount, untrack, tick } from 'svelte';
  import type { SourceDocument, FileRef, ViewKind } from '../documents';
  import { resolveFile, readText, saveExport, companionReader, sampleSource } from '../host';
  import type { SceneAdapter } from '../adapters/scene-entry';
  let {
    document: doc,
    onstate,
    onerror,
    onready = () => {},
    oncancel = () => {},
    onretry = () => {},
  }: {
    document: SourceDocument;
    onstate: (state: any) => void;
    onerror: (message: string) => void;
    onready?: () => void;
    oncancel?: () => void;
    onretry?: () => void;
  } = $props();
  let imageMounted = $state(false),
    sceneMounted = $state(false);
  let imageFrame = $state<HTMLIFrameElement>();
  let sceneFrame = $state<HTMLIFrameElement>();
  let text = $state('');
  let busy = $state(false);
  let mediaUrl = $state('');
  let request = 0;
  let sampling: AbortController | undefined;
  let plan = $state.raw<Awaited<ReturnType<SceneAdapter['samplePlan']>>>();
  let sampleSize = $state('1000000');
  let progress = $state('');
  const estimate = $derived(plan?.estimate(sampleSize));
  const resident: Partial<Record<ViewKind, string>> = {};
  let retain: (() => void) | undefined;
  export function remember() {
    if (busy || plan) throw new Error('Wait for the current file to finish opening.');
    retain?.();
  }
  let disposed = false;
  let localError = $state('');
  const sourceKey = (document: SourceDocument) =>
    document.sources.map(s => [s.id, s.size, s.revision].join('/')).join(',');
  let loadKey = $derived(
    `${doc.id}:${doc.index}:${doc.kind}:${doc.mode}:${doc.sample ?? '-'}:${sourceKey(doc)}`
  );
  const animated = $derived(
    doc.kind === 'image' && /\.gif$/i.test(doc.sources[doc.index]?.name || '')
  );
  async function api(kind: ViewKind = doc.kind) {
    const start = performance.now();
    while (!disposed) {
      const win = (kind === 'scene' ? sceneFrame : imageFrame)?.contentWindow as any;
      const result = kind === 'scene' ? win?.desktopScene : win?.desktopImage;
      if (result) return result;
      if (performance.now() - start > 60000) throw new Error('Viewer initialization timed out');
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    throw new Error('Viewer closed');
  }
  async function load() {
    if (!busy) retain?.();
    retain = undefined;
    const mine = ++request;
    sampling?.abort();
    const limit = doc.sample;
    const operation = limit === undefined ? undefined : new AbortController();
    sampling = operation;
    plan = undefined;
    progress = '';
    busy = true;
    if (localError && operation) onretry();
    localError = '';
    text = '';
    const source = doc.sources[doc.index] || doc.sources[0];
    if (!source) {
      busy = false;
      return;
    }
    const kind = doc.kind,
      key = loadKey;
    try {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
      mediaUrl = '';
      if (kind === 'text') {
        const content = await readText(source);
        if (mine === request) text = content;
      } else if (kind === 'video' || animated) {
        const file = await resolveFile(source);
        if (mine === request) mediaUrl = URL.createObjectURL(file);
      } else {
        if (kind === 'image') imageMounted = true;
        else sceneMounted = true;
        // The image adapter restores layers by name. Give a same-named stack
        // stable labels in document order without changing its sources.
        const labelLayers =
          kind === 'image' &&
          doc.mode === 'composition' &&
          new Set(doc.sources.map(s => s.name)).size !== doc.sources.length;
        async function fileFor(ref: FileRef, index: number) {
          const file = await resolveFile(ref);
          if (!labelLayers) return file;
          return new File([file], `${index + 1} · ${file.name}`, {
            type: file.type,
            lastModified: file.lastModified,
          });
        }
        // Read the source while the viewer frame starts, not after it.
        const reading = resident[kind] !== key && !operation ? fileFor(source, 0) : undefined;
        reading?.catch(() => undefined);
        await tick();
        const adapter = await api(kind);
        if (mine !== request) return;
        if (operation && limit === '') {
          const result = await adapter.samplePlan(doc.sources.map(sampleSource), operation.signal);
          operation.signal.throwIfAborted();
          if (mine === request) plan = result;
          return;
        }
        function input(ref: FileRef, index: number) {
          if (!operation) return fileFor(ref, index);
          operation.signal.throwIfAborted();
          return {
            name: ref.name,
            source: sampleSource(ref),
            limit,
            signal: operation.signal,
            progress(fraction: number) {
              if (mine === request) progress = `${ref.name} · ${Math.round(fraction * 100)}%`;
            },
          };
        }
        if (resident[kind] !== key) {
          const continuing = doc.mode === 'sequence' && resident[kind]?.startsWith(doc.id + ':');
          resident[kind] = undefined;
          const file = await (reading ?? input(source, 0));
          if (mine !== request) return;
          if (kind === 'scene') {
            adapter.configureExport(saveExport);
            if (!(await adapter.open(file, 0, false, continuing, companionReader(source))))
              throw new Error('Opening cancelled or no renderable geometry found.');
          } else await adapter.open(file);
          if (mine !== request) return;
          if (doc.mode === 'composition') {
            for (const [i, extra] of doc.sources.entries()) {
              if (!i) continue;
              const file = await input(extra, i);
              if (mine !== request) return;
              if (kind === 'scene') {
                if (!(await adapter.open(file, i, true, false, companionReader(extra))))
                  throw new Error(`Could not open ${extra.path || extra.name} in this scene.`);
              } else await adapter.addLayer(file);
              if (mine !== request) return;
            }
          }
          operation?.signal.throwIfAborted();
          if (kind === 'scene' && doc.mode === 'composition') adapter.fit();
          if (doc.settings && kind === 'image') await adapter.settings(doc.settings);
          if (mine !== request) return;
          if (kind === 'image') adapter.fit();
          if (
            doc.presentation &&
            (['single', 'composition'].includes(doc.mode) ||
              (kind === 'scene' && doc.mode === 'sequence' && !continuing))
          )
            await adapter.restore(doc.presentation);
          if (mine !== request) return;
          resident[kind] = key;
        }
        const loadedDoc = doc,
          sources = sourceKey(doc);
        retain = () => {
          if (sourceKey(loadedDoc) !== sources) return;
          if (kind === 'scene' && loadedDoc.mode === 'sequence')
            loadedDoc.presentation = { camera: adapter.capture().camera };
          else if (['single', 'composition'].includes(loadedDoc.mode))
            loadedDoc.presentation = adapter.capture();
          if (kind === 'image') loadedDoc.settings = adapter.snapshot().settings;
        };
        if (mine === request) onstate(adapter.snapshot());
      }
      if (mine === request) onready();
    } catch (error) {
      if (mine === request) {
        localError = operation?.signal.aborted ? 'Sampling stopped.' : String(error);
        onerror(localError);
      }
    } finally {
      if (mine === request) busy = false;
    }
  }
  $effect(() => {
    loadKey;
    untrack(() => void load());
  });
  onMount(() => {
    const timer = setInterval(() => {
      if (
        busy ||
        disposed ||
        localError ||
        plan ||
        !['image', 'scene'].includes(doc.kind) ||
        animated
      )
        return;
      const win = (doc.kind === 'scene' ? sceneFrame : imageFrame)?.contentWindow as any;
      const adapter = doc.kind === 'scene' ? win?.desktopScene : win?.desktopImage;
      if (adapter) onstate(adapter.snapshot());
    }, 300);
    return () => {
      if (!busy) retain?.();
      disposed = true;
      sampling?.abort();
      request++;
      clearInterval(timer);
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
  });
  export async function action(name: string, ...args: any[]) {
    if (busy || plan || localError || disposed) return;
    try {
      const current = request;
      const adapter = await api();
      if (current !== request) return;
      if (name === 'export') {
        const blob = await adapter.exportPng();
        // Composed documents are named like "Layers · 2"; Chromium refuses a
        // download name with "·" and saves the file as "download".
        const base = doc.name
          .replace(/\.[^.]+$/, '')
          .replace(/\s*·\s*/g, '-')
          .replace(/[^\p{L}\p{N}._ -]+/gu, '_');
        return saveExport(`${base}-view.png`, blob);
      }
      if (name === 'fit') return adapter.fit();
      if (name === 'settings') return adapter.settings(args[0]);
      if (name === 'command') return adapter.command(args[0], args[1]);
      if (typeof adapter[name] === 'function') {
        const result = await adapter[name](...args);
        if (current === request) onstate(adapter.snapshot());
        return result;
      }
    } catch (error) {
      onerror(String(error));
    }
  }
</script>

<div class="pane" aria-label="Document viewer">
  {#if imageMounted}<iframe
      bind:this={imageFrame}
      src="viewers/image/index.html"
      title="Image engine"
      class:inactive={doc.kind !== 'image' || animated || !!localError}
    ></iframe>{/if}
  {#if sceneMounted}<iframe
      bind:this={sceneFrame}
      src="viewers/3d/index.html?host=desktop"
      title="3D engine"
      class:inactive={doc.kind !== 'scene' ||
        !!localError ||
        !!plan ||
        (doc.sample !== undefined && busy)}
    ></iframe>{/if}
  {#if doc.kind === 'text'}<pre aria-label="Text preview">{text}</pre>{/if}
  {#if doc.kind === 'video' && mediaUrl}<video
      src={mediaUrl}
      controls
      onerror={() => onerror('This video codec is not supported by the system webview.')}
      ><track kind="captions" /></video
    >{/if}
  {#if animated && mediaUrl}<div class="animation"><img src={mediaUrl} alt={doc.name} /></div>{/if}
  {#if plan}
    <form
      class="sample"
      onsubmit={event => {
        event.preventDefault();
        if (estimate) doc.sample = sampleSize.trim();
      }}
    >
      <h3>Open a PLY sample</h3>
      <p>{plan.full}</p>
      <label
        >{plan.instructions}
        <input
          aria-label="Points per file"
          aria-invalid={!estimate}
          aria-describedby="estimate"
          bind:value={sampleSize}
        />
      </label>
      <p id="estimate">{estimate || 'Enter a positive count or a percentage up to 100%.'}</p>
      <button type="submit" disabled={!estimate}>Open sample</button>
      <button type="button" onclick={oncancel}>Cancel</button>
    </form>
  {/if}
  {#if busy}<div class="loading" role="status">
      <span class="spinner"></span>
      {progress || 'Opening ' + doc.sources[doc.index]?.name + '…'}
      {#if doc.sample !== undefined}<button onclick={() => sampling?.abort()}>Stop</button>{/if}
    </div>{/if}
  {#if localError}<div class="local-error">
      {localError}
      {#if doc.sample !== undefined}
        <button onclick={() => void load()}>Retry</button>
        {#if doc.sample}<button onclick={() => (doc.sample = '')}>Change sample…</button>{/if}
      {/if}
    </div>{/if}
</div>

<style>
  .sample {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(390px, 85%);
    max-height: 92%;
    overflow: auto;
    background: #23272c;
    border: 1px solid #49515b;
    border-radius: 8px;
    padding: 18px;
    line-height: 1.5;
  }
  .sample h3 {
    margin-top: 0;
  }
  .sample input {
    width: 100%;
    margin-top: 8px;
  }
  .pane {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 0;
    background: #202020;
    overflow: hidden;
  }
  iframe {
    border: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  iframe.inactive {
    visibility: hidden;
    position: absolute;
    pointer-events: none;
    top: 0;
    left: 0;
  }
  pre {
    position: absolute;
    inset: 0;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    text-align: left;
    margin: 0;
    padding: 24px;
    color: #d2d5da;
    font:
      12px/1.7 ui-monospace,
      SFMono-Regular,
      monospace;
    user-select: text;
  }
  video,
  .animation {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .animation {
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .animation img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .loading {
    position: absolute;
    bottom: 18px;
    left: 18px;
    border: 1px solid #414852;
    background: #25292eed;
    color: #c7ced6;
    border-radius: 5px;
    padding: 10px 14px;
    font-size: 12px;
    display: flex;
    gap: 9px;
    align-items: center;
  }
  .spinner {
    width: 12px;
    height: 12px;
    border: 2px solid #46505c;
    border-top-color: #5baff0;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .local-error {
    position: absolute;
    top: 25px;
    left: 25px;
    right: 25px;
    color: #ffbdbd;
    background: #432828;
    padding: 16px;
    border-radius: 4px;
  }
</style>
