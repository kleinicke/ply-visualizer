import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Exercise unbundled development modules as well as the production build.
export default defineConfig(base, {
  testMatch: [
    '**/standalone-root.spec.ts',
    '**/startup-resilience.spec.ts',
    '**/ascii-rust-parsers.spec.ts',
    '**/depth-band-projection.spec.ts',
    '**/depth-bytes-on-demand.spec.ts',
    '**/depth-worker-parking.spec.ts',
    '**/registration.spec.ts',
  ],
  use: { baseURL: 'http://localhost:8082' },
  webServer: {
    command: 'npm run dev:vite -- --port 8082',
    port: 8082,
    reuseExistingServer: false,
  },
});
