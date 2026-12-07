import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // include: ['test/**/*.test.ts'],
    exclude: [
      ...configDefaults.exclude,
      '**/*/index.ts',
    ],
    coverage: {
      reporter: [
        ['json', { 'file': 'coverage.json' }],
        ['text']
      ],
      reportsDirectory: './coverage',
      exclude: [
        '**/*/index.ts',
      ]
     }
  },
})
