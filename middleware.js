export const config = { matcher: '/w/:path*' }

const version = 'v0.0.1'
let cacheRoutes = null

const normalize = slug => slug.replace(/\/+$/, '') || '/'
const collect = routes => routes.flatMap(r => [normalize(r.slug), ...collect(r.pages ?? [])])

async function getSpaRoutes(request) {
    if (cacheRoutes) return cacheRoutes

    try {
        const res = await fetch(new URL('/routes.json?v=' + version, request.url))
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        const data = await res.json()
        cacheRoutes = new Set(collect(data.routes))
        return cacheRoutes
    } catch (e) {
        console.error('failed to load routes:', e)
        return null
    }
}

export default async function middleware(request) {
    const slug = normalize(new URL(request.url).pathname)

    const routes = await getSpaRoutes(request)
    if (!routes?.has(slug)) return

    return new Response(null, {
        headers: { 'x-middleware-rewrite': new URL(slug + '.html', request.url).href }
    })
}
