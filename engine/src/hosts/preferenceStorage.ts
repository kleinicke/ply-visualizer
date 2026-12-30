type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'> & {
  /** Reapply this edit if another editor saved first. */
  updateItem?(key: string, edit: (current: string | null) => string): void;
};

/**
 * The web viewer stores its preferences locally. Each JetBrains editor
 * uses the IDE snapshot exposed before startup by session-storage.js.
 * Access this inside the caller's try block: a browser may deny storage.
 */
export function preferenceStorage(): PreferenceStorage {
  const host = globalThis as typeof globalThis & {
    jetbrainsPreferences?: PreferenceStorage;
  };
  return host.jetbrainsPreferences ?? localStorage;
}
