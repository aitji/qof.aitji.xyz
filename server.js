import fs from 'fs'
import http from 'http'
import https from 'https'
import path from 'path'
import { spawn } from 'child_process'

const USE_HTTPS = process.argv.includes('--https')
const OUT = 'public'

fs.mkdirSync(OUT, { recursive: true })

let spaRoutes = []

// recursively collect every slug from nested routes
const collectSlugs = (routes) => {
    const slugs = []
    for (const r of routes) {
        if (r.slug) slugs.push(r.slug)
        if (r.pages?.length) slugs.push(...collectSlugs(r.pages))
    }
    return slugs
}

// fetch spa routes from routes.json
const loadSpaRoutes = () => {
    try {
        const routesFile = path.join('src', 'routes.json')
        if (fs.existsSync(routesFile)) {
            const data = JSON.parse(fs.readFileSync(routesFile, 'utf8'))
            spaRoutes = collectSlugs(data.routes)
            console.log(`[server] loaded spa routes (x${spaRoutes.length}): \n   - ${spaRoutes.join('\n   - ')}\n`)
        }
    } catch (e) {
        console.error('[server] failed to load routes:', e)
        spaRoutes = ['/']
    }
}

// watch routes.json & reload on change
let routesWatchTimer = null
fs.watch(path.join('src', 'routes.json'), () => {
    clearTimeout(routesWatchTimer)
    routesWatchTimer = setTimeout(() => {
        loadSpaRoutes()
        console.log('[server] routes reloaded')
    }, 250)
})

loadSpaRoutes()

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.pdf': 'application/pdf',
}

const LIVERELOAD_SCRIPT = `
<!-- [live] ignore this injected by aitji self-build live server -->
<script>
(function () {
    try { new EventSource('/__livereload').close() }
    catch { return console.warn('[live] EventSource not supported, live reload disabled') }

    try {
        const es = new EventSource('/__livereload')
        es.onmessage = () => { es.close(); location.reload() }
        es.onerror = () => {
            if (es.readyState === EventSource.CLOSED) return
            setTimeout(() => location.reload(), 1000)
        }
        console.log('[live] socket connected successfully')
    } catch {}
})()</script>`

const clients = new Set()
const broadcastReload = () => {
    for (const res of clients) {
        try { res.write('data: reload\n\n') } catch { }
    }
    console.log(`[live] reload → ${clients.size} client(s)`)
}

let reloadTimer = null
fs.watch(OUT, { recursive: true }, () => {
    clearTimeout(reloadTimer)
    reloadTimer = setTimeout(broadcastReload, 250)
})

const serveHTML = (res, filePath, statusCode = 200) => {
    let html = fs.readFileSync(filePath, 'utf8')
    if (!filePath.includes('docs')) html = html.includes('</body>')
        ? html.replace('</body>', `${LIVERELOAD_SCRIPT}</body>`)
        : html + LIVERELOAD_SCRIPT
    res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(html)
}

