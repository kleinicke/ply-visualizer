<script lang="ts">
  import { parseUserNumber } from '../utils/userNumber';

  let { id, label, value, width, placeholder, title, oncommit }: {
    id: string;
    label: string;
    value: string;
    width: number;
    placeholder?: string;
    title?: string;
    oncommit: (size: number) => void;
  } = $props();

  // A camera refit can change the displayed size while the user is typing.
  // Never write a rounded display value back to the scene on focus alone.
  let draft = $state<string | null>(null);

  function commit() {
    if (draft === null) return;
    const size = parseUserNumber(draft);
    draft = null;
    if (size > 0) oncommit(size);
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.isComposing) {
      commit();
      (event.currentTarget as HTMLInputElement).blur();
    }
  }
</script>

<input
  type="text"
  {id}
  class="size-input"
  aria-label={label}
  {placeholder}
  {title}
  style:width={width + 'px'}
  value={draft ?? value}
  oninput={(event) => { draft = event.currentTarget.value; }}
  onblur={commit}
  onkeydown={onKeydown}
  onfocus={(event) => event.currentTarget.select()}
/>

<style>
  input {
    font-size: 10px;
    border: none;
    background: transparent;
    color: var(--vscode-foreground);
    text-align: left;
    padding: 0;
    margin: 0;
    outline: none;
    cursor: text;
  }
</style>
