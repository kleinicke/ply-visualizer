import { hydrate, mount, unmount } from 'svelte';
import type { ViewerLifetime } from './utils/viewerLifetime';
import { isIdeHost } from './hosts/ideEnvironment';
import WelcomeMessage from './components/WelcomeMessage.svelte';
import { uiState } from './state/ui.svelte';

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
  // hydrates it: replacing the nodes made the browser count a second, later
  // largest paint (about 4.4 s instead of 0.8 s under Lighthouse throttling).
  const prerendered = target?.hasAttribute('data-prerendered') ?? false;
  if (target && prerendered) {
    target.removeAttribute('data-prerendered');
    // WELCOME_END in prerender-welcome.cjs; hydration expects only the markup.
    if (
      target.lastChild?.nodeType === Node.COMMENT_NODE &&
      target.lastChild.nodeValue === '/welcome-message-mount'
    ) {
      target.lastChild.remove();
    }
  }
  // Never create the website welcome/example DOM in an IDE, even while loading.
  if (isIdeHost) {
    target?.replaceChildren();
    return;
  }
  if (!target) {
    return;
  }
  const props = { onAddCloud, onLoadGuidedExample, onLoadBasicExample };
  let component: ReturnType<typeof mount> | undefined;
  if (prerendered) {
    // The server copy was rendered visible; hydrate against the same state.
    // The caller updates the visibility straight after, in the same task.
    uiState.showWelcomeMessage = true;
    try {
      component = hydrate(WelcomeMessage, { target, props });
    } catch (error) {
      console.warn('Welcome message hydration failed; mounting it afresh', error);
      target.replaceChildren();
    }
  }
  component ??= mount(WelcomeMessage, { target, props });
  const live = component;
  lifetime.add(() => {
    void unmount(live);
  });
}
