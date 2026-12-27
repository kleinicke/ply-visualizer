import { test, expect } from '@playwright/test';

// The native shell reports drops as events. A dropped folder becomes the
// workspace, and a refused drop shows its reason instead of being ignored.
test('a folder dropped on the native window opens as the workspace', async ({ page }) => {
  await page.addInitScript(() => {
    const listeners = new Map<string, (event: { payload: unknown }) => void>();
    (window as any).__listening = (name: string) => listeners.has(name);
    (window as any).__emit = (name: string, payload: unknown) => listeners.get(name)?.({ payload });
    (window as any).__TAURI__ = {
      core: {
        async invoke(command: string, args: any) {
          if (command === 'pending_files') {
            return [];
          }
          if (command === 'list_directory' && args.workspace === 'workspace-1') {
            return [
              {
                name: 'scan_a.ply',
                path: 'scan_a.ply',
                directory: false,
                document: { id: 'document-1', name: 'scan_a.ply', size: 3 },
              },
              { name: 'textures', path: 'textures', directory: true },
            ];
          }
          return undefined;
        },
      },
      event: {
        async listen(name: string, callback: (event: { payload: unknown }) => void) {
          listeners.set(name, callback);
          return () => listeners.delete(name);
        },
      },
    };
  });
  await page.goto('/');
  await expect
    .poll(() => page.evaluate(() => (window as any).__listening('workspace-dropped')))
    .toBe(true);
  await page.evaluate(() =>
    (window as any).__emit('workspace-dropped', { id: 'workspace-1', name: 'scans' })
  );
  const files = page.getByRole('complementary', { name: 'Workspace files' });
  await expect(files.getByText('scan_a.ply')).toBeVisible();
  await expect(files.getByText('textures')).toBeVisible();
  await page.evaluate(() => (window as any).__emit('file-error', 'Permission denied'));
  await expect(page.getByRole('alert')).toContainText('Permission denied');
});
