import { mount, unmount } from 'svelte';
import ViewerDefaults from './components/ViewerDefaults.svelte';
import type { ViewerDefaultsHost } from './viewerDefaultsFeature';
import type { ViewerLifetime } from './utils/viewerLifetime';

/** The Info tab's "Defaults for new files" section. */
export function mountViewerDefaults(lifetime: ViewerLifetime, host: ViewerDefaultsHost): void {
  const target = document.getElementById('viewer-defaults-mount');
  if (!target) {
    return;
  }
  const component = mount(ViewerDefaults, { target, props: { host } });
  lifetime.add(() => {
    void unmount(component);
  });
}
