<script lang="ts">
  import { uiState } from '../state/ui.svelte';

  let {
    onPlayPause,
    onPrev,
    onNext,
    onSeek,
  }: {
    onPlayPause: () => void;
    onPrev: () => void;
    onNext: () => void;
    onSeek: (index: number) => void;
  } = $props();

  // Skip-to-bar glyphs for stepping one frame, so Next is not the Play
  // triangle again. U+FE0E asks for the text form rather than an emoji.
  const STEP_BACK = '\u23EE\uFE0E';
  const STEP_FORWARD = '\u23ED\uFE0E';

  function handleSliderInput(e: Event) {
    const value = parseInt((e.target as HTMLInputElement).value, 10) || 0;
    onSeek(value);
  }

  function resetSlider(e: MouseEvent) {
    e.preventDefault();
    onSeek(0);
  }
</script>

<div id="sequence-controls" class="sequence-controls" class:hidden={!uiState.sequenceMode}>
  <button
    id="seq-play-pause"
    class="control-button"
    title={uiState.isSequencePlaying ? 'Pause' : 'Play'}
    aria-label={uiState.isSequencePlaying ? 'Pause sequence' : 'Play sequence'}
    onclick={onPlayPause}
  >
    {uiState.isSequencePlaying ? '⏸' : '▶'}
  </button>
  <button
    id="seq-prev"
    class="control-button"
    title="Previous frame"
    aria-label="Previous frame"
    onclick={onPrev}>{STEP_BACK}</button
  >
  <button
    id="seq-next"
    class="control-button"
    title="Next frame"
    aria-label="Next frame"
    onclick={onNext}>{STEP_FORWARD}</button
  >
  <input
    id="seq-slider"
    type="range"
    min="0"
    max={Math.max(0, uiState.sequenceTotal - 1)}
    value={uiState.sequenceIndex}
    class="seq-slider"
    aria-label="Sequence frame"
    oninput={handleSliderInput}
    ondblclick={resetSlider}
    title="Double-click to reset to the first frame"
  />
  <span id="seq-label" class="seq-label"
    >{uiState.sequenceTotal ? uiState.sequenceIndex + 1 : 0} / {uiState.sequenceTotal}</span
  >
</div>
