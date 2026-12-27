// The point last double-clicked, written by main.ts, read by PickedPoint.svelte.
//
// Plain JS on purpose - see files.svelte.js for why. Raw, because it refers to
// the file's own data: a deep proxy would no longer be that object.
/** @type {import('../utils/pickedPoint').PickedPoint | null} */
let current = $state.raw(null);

export const pickedPointState = {
  get current() {
    return current;
  },
  set current(value) {
    current = value;
  },
};
