export const config = { matcher: '/w/:path*' }

const ROUTES_URL = '/routes.json'
const TTL = 5 * 60 * 1000
let cache = null

const normalize = slug => slug.replace(/\/+$/, '') || '/'
const collect = routes => routes.flatMap(r => [normalize(r.slug), ...collect(r.pages ?? [])])

async function loadRoutes(request) {
    if (cache && Date.now() - cache.at < TTL) return cache

    try {
        const res = await fetch(new URL(ROUTES_URL, request.url))
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        const slugs = collect((await res.json()).routes)
        cache = {
            at: Date.now(),
            exact: new Set(slugs),
            byLower: new Map(slugs.map(s => [s.toLowerCase(), s]))
        }
        return cache
    } catch (e) {
        console.error('failed to load routes:', e)
        return cache
    }
}

export default async function middleware(request) {
    const url = new URL(request.url)
    const slug = normalize(decodeURIComponent(url.pathname))

    const routes = await loadRoutes(request)
    if (!routes || routes.exact.has(slug)) return

    const canonical = routes.byLower.get(slug.toLowerCase())
    if (!canonical) return

    url.pathname = canonical
    return Response.redirect(url, 308)
}
