export const uiState = $state({
  // The most recent message, for callers that ask "did this step report
  // anything" (hosts/nativeAgent.ts). The overlay renders errorEntries.
  errorMessage: '',
  // Every message of the open overlay, oldest first. A later message joins
  // the list instead of replacing what the user has not read yet.
  errorEntries: /** @type {{ message: string, kind: 'error' | 'notice' }[]} */ ([]),
  isErrorVisible: false,
  statusMessage: '',
  // Matches the default-active tab in index.html's static markup
  // (#files-tab / [data-tab="files"] both start with class="... active").
  activeTab: /** @type {string | null} */ ('files'),
  showWelcomeMessage: false,
  perfStatsText: '',
  sequenceMode: false,
  sequenceIndex: 0,
  sequenceTotal: 0,
  isSequencePlaying: false,
  // Centered first-load spinner overlay. Matches index.html's static markup
  // default (hidden, "Loading PLY file..." title, no detail line) - see
  // showLoading()/showImmediateLoading()/setLoadingDetail() in main.ts.
  loadingVisible: false,
  // Non-blocking activity signal beside "File Management". Unlike
  // loadingVisible, this remains true when an additional file loads behind an
  // already interactive scene.
  fileLoading: false,
  // Messages already delivered by the extension can still be building GPU
  // geometry or applying colour in the webview after the host-side job ends.
  backgroundChanges: 0,
  loadingTitle: 'Loading PLY file...',
  loadingDetail: /** @type {string | null} */ (null),
  // What is being loaded, as shown to the user.
  loadingFileName: '',
  // For a very large file, how much memory it takes (utils/expectedMemory.ts).
  loadingMemory: /** @type {string | null} */ (null),
  // Set when the user stopped the file this tab was opened for.
  stoppedFileName: /** @type {string | null} */ (null),
});
