// Reactive mirror of the design-experiment switches (../experiments.ts) for
// Svelte components. The switches themselves live in experiments.ts.
import { currentExperiments, EXPERIMENTS_CHANGED } from '../experiments';

export const experimentState = $state({ on: currentExperiments() });

if (typeof document !== 'undefined') {
  document.addEventListener(EXPERIMENTS_CHANGED, event => {
    experimentState.on = { .../** @type {CustomEvent} */ (event).detail };
  });
}
