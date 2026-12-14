import { mount, unmount } from 'svelte';
import type { ViewerLifetime } from './utils/viewerLifetime';
import { isIdeHost } from './hosts/ideEnvironment';
import WelcomeMessage from './components/WelcomeMessage.svelte';

/**
 * Phase 2 leaf island (docs/SVELTE_MIGRATION_PLAN.md): the welcome message is
 * driven entirely by state/ui.svelte.ts's showWelcomeMessage field now.
 */
export function mountWelcomeMessage(
  lifetime: ViewerLifetime,
  onAddCloud: () => void,
  onLoadGuidedExample: () => Promise<void>,
  onLoadBasicExample: () => Promise<void>
): void {
  const target = document.getElementById('welcome-message-mount');
  // The standalone build ships a server-rendered copy so the page paints before
  // the bundle runs (engine/scripts/prerender-welcome.cjs). The live component
  // replaces it; the markup is the same, so nothing visibly changes.
  if (target?.hasAttribute('data-prerendered')) {
    target.replaceChildren();
    target.removeAttribute('data-prerendered');
  }
  // Never create the website welcome/example DOM in an IDE, even while loading.
  if (isIdeHost) {
    return;
  }
  if (!target) {
    return;
  }
  {
    const component = mount(WelcomeMessage, {
      target,
      props: { onAddCloud, onLoadGuidedExample, onLoadBasicExample },
    });
    lifetime.add(() => {
      void unmount(component);
    });
  }
}
