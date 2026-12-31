/** Each viewer owns its comparison. Only IDs and labels survive a scene change. */
export function createComparisonState() {
  const state = $state(
    /** @type {import('../comparison/comparison').ComparisonState} */ ({
      open: false,
      solo: null,
      pinned: [],
      selected: [],
      selecting: false,
      compact: false,
      paths: false,
      editingNames: false,
      recent: [],
      groups: [],
      group: 0,
      grouping: 'none',
      pattern: '',
      warning: '',
      busy: false,
    })
  );
  return state;
}
