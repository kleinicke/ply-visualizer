// Adapted from the capture-and-remainder grouping in @deivse's PR #16.
export interface Member {
  id: number;
  key: string;
}

export interface SceneGroup {
  title: string;
  members: Member[];
}

export type Grouping = 'none' | 'folder' | 'prefix' | 'suffix' | 'pattern';
export interface SceneFile {
  id: number;
  name: string;
  path: string;
}

export function groupFiles(
  files: readonly SceneFile[],
  mode: Grouping,
  pattern?: RegExp
): SceneGroup[] {
  const groups = new Map<string, SceneGroup>();
  const other: SceneGroup = { title: 'Unmatched', members: [] };
  for (const { id, name, path } of files) {
    let title: string | undefined;
    let key = name;
    if (mode === 'folder') {
      const slash = path.lastIndexOf('/');
      if (slash > 0) {
        title = path.slice(0, slash);
      }
    } else if (mode === 'prefix' || mode === 'suffix') {
      if (mode === 'prefix') {
        const match = /^([^_.\s-]+)[_\s-]+(\S.*)$/u.exec(name);
        if (match) {
          title = match[1];
          key = match[2];
        }
      } else {
        const dot = name.lastIndexOf('.');
        const stem = dot > 0 ? name.slice(0, dot) : name;
        const suffix = /[_\s-]([^_.\s-]+)$/u.exec(stem);
        if (suffix && suffix.index > 0) {
          title = suffix[1];
          key = stem.slice(0, suffix.index).replace(/[_\s-]+$/u, '') + name.slice(stem.length);
        }
      }
    } else if (mode === 'pattern' && pattern) {
      const match = pattern.exec(name) as
        (RegExpExecArray & { indices?: [number, number][] }) | null;
      const at = match && match[1] !== undefined ? 1 : 0;
      const span = match?.indices?.[at];
      if (span) {
        title = match?.[at];
        // A pattern covering the entire name gives no evidence that two files correspond.
        key = name.slice(0, span[0]) + name.slice(span[1]) || name;
      }
    }
    const member = { id, key };
    if (!title) {
      other.members.push(member);
      continue;
    }
    if (!groups.has(title)) {
      groups.set(title, { title, members: [] });
    }
    groups.get(title)!.members.push(member);
  }
  if (other.members.length) {
    while (groups.has(other.title)) {
      other.title += ' ·';
    }
    groups.set(other.title, other);
  }
  return [...groups.values()];
}

/** A missing or ambiguous match must never select a different row silently. */
export function findCounterpart(group: SceneGroup, key: string): number | undefined {
  const matches = group.members.filter(m => m.key === key);
  return matches.length === 1 ? matches[0].id : undefined;
}
