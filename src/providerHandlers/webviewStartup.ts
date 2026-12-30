import type * as vscode from 'vscode';

// In a fresh profile VS Code can still be installing the service worker
// 150 ms after the first tab closes. Only its immediate replacement waits.
const interruptedStartupGraceMs = 225;

/**
 * Closing the first preview while VS Code installs its webview service worker
 * can leave its replacement waiting for a controller forever. This happens
 * before our scripts run. Only defer a replacement after an interrupted boot.
 * Once any page of this editor type replies, later opens have no delay.
 */
export class WebviewStartup {
  private readonly started = new Set<string>();
  private readonly resumeAt = new Map<string, number>();

  constructor(
    private readonly host: typeof vscode,
    private readonly stallTimeoutMs = 8000
  ) {}

  track(panel: vscode.WebviewPanel, uri: vscode.Uri): Promise<void> | undefined {
    const type = panel.viewType;
    if (this.started.has(type)) {
      return;
    }

    let finished = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      finished = true;
      clearTimeout(timer);
      firstMessage.dispose();
      closed.dispose();
    };
    const firstMessage = panel.webview.onDidReceiveMessage(() => {
      this.started.add(type);
      this.resumeAt.delete(type);
      finish();
    });
    const closed = panel.onDidDispose(() => {
      finish();
      if (!this.started.has(type)) {
        this.resumeAt.set(type, performance.now() + interruptedStartupGraceMs);
      }
    });

    // VS Code creates the frame after resolveCustomEditor returns. File I/O
    // can already run, but waiting for a message here would block the frame.
    const resumeAt = this.resumeAt.get(type);
    if (resumeAt === undefined) {
      return;
    }
    // A slow service worker can still miss the new frame. Watch only the
    // interrupted startup, never the time taken to read or decode a file.
    timer = setTimeout(() => {
      void this.offerReopen(panel, uri, () => finished).catch(error => {
        void this.host.window.showErrorMessage(`Could not reopen the preview. ${String(error)}`);
      });
    }, this.stallTimeoutMs);
    const remaining = resumeAt - performance.now();
    if (remaining > 0) {
      return new Promise(resolve => setTimeout(resolve, remaining));
    }
  }

  private async offerReopen(panel: vscode.WebviewPanel, uri: vscode.Uri, finished: () => boolean) {
    const { window, commands } = this.host;
    const currentTab = () => {
      if (finished() || !panel.active || !panel.visible || !panel.webview.html) {
        return;
      }
      const tab = window.tabGroups.activeTabGroup.activeTab;
      if (
        tab &&
        !tab.isDirty &&
        !tab.isPinned &&
        tab.group.viewColumn === panel.viewColumn &&
        tab.input instanceof this.host.TabInputCustom &&
        tab.input.viewType === panel.viewType &&
        tab.input.uri.toString() === uri.toString()
      ) {
        return tab;
      }
    };
    const tab = currentTab();
    if (!tab) {
      return;
    }
    const reopen = 'Reopen Preview';
    const action = await window.showWarningMessage(
      `The preview for “${tab.label}” hasn’t started.`,
      reopen
    );
    if (action !== reopen || currentTab() !== tab) {
      return;
    }

    // Replacing HTML reuses the stalled frame. Recreate just this editor,
    // and only if it is still silent when the user asks us to retry.
    const type = panel.viewType;
    const options = { viewColumn: tab.group.viewColumn, preview: tab.isPreview };
    if (await window.tabGroups.close(tab, true)) {
      await commands.executeCommand('vscode.openWith', uri, type, options);
    }
  }
}
