import { BUILT_IN_DEFAULTS } from '../hosts/viewerDefaults';

/**
 * The defaults for newly opened files, as the Info tab shows them.
 * Written only by viewerDefaultsFeature.ts.
 * @type {import('../hosts/viewerDefaults').ViewerDefaults}
 */
export const viewerDefaultsState = $state({ ...BUILT_IN_DEFAULTS });
