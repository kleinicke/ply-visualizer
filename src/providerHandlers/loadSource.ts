import * as path from 'path';
import * as vscode from 'vscode';
import { decodeSource, readFileFast, readFileShared } from './binaryTransfer';
import { sharedBytes, sourceHead, type DecodeSource } from './fileRanges';

/** Enough of a file to read any header the loaders decide by. */
export const HEAD_BYTES = 65536;

/**
 * One file to load, wherever its bytes are: named by a URI, or already in
 * memory because it was dropped onto the page from outside VS Code. The
 * loaders (`loadFile.ts`) ask for the form their decoder takes, so none of
 * them knows how the file was chosen.
 */
export class LoadSource {
  private constructor(
    /** The name shown to the user, whose extension picks the loader. */
    readonly fileName: string,
    readonly shortPath: string,
    /** Null for dropped bytes. */
    readonly uri: vscode.Uri | null,
    private readonly dropped: Uint8Array | null,
    /** Files dropped together with this one, for models and detached headers. */
    readonly companions: ReadonlyArray<{ name: string; data: Uint8Array }>
  ) {}

  static file(uri: vscode.Uri, shortPath: string): LoadSource {
    return new LoadSource(path.basename(uri.path), shortPath, uri, null, []);
  }

  static bytes(
    fileName: string,
    data: Uint8Array,
    companions: ReadonlyArray<{ name: string; data: Uint8Array }> = []
  ): LoadSource {
    return new LoadSource(fileName, fileName, null, data, companions);
  }

  /** Lowercase, without the dot. */
  get extension(): string {
    return path.extname(this.fileName).slice(1).toLowerCase();
  }

  /** The path on this machine, for decoders that read the file themselves. */
  get localPath(): string | null {
    return this.uri?.scheme === 'file' ? this.uri.fsPath : null;
  }

  async size(): Promise<number> {
    return this.dropped
      ? this.dropped.byteLength
      : (await vscode.workspace.fs.stat(this.uri!)).size;
  }

  /** The file's start, or all of it when it is shorter (or not on disk). */
  async head(): Promise<Uint8Array> {
    return sourceHead(await this.ranges(), HEAD_BYTES);
  }

  async bytes(): Promise<Uint8Array> {
    if (this.dropped) {
      return this.dropped;
    }
    // A plain view: VS Code posts a Node Buffer as JSON.
    const read = await readFileFast(this.uri!);
    return new Uint8Array(read.buffer, read.byteOffset, read.byteLength);
  }

  /** The bytes in memory every decoder thread can read. */
  async shared(): Promise<Uint8Array> {
    return this.dropped ? sharedBytes(this.dropped) : readFileShared(this.uri!);
  }

  /** For a decoder whose threads each read their own part of the file. */
  async ranges(): Promise<DecodeSource> {
    return this.dropped ?? decodeSource(this.uri!);
  }

  /** A file named by this one, relative to it: a volume's data, a mesh's materials. */
  async sibling(relative: string): Promise<Uint8Array> {
    const name = relative.replace(/\\/g, '/');
    if (this.uri) {
      return vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.uri, '..', name));
    }
    const base = path.posix.basename(name);
    const found = this.companions.find(file => path.posix.basename(file.name) === base);
    if (!found) {
      throw new Error(`${this.fileName} needs ${relative}; drop both files together.`);
    }
    return found.data;
  }
}
