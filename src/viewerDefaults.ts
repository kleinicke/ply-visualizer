import * as vscode from 'vscode';
import {
  BUILT_IN_DEFAULTS,
  mergeViewerDefaults,
  normalizeViewerDefaults,
  VIEWER_DEFAULT_KEYS,
  type ViewerDefaults,
} from '../engine/src/hosts/viewerDefaults';

const SECTION = 'plyViewer.defaults';

/** The `plyViewer.defaults.*` settings, checked before a page sees them. */
export function readViewerDefaults(): ViewerDefaults {
  const config = vscode.workspace.getConfiguration(SECTION);
  return normalizeViewerDefaults(
    Object.fromEntries(VIEWER_DEFAULT_KEYS.map(key => [key, config.get(key)]))
  );
}

type Send = (message: { type: 'viewerDefaults'; defaults: ViewerDefaults }) => void;

/**
 * Keeps open viewers and the VS Code settings in step: the Info tab of one
 * editor writes the settings, every other editor and the settings page follow.
 */
class ViewerDefaultsSync {
  private readonly viewers = new Set<Send>();
  private listener: vscode.Disposable | undefined;
  private writes: Promise<void> = Promise.resolve();
  private pending = 0;
  private known = '';

  /** Tell a viewer about later changes, until the returned handle is disposed. */
  attach(send: Send): vscode.Disposable {
    if (!this.listener) {
      this.known = JSON.stringify(readViewerDefaults());
      this.listener = vscode.workspace.onDidChangeConfiguration(event => {
        // One save writes several settings; publish the finished set only.
        if (event.affectsConfiguration(SECTION) && this.pending === 0) {
          this.publish();
        }
      });
    }
    this.viewers.add(send);
    return new vscode.Disposable(() => {
      this.viewers.delete(send);
      if (this.viewers.size === 0) {
        this.listener?.dispose();
        this.listener = undefined;
      }
    });
  }

  /** Write a viewer's defaults to the user settings and pass them to the others. */
  save(raw: unknown, origin?: Send): Promise<void> {
    let resync = this.pending > 0;
    this.pending++;
    this.writes = this.writes.then(async () => {
      try {
        // Earlier writes may have finished while this edit was queued.
        const current = readViewerDefaults();
        const next = mergeViewerDefaults(current, raw);
        const config = vscode.workspace.getConfiguration(SECTION);
        for (const key of VIEWER_DEFAULT_KEYS) {
          if (current[key] !== next[key]) {
            // A built-in value needs no entry in settings.json.
            const value = next[key] === BUILT_IN_DEFAULTS[key] ? undefined : next[key];
            await config.update(key, value, vscode.ConfigurationTarget.Global);
          }
        }
      } catch (error) {
        resync = true;
        void vscode.window.showErrorMessage(
          `Could not save the 3D Visualizer defaults: ${error instanceof Error ? error.message : String(error)}`
        );
      } finally {
        if (--this.pending === 0) {
          // A failed save or two edits that cancel each other can leave
          // the editors out of sync even when the stored value is unchanged.
          this.publish(resync ? undefined : origin, resync);
        }
      }
    });
    return this.writes;
  }

  private publish(origin?: Send, force = false): void {
    const defaults = readViewerDefaults();
    const serialized = JSON.stringify(defaults);
    if (!force && serialized === this.known) {
      return;
    }
    this.known = serialized;
    for (const send of this.viewers) {
      if (send !== origin) {
        send({ type: 'viewerDefaults', defaults });
      }
    }
  }
}

export const viewerDefaultsSync = new ViewerDefaultsSync();

/** Every preference the viewer remembers, for the Reset All Settings command. */
export async function resetStoredSettings(context: vscode.ExtensionContext): Promise<void> {
  await context.globalState.update('defaultDepthSettings', undefined);
  await context.globalState.update('defaultCameraConvention', undefined);
  await viewerDefaultsSync.save(BUILT_IN_DEFAULTS);
}
