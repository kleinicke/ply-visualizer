import * as assert from 'assert';
import { visibilityReader } from '../../../engine/src/hosts/viewerInbox';

suite('Viewer start gate (start when shown)', () => {
  test('waits until the host has reported the editor visible', () => {
    const shown = visibilityReader();
    const inbox: unknown[] = [];
    assert.strictEqual(shown(inbox), false, 'no visibility yet');
    inbox.push({ type: 'startLoading' }, { type: 'stlData', data: {} });
    assert.strictEqual(shown(inbox), false, 'file data alone does not start a hidden viewer');
    inbox.push({ type: 'viewVisibility', visible: true });
    assert.strictEqual(shown(inbox), true);
  });

  test('the latest visibility wins: opened visible, then hidden behind the next editor', () => {
    const shown = visibilityReader();
    const inbox: unknown[] = [
      { type: 'viewVisibility', visible: true },
      { type: 'startLoading' },
      { type: 'viewVisibility', visible: false },
    ];
    assert.strictEqual(shown(inbox), false);
    inbox.push({ type: 'depthData' });
    assert.strictEqual(shown(inbox), false);
    inbox.push({ type: 'viewVisibility', visible: true });
    assert.strictEqual(shown(inbox), true);
  });

  test('an agent request starts a hidden viewer', () => {
    const shown = visibilityReader();
    const inbox: unknown[] = [
      { type: 'viewVisibility', visible: false },
      { type: 'nativeAgentRequest', id: 1 },
      { type: 'viewVisibility', visible: false },
    ];
    assert.strictEqual(shown(inbox), true);
  });

  test('ignores malformed messages', () => {
    const shown = visibilityReader();
    assert.strictEqual(shown([null, 3, 'x', { visible: true }]), false);
  });
});
