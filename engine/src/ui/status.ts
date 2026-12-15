import { uiState } from '../state/ui.svelte';

import { isIdeHost } from '../hosts/ideEnvironment';

/** Scroll offset remembered independently for each main-panel tab. */
const tabScrollPositions = new Map<string, number>();

export function showError(message: string): void {
  // Log to console for developer tools visibility
  try {
    console.error(message);
  } catch (_) {}
  uiState.errorMessage = message;
  uiState.isErrorVisible = true;
  uiState.loadingVisible = false;
  uiState.fileLoading = false;
  // ErrorOverlay.svelte (components/ErrorOverlay.svelte) renders uiState
  // reactively - no DOM manipulation needed here.
}

export function clearError(): void {
  uiState.isErrorVisible = false;
}

export function showStatus(message: string): void {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${message}`);
  uiState.statusMessage = message;

  // Clear any existing errors when showing a status update
  clearError();

  // You could also update UI here if needed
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
  spatialFiles: { length: number };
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
  // 1. No files are currently loaded (spatialFiles.length === 0)
  // 2. We are NOT currently loading a file (!isFileLoading)
  uiState.showWelcomeMessage = host.spatialFiles.length === 0 && !host.isFileLoading;
}
