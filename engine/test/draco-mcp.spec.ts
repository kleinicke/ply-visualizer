/* eslint-disable @typescript-eslint/naming-convention -- Python MCP wire-format keys */
import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const fixture = 'agent-mesh.ply';
test('inline MCP reports the Draco worker restriction under its CSP', async ({ page }) => {
  test.setTimeout(60000);
  page.on('pageerror', error => console.log('APP ERROR', error.message));
  const python = path.resolve('../packages/python/.venv/bin/python');
  const child = spawn(
    existsSync(python) ? python : 'python3',
    [path.resolve('../packages/python/tests/mcp_browser_host.py')],
    {
      env: {
        ...process.env,
        PLY_AGENT_TEST_FILE: path.resolve('test/fixtures', fixture),
        PYTHONPATH: path.resolve('../packages/python'),
        PLY_AGENT_TEST_REMOTE: '',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );
  let stderr = '';
  child.stderr.on('data', d => {
    stderr += d;
  });
  let sequence = 0;
  const pending = new Map<number, { resolve(value: any): void; reject(error: Error): void }>();
  let resolveInitial: (v: any) => void;
  const initial = new Promise<any>((resolve, reject) => {
    resolveInitial = resolve;
    child.on('error', reject);
    child.on('exit', () => reject(new Error(stderr)));
  });
  createInterface({ input: child.stdout }).on('line', line => {
    const msg = JSON.parse(line);
    if (msg.initial) {
      resolveInitial(msg.initial);
    } else {
      const task = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) {
        task?.reject(new Error(msg.error));
      } else {
        task?.resolve(msg.result);
      }
    }
  });
  child.on('exit', () => {
    for (const task of pending.values()) {
      task.reject(new Error(stderr));
    }
  });
  async function call(name: string, args: any) {
    const id = ++sequence;
    const response = new Promise<any>((resolve, reject) => pending.set(id, { resolve, reject }));
    child.stdin.write(JSON.stringify({ id, name, arguments: args }) + '\n');
    return response;
  }
  try {
    const opening = await initial;
    const sceneId = opening.structuredContent.scene_id;
    const html = await readFile(
      path.resolve('../packages/python/viz3d/_mcp_app/viewer.html'),
      'utf8'
    );
    await page.exposeFunction('mcpCall', (params: any) => call(params.name, params.arguments));
    await page.setContent(
      '<iframe id="app" title="MCP viewer" sandbox="allow-scripts allow-same-origin" style="width:900px;height:600px"></iframe>'
    );
    await page.evaluate(
      ({ html, opening }) => {
        window.addEventListener('message', async event => {
          const frame = document.querySelector('iframe')!;
          if (event.source !== frame.contentWindow) {
            return;
          }
          const msg = event.data;
          const reply = (result: any) =>
            frame.contentWindow!.postMessage({ jsonrpc: '2.0', id: msg.id, result }, '*');
          if (msg.method === 'ui/initialize') {
            reply({
              protocolVersion: '2026-01-26',
              hostInfo: { name: 'test', version: '1' },
              hostCapabilities: { serverTools: {} },
              hostContext: { displayMode: 'inline' },
            });
          }
          if (msg.method === 'ui/notifications/initialized') {
            frame.contentWindow!.postMessage(
              {
                jsonrpc: '2.0',
                method: 'ui/notifications/tool-input',
                params: { arguments: {} },
              },
              '*'
            );
            frame.contentWindow!.postMessage(
              { jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: opening },
              '*'
            );
          }
          if (msg.method === 'tools/call') {
            try {
              reply(await (window as any).mcpCall(msg.params));
            } catch (error) {
              frame.contentWindow!.postMessage(
                { jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: String(error) } },
                '*'
              );
            }
          }
        });
        document.querySelector('iframe')!.srcdoc = html.replace(
          '<head>',
          `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; frame-src 'none'">`
        );
      },
      { html, opening }
    );
    const viewer = page.frameLocator('#app');
    await expect(viewer.locator('html')).toHaveAttribute('data-local-session', 'loaded', {
      timeout: 20000,
    });
    const folder = path.resolve('test/fixtures/draco-box');
    await call('open_3d_files', {
      scene_id: sceneId,
      paths: [path.join(folder, 'Box.gltf'), path.join(folder, 'Box.bin')],
    });
    await expect(viewer.locator('#error-message')).toContainText(
      'Draco-compressed glTF is not supported in the inline MCP viewer.',
      { timeout: 15000 }
    );
  } finally {
    child.kill('SIGINT');
  }
});
