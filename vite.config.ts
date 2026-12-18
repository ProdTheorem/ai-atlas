/// <reference types="vitest/config" />
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { buildRegistry } from './src/core/registry.ts'

/** Fails `vite build` (and dev start) on an invalid concept.yaml, naming the file and field (FR-1.3). */
function validateConcepts(): Plugin {
  return {
    name: 'validate-concepts',
    buildStart() {
      const dir = join(import.meta.dirname, 'content', 'concepts')
      const yamlFiles: Record<string, string> = {}
      for (const id of readdirSync(dir)) {
        const file = join(dir, id, 'concept.yaml')
        if (existsSync(file))
          yamlFiles[`/content/concepts/${id}/concept.yaml`] = readFileSync(file, 'utf8')
      }
      try {
        buildRegistry(yamlFiles, {})
      } catch (e) {
        this.error((e as Error).message)
      }
    },
  }
}

/** Counts `it(`/`test(` calls under tests/ so the About page never hard-codes a number. */
function countTests(): number {
  const dir = join(import.meta.dirname, 'tests')
  return readdirSync(dir)
    .filter((f) => /\.test\.tsx?$/.test(f))
    .reduce(
      (n, f) =>
        n + (readFileSync(join(dir, f), 'utf8').match(/^\s*(it|test)(\.each\b|\()/gm) ?? []).length,
      0,
    )
}
const countLessons = () =>
  readdirSync(join(import.meta.dirname, 'content', 'concepts')).filter((id) =>
    existsSync(join(import.meta.dirname, 'content', 'concepts', id, 'concept.yaml')),
  ).length

export default defineConfig({
  define: { __TEST_COUNT__: countTests(), __LESSON_COUNT__: countLessons() },
  plugins: [validateConcepts(), react()],
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
})
