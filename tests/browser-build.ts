import { build as viteBuild, type InlineConfig } from 'vite'
import { createRequire } from 'node:module'

// Stop the service that Vite resolved, even if its esbuild dependency is nested.
const esbuild = createRequire(import.meta.resolve('vite'))('esbuild') as typeof import('esbuild')

export async function build(config: InlineConfig) {
  try {
    return await viteBuild(config)
  } finally {
    await esbuild.stop()
  }
}
