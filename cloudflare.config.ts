import { bindings, defineConfig, triggers } from 'cf/config'

export default defineConfig({
    worker: {
        name: 'qof-aitji',
        entrypoint: 'cloudflare/worker.js',
        compatibilityDate: '2026-12-27',
        compatibilityFlags: ['assets_navigation_has_no_effect'],
        triggers: [triggers.fetch({ pattern: 'qof.aitji.xyz/*', zone: 'aitji.xyz' })],
        workersDev: false,
        previewUrls: false,
        assets: {
            htmlHandling: 'drop-trailing-slash',
            notFoundHandling: '404-page'
        },
        env: { ASSETS: bindings.assets() },
        observability: {
            enabled: true,
            redactQueryString: true,
            headSamplingRate: 0.02,
            traces: { enabled: true, headSamplingRate: 0.01 }
        }
    }
})
