import { defineConfig } from 'vitest/config'

// Two project environments:
//  - node:    pure comparator + api logic (no DOM) — the deterministic core.
//  - jsdom:   React component/UI tests (*.tsx test files under src/).
// Keeps the comparator suite DOM-free per constitution §3 / ADR-0002.
export default defineConfig({
  test: {
    globals: true,
    passWithNoTests: true,
    setupFiles: ['./vitest.setup.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/lib/**/*.test.ts', 'api/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx', 'src/**/*.dom.test.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/lib/**', 'api/**'],
      exclude: ['**/*.test.*', '**/*.d.ts'],
    },
  },
})
