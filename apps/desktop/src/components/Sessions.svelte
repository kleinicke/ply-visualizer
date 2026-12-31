<script lang="ts">
  import { readSessions, writeSessions, type Session } from '../sessions';
  let {
    folderKey,
    name,
    capture,
    restore,
  }: {
    folderKey: string;
    name: string;
    capture: () => Session;
    restore: (item: Session) => Promise<void>;
  } = $props();

  let dialog: HTMLDialogElement;
  let items = $state<Session[]>([]);
  let message = $state('');
  let busy = $state(false);
  let readable = $state(true);

  function open() {
    items = [];
    message = '';
    readable = true;
    try {
      items = readSessions(folderKey);
    } catch (e) {
      readable = false;
      message = String(e);
    }
    dialog.showModal();
  }
  function change(next: () => Session[], feedback: string) {
    try {
      const updated = next().slice(0, 5);
      writeSessions(folderKey, updated);
      items = updated;
      readable = true;
      message = feedback;
    } catch (e) {
      message = String(e);
    }
  }
  async function load(session: Session) {
    busy = true;
    message = '';
    try {
      await restore(session);
      dialog.close();
    } catch (e) {
      message = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<button onclick={open}>Sessions…</button>
<dialog
  bind:this={dialog}
  aria-labelledby="session-title"
  oncancel={e => {
    if (busy) e.preventDefault();
  }}
>
  <header>
    <h2 id="session-title">Sessions in {name}</h2>
    <button aria-label="Close sessions" disabled={busy} onclick={() => dialog.close()}>×</button>
  </header>
  <p>
    Save tabs from this folder on this device. The last five sessions keep relative file names and
    view settings. Reopening adds tabs alongside your current ones.
  </p>
  {#if readable}
    <button disabled={busy} onclick={() => change(() => [capture(), ...items], 'Session saved.')}
      >Save current session</button
    >
  {:else}
    <button onclick={() => change(() => [], 'Saved sessions cleared.')}
      >Clear unreadable sessions</button
    >
  {/if}
  {#if message || busy}<p role="status">{busy ? 'Checking files…' : message}</p>{/if}
  {#each items as item, i}
    <div class="session">
      <div>
        <strong>{item.tabs[item.active]?.name || item.tabs[0].name}</strong>
        <small
          >{new Date(item.date).toLocaleString()} · {item.tabs.length}
          {item.tabs.length === 1 ? 'tab' : 'tabs'}</small
        >
      </div>
      <button disabled={busy} onclick={() => void load(item)}>Reopen</button>
      <button
        disabled={busy}
        title="Forget this session. Files are kept."
        onclick={() => change(() => items.filter((_, n) => i !== n), 'Session forgotten.')}
        >Forget</button
      >
    </div>
  {/each}
</dialog>

<style>
  dialog {
    padding: 18px;
    background: #23272c;
    color: #e7eaed;
    border: 1px solid #49515b;
    border-radius: 8px;
    width: min(440px, 85vw);
    max-height: 85vh;
  }
  dialog::backdrop {
    background: #0008;
  }
  header,
  .session {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  h2,
  .session div {
    flex: 1;
    min-width: 0;
  }
  h2 {
    font-size: 15px;
    margin: 0;
  }
  p,
  small {
    color: #bbc4ce;
    line-height: 1.5;
  }
  .session {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #414852;
  }
  h2,
  strong {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
