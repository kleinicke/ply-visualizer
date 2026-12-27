import { uiState } from '../state/ui.svelte';

import { isIdeHost } from '../hosts/ideEnvironment';

/** Scroll offset remembered independently for each main-panel tab. */
const tabScrollPositions = new Map<string, number>();

/** Most messages one overlay keeps; a failing sequence would otherwise grow it without end. */
const MAX_ERROR_ENTRIES = 8;

/**
 * Report a problem in the overlay. Messages collect: a batch of files can
 * fail one after another, and each failure has to stay readable until the
 * user closes the overlay or starts another load (`clearError`). A `notice`
 * is something worth saying that did not stop anything, such as a file with
 * no geometry; an overlay holding only notices is titled "Notice".
 */
export function showError(message: string, kind: 'error' | 'notice' = 'error'): void {
  // Log to console for developer tools visibility
  try {
    console.error(message);
  } catch (_) {}
  const entries = uiState.isErrorVisible ? uiState.errorEntries : [];
  const kept = entries.filter(entry => entry.message !== message);
  uiState.errorEntries = [...kept, { message, kind }].slice(-MAX_ERROR_ENTRIES);
  uiState.errorMessage = message;
  uiState.isErrorVisible = true;
  uiState.loadingVisible = false;
  uiState.fileLoading = false;
  // ErrorOverlay.svelte (components/ErrorOverlay.svelte) renders uiState
  // reactively - no DOM manipulation needed here.
}

export function showNotice(message: string): void {
  showError(message, 'notice');
}

/** Close the overlay and forget its messages: the user dismissed it or began a new load. */
export function clearError(): void {
  uiState.isErrorVisible = false;
  uiState.errorEntries = [];
}

export function showStatus(message: string): void {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${message}`);
  uiState.statusMessage = message;
  // A status line never closes the error overlay: progress from one file must
  // not hide what went wrong with another before anyone has read it.
}

/**
 * Show color mapping status message
 */
export function showColorMappingStatus(
  message: string,
  type: 'success' | 'error' | 'warning'
): void {
  const statusElement = document.getElementById('color-mapping-status');
  if (statusElement) {
    statusElement.textContent = message;
    statusElement.className = `status-text ${type}`;

    // Clear after 5 seconds
    setTimeout(() => {
      statusElement.textContent = '';
      statusElement.className = 'status-text';
    }, 5000);
  }
}

export function switchTab(tabName: string | null): void {
  const tabContent = document.querySelector('.tab-content') as HTMLElement | null;
  if (tabContent && uiState.activeTab) {
    tabScrollPositions.set(uiState.activeTab, tabContent.scrollTop);
  }

  uiState.activeTab = tabName;
  // Remove active class from all tabs and panels
  document.querySelectorAll('.tab-button').forEach(btn => {
    btn.classList.remove('active');
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.remove('active');
  });

  tabContent?.classList.toggle('collapsed', tabName === null);

  if (tabName === null) {
    return;
  }

  // Add active class to selected tab and panel
  const activeTabBtn = document.querySelector(`[data-tab="${tabName}"]`);
  const activePanel = document.getElementById(`${tabName}-tab`);

  if (activeTabBtn) {
    activeTabBtn.classList.add('active');
  }
  if (activePanel) {
    activePanel.classList.add('active');
  }

  if (tabContent) {
    tabContent.scrollTop = tabScrollPositions.get(tabName) ?? 0;
  }
}

/**
 * H: bring the shortcut reference into view. The list itself lives in
 * index.html's Info tab, so there is one place that names every key.
 */
export function showKeyboardShortcuts(): void {
  switchTab('info');
  const tabContent = document.querySelector('.tab-content') as HTMLElement | null;
  const section = document.getElementById('keyboard-shortcuts');
  if (tabContent && section) {
    tabContent.scrollTop +=
      section.getBoundingClientRect().top - tabContent.getBoundingClientRect().top;
  }
}

export interface WelcomeMessageHost {
  /** Every loaded file: clouds and meshes, poses and camera profiles. */
  fileEntries: { length: number };
  isFileLoading: boolean;
}

export function updateWelcomeMessageVisibility(host: WelcomeMessageHost): void {
  // The welcome message is a website-only hint ("click + Add Point Cloud"). In
  // IDE integrations, files are opened from the editor, so it's just noise
  // flashing behind the loading spinner — never show it there.
  if (isIdeHost) {
    uiState.showWelcomeMessage = false;
    return;
  }

  // Show welcome message ONLY if:
  // 1. No files are currently loaded - of any kind: a camera profile or a pose
  //    file alone has no spatial entry, and the card left over it took the
  //    drags in the middle of the view.
  // 2. We are NOT currently loading a file (!isFileLoading)
  uiState.showWelcomeMessage = host.fileEntries.length === 0 && !host.isFileLoading;
}