const handler = (req, res) => {
    const url = req.url.split('?')[0]

    if (url === '/__livereload') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
        })
        res.write(': connected\n\n')
        clients.add(res)
        req.on('close', () => clients.delete(res))
        return
    }

    let filePath = path.join(OUT, url)

    // validate res-path ; ensure it stays within the root dir (OUT) to prevent path traversal
    try {
        const rootDir = path.resolve(OUT)
        // First resolve the requested path relative to the root directory
        const candidatePath = path.resolve(rootDir, url.replace(/^\//, ''))
        const normalizedPath = fs.existsSync(candidatePath)
            ? fs.realpathSync(candidatePath)
            : candidatePath

        const rootWithSep = rootDir.endsWith(path.sep) ? rootDir : rootDir + path.sep
        if (normalizedPath !== rootDir && !normalizedPath.startsWith(rootWithSep)) {
            // path escapes root dir ; reject it
            const notFound = path.join(OUT, '404.html')
            if (fs.existsSync(notFound)) serveHTML(res, notFound, 404)
            else {
                res.writeHead(404)
                res.end('404 Not Found')
            }

            return
        }

        filePath = normalizedPath
    } catch (e) {
        // path res fails, reject the request
        const notFound = path.join(OUT, '404.html')
        if (fs.existsSync(notFound)) {
            serveHTML(res, notFound, 404)
        } else {
            res.writeHead(404)
            res.end('404 Not Found')
        }
        return
    }

    // directory → index.html
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const indexFile = path.join(filePath, 'index.html')
        filePath = fs.existsSync(indexFile) ? indexFile : filePath + '.html'
    }

    let fileExists = fs.existsSync(filePath) // check if file exists
    const KNOWN_EXT = ['.js', '.css', '.json', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.webp', '.mp4', '.webm', '.pdf', '.xml', '.txt', '.html']
    if (!fileExists && !KNOWN_EXT.includes(path.extname(filePath).toLowerCase())) {
        // construct .html variant safely under the same root directory
        const rootDir = path.resolve(OUT)
        const relativeFromRoot = path.relative(rootDir, filePath)
        const htmlRelative = relativeFromRoot + '.html'
        const withHtml = path.resolve(rootDir, htmlRelative)
        // verify it's within root dir and exists
        const resolvedHtmlPath = fs.existsSync(withHtml)
            ? fs.realpathSync(withHtml)
            : withHtml
        const rootWithSep = rootDir.endsWith(path.sep) ? rootDir : rootDir + path.sep
        if ((resolvedHtmlPath === rootDir || resolvedHtmlPath.startsWith(rootWithSep)) && fs.existsSync(withHtml)) {
            filePath = withHtml
            fileExists = true
        }
    }

    if (fileExists) { // file exists, serve it
        const ext = path.extname(filePath).toLowerCase()
        const mime = MIME[ext] ?? 'application/octet-stream'

        if (ext === '.html') {
            serveHTML(res, filePath, 200)
        } else {
            const data = fs.readFileSync(filePath)
            res.writeHead(200, { 'Content-Type': mime })
            res.end(data)
        }
        return
    }

    // file not found - check spa routes
    const ext = path.extname(filePath).toLowerCase()
    const isAsset = ext && ['.js', '.css', '.json', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.webp', '.mp4', '.webm', '.pdf'].includes(ext)

    // check spa routes
    const normPath = url.replace(/\/$/, '') || '/'
    const isSpaRoute = spaRoutes.some(route => {
        const normRoute = route.replace(/\/$/, '') || '/'
        return normRoute === normPath
    })

    if (isSpaRoute && !isAsset) {
        const routePath = path.join(OUT, normPath === '/' ? 'index.html' : normPath.replace(/^\//, '') + '.html')
        if (fs.existsSync(routePath)) {
            serveHTML(res, routePath, 200)
            return
        }
    }

    // 404 not found
    const notFound = path.join(OUT, '404.html')
    if (fs.existsSync(notFound)) {
        serveHTML(res, notFound, 404)
    } else {
        res.writeHead(404)
        res.end('404 Not Found')
    }
}

const HTTP_PORT = 80
const HTTPS_PORT = 443
http.createServer((req, res) => {
    const host = req.headers.host?.replace(/:\d+$/, '') ?? 'localhost'
    const location = `https://${host}${req.url}`
    res.writeHead(301, { Location: location })
    res.end()
}).listen(HTTP_PORT, () => console.log(`  [live] HTTP:${HTTP_PORT} → HTTPS:${HTTPS_PORT} redirect on http://localhost`))

let server
if (USE_HTTPS) {
    const certFile = process.argv.find(a => a.startsWith('--cert='))?.split('=')[1] ?? 'localhost+2.pem'
    const keyFile = process.argv.find(a => a.startsWith('--key='))?.split('=')[1] ?? 'localhost+2-key.pem'

    if (!fs.existsSync(certFile) || !fs.existsSync(keyFile)) {
        console.error(`[error] SSL cert/key not found: ${certFile}, ${keyFile}`)
        console.error('        Generate with: mkcert localhost')
        process.exit(1)
    }

    server = https.createServer({
        cert: fs.readFileSync(certFile),
        key: fs.readFileSync(keyFile),
    }, handler)
} else server = http.createServer(handler)

server.listen(HTTPS_PORT, () => {
    const proto = USE_HTTPS ? 'https' : 'http'
    console.log(`\n  [live] Server running at ${proto}://localhost`)
    console.log(`  [live] Watching: ${OUT}/`)
    console.log(`  [live] Press Ctrl+C to stop\n`)
    console.log(`~~~~~~~~~~~~~~~~~~~~ Live Logs ~~~~~~~~~~~~~~~~~~~~`)
})

const builder = spawn('node', ['build.js', '--watch'], { stdio: 'inherit' })
builder.on('close', code => {
    if (code !== 0) console.error(`[build] exited with code ${code}`)
})
process.on('exit', () => builder.kill())
process.on('SIGINT', () => { builder.kill(); process.exit() })