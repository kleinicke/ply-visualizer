import type * as vscode from 'vscode';

/**
 * Closing the first preview while VS Code installs its webview service worker
 * can leave its replacement waiting for a controller forever. This happens
 * before our scripts run. Only defer a replacement after an interrupted boot.
 * Once any page of this editor type replies, later opens have no delay.
 */
export class WebviewStartup {
  private readonly started = new Set<string>();
  private readonly resumeAt = new Map<string, number>();

  track(panel: vscode.WebviewPanel): Promise<void> | undefined {
    const type = panel.viewType;
    if (this.started.has(type)) {
      return;
    }

    const firstMessage = panel.webview.onDidReceiveMessage(() => {
      this.started.add(type);
      this.resumeAt.delete(type);
      firstMessage.dispose();
      closed.dispose();
    });
    const closed = panel.onDidDispose(() => {
      firstMessage.dispose();
      if (!this.started.has(type)) {
        this.resumeAt.set(type, performance.now() + 75);
      }
    });

    // VS Code creates the frame after resolveCustomEditor returns. File I/O
    // can already run, but waiting for a message here would block the frame.
    const remaining = (this.resumeAt.get(type) ?? 0) - performance.now();
    if (remaining > 0) {
      return new Promise(resolve => setTimeout(resolve, remaining));
    }
  }
}
