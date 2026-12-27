import { routes } from '../src/routes.json'

const collect = pages => pages.flatMap(page => [page.slug, ...collect(page.pages ?? [])])
const paths = new Map(collect(routes).map(path => [path.toLowerCase(), path]))

export default {
    fetch(request, env) {
        const url = new URL(request.url)
        if (url.pathname.startsWith('/w/')) {
            let path
            try {
                path = decodeURIComponent(url.pathname).replace(/\/+$/, '')
            } catch {
                return new Response('Bad request', { status: 400 })
            }
            const canonical = paths.get(path.toLowerCase())
            if (canonical && canonical !== path) {
                url.pathname = canonical
                return Response.redirect(url.href, 308)
            }
        }
        return env.ASSETS.fetch(request)
    }
}
