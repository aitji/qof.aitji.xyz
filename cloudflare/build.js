import { join } from 'node:path'
import { build } from 'esbuild'
import { cleanBuildOutputDir, getWorkerBundleDir, writeAssets, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils'
import project from '../cloudflare.config.ts'

const { worker: config } = project
const root = process.cwd()
const mainModule = 'worker.js'

await cleanBuildOutputDir(root)
await build({
    entryPoints: [config.entrypoint],
    outfile: join(getWorkerBundleDir(root), mainModule),
    bundle: true,
    format: 'esm',
    minify: true,
    legalComments: 'none'
})
await writeAssets({ root, sourceDirectory: 'public' })
await writeWorkerConfig({
    root, config,
    manifest: { type: 'complete', mainModule, modules: { [mainModule]: { type: 'esm' } } }
})
await writeRootConfig({ root, buildContext: { isPreview: false } })
