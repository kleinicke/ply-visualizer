<script lang="ts">
  import { viewerState } from '../state/viewer.svelte';

  let { host }: { host: any } = $props();

  // Intentional: seed local UI state from the host once at mount; the toggle
  // handlers below keep it in sync afterwards
  // svelte-ignore state_referenced_locally
  let screenSpaceScaling = $state(host.screenSpaceScaling);
  // svelte-ignore state_referenced_locally
  let allowTransparency = $state(host.allowTransparency);

  // svelte-ignore state_referenced_locally
  let pointRenderingImplementation = $state(host.pointRenderingImplementation);

  function setPointPickingImplementation(implementation: 'cpu' | 'webgpu') {
    void host.setPointPickingImplementation(implementation);
  }
  async function setPointRenderingImplementation(implementation: 'current' | 'webgpu-visibility') {
    // The first use of WebGPU creates its device before it takes effect.
    await host.setPointRenderingImplementation(implementation);
    pointRenderingImplementation = host.pointRenderingImplementation;
  }

  function onToggleScreenSpaceScaling() {
    host.toggleScreenSpaceScaling();
    screenSpaceScaling = host.screenSpaceScaling;
  }
  function onToggleTransparency() {
    host.toggleTransparency();
    allowTransparency = host.allowTransparency;
  }
</script>

<details id="advanced-controls" class="panel-section">
  <summary>Advanced</summary>
  <section>
    <h4>Point Picking</h4>
    <div class="control-buttons">
      <button
        id="point-picking-cpu"
        class="control-button"
        class:active={viewerState.pointPickingImplementation === 'cpu'}
        onclick={() => setPointPickingImplementation('cpu')}
      >
        CPU
      </button>
      <button
        id="point-picking-webgpu"
        class="control-button"
        class:active={viewerState.pointPickingImplementation === 'webgpu'}
        disabled={!viewerState.webgpuPickingAvailable}
        title={viewerState.webgpuPickingAvailable
          ? 'Use the GPU compute picker'
          : `WebGPU unavailable: ${viewerState.webgpuPickingUnavailableReason}`}
        onclick={() => setPointPickingImplementation('webgpu')}
      >
        WebGPU
      </button>
    </div>
    <p class="setting-description">
      CPU needs no extra memory. WebGPU scans the points on the graphics card, which can pick faster
      in very large clouds, but keeps a second copy of their positions there.
    </p>
  </section>
  <section>
    <h4>Point Rendering</h4>
    <div class="control-buttons">
      <button
        id="point-rendering-current"
        class="control-button"
        class:active={pointRenderingImplementation === 'current'}
        onclick={() => setPointRenderingImplementation('current')}
      >
        Current
      </button>
      <button
        id="point-rendering-webgpu"
        class="control-button"
        class:active={pointRenderingImplementation === 'webgpu-visibility'}
        disabled={!viewerState.webgpuPointRenderingAvailable}
        title={viewerState.webgpuPointRenderingAvailable
          ? 'Resolve opaque one-pixel point visibility with WebGPU compute'
          : `WebGPU unavailable: ${viewerState.webgpuPointRenderingUnavailableReason}`}
        onclick={() => setPointRenderingImplementation('webgpu-visibility')}
      >
        WebGPU Visibility
      </button>
    </div>
    <p class="setting-description">
      Keeps every point and resolves the front-most opaque one-pixel point per screen pixel. Enlarged
      points, transparency, EDL and incompatible scenes automatically use Current.
    </p>
  </section>
  <section>
    <h4>Performance</h4>
    <div class="control-buttons">
      <button
        id="toggle-screenspace-scaling"
        aria-keyshortcuts="P"
        class="control-button"
        class:active={screenSpaceScaling}
        onclick={onToggleScreenSpaceScaling}
      >
        Screen-Space Scaling <span class="button-shortcut">P</span>
      </button>
      <button
        id="toggle-transparency"
        class="control-button"
        class:active={allowTransparency}
        onclick={onToggleTransparency}
      >
        Allow Transparency <span class="button-shortcut">U</span>
      </button>
    </div>
    <p class="setting-description">
      Screen-Space Scaling: Distance-based point sizes for better visuals. Allow Transparency:
      Re-enables alpha blending (impacts performance).
    </p>
  </section>
</details>

<style>
  summary {
    color: var(--vscode-foreground);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  section {
    margin-top: 14px;
  }
</style>
