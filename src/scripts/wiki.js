(function () {
    const ISSUES = 'https://github.com/aitji/QoF/issues'
    const LOG = '/w/Changelog'

    const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section'
    function activeInfo() {
        const link = document.querySelector('.nav-link.active')
        if (!link) return null
        const item = link.closest('.nav-item')
        const parentItem = item?.parentElement?.closest('.nav-item') || null
        const label = (a) => a?.querySelector('.nav-link-text')?.textContent.trim() || a?.textContent.trim() || ''
        const chain = []
        let p = parentItem
        while (p) {
            const a = p.querySelector(':scope > .nav-row > .nav-link')
            if (a) chain.unshift({ title: label(a), slug: a.dataset.slug })
            p = p.parentElement?.closest('.nav-item')
        }
        return { link, item, parentItem, chain, title: label(link), slug: link.dataset.slug }
    }

    function reportUrl(info) {
        const title = info?.title || document.title
        const q = {
            template: 'wiki.yml',
            title: '[wiki] ' + title,
            page: title,
            url: location.origin + location.pathname
        }
        return ISSUES + '/new?' + Object.entries(q).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&')
    }

    function buildToc(main) {
        const heads = [...main.querySelectorAll('h2, h3, h4')].filter(h => !h.closest('details:not([open])'))
        if (heads.length < 3) return null
        const used = new Set([...main.querySelectorAll('[id]')].map(e => e.id))
        const toc = document.createElement('div')
        toc.className = 'toc'
        toc.innerHTML = '<div class="toc-title">Contents <button type="button" class="toc-toggle">[hide]</button></div>'
        const counters = [0, 0, 0]
        let root = document.createElement('ol'), stack = [{ level: 2, ol: root }]
        heads.forEach(h => {
            const level = Number(h.tagName[1])
            if (!h.id) {
                let id = slugify(h.textContent), n = 2, base = id
                while (used.has(id)) id = base + '-' + n++
                h.id = id; used.add(id)
            }
            while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop()
            let top = stack[stack.length - 1]
            if (top.level < level) {
                const lastLi = top.ol.lastElementChild
                const ol = document.createElement('ol')
                    ; (lastLi || top.ol).appendChild(ol)
                top = { level, ol }; stack.push(top)
            }
            const depth = stack.length - 1
            counters[depth]++; for (let i = depth + 1; i < 3; i++) counters[i] = 0
            const num = counters.slice(0, depth + 1).join('.')
            const li = document.createElement('li')
            li.innerHTML = '<a href="#' + h.id + '"><span class="toc-num">' + num + '</span><span class="toc-text"></span></a>'
            li.querySelector('.toc-text').textContent = h.textContent
            top.ol.appendChild(li)
        })
        toc.appendChild(root)
        toc.querySelector('.toc-toggle').addEventListener('click', (e) => {
            const c = toc.classList.toggle('collapsed')
            e.target.textContent = c ? '[show]' : '[hide]'
        })
        return toc
    }

    function apply(root) {
        if (!root || root.querySelector(':scope > .wiki-tabs')) return
        const main = root.querySelector('main')
        if (!main) return
        const info = activeInfo()
        if (!info) return

        const isLog = info.slug === LOG || info.slug.startsWith(LOG + '/')
        const mem = (k, v) => {
            try { return v === undefined ? sessionStorage.getItem(k) : sessionStorage.setItem(k, v) } catch { return null }
        }
        mem(isLog ? 'qof-last-log' : 'qof-last-page', info.slug)
        const pageSlug = isLog ? (mem('qof-last-page') || '/') : info.slug
        const logSlug = isLog ? info.slug : (mem('qof-last-log') || LOG)
        const pageTitle = isLog ? (document.querySelector('.nav-link[data-slug="' + CSS.escape(pageSlug) + '"] .nav-link-text')?.textContent || 'Home') : ''

        const tabs = document.createElement('div')
        tabs.className = 'wiki-tabs'
        tabs.replaceChildren(
            Object.assign(document.createElement('a'), { className: isLog ? '' : 'active', href: pageSlug, textContent: 'Page', title: isLog ? `Back to ${pageTitle}` : '' }),
            Object.assign(document.createElement('a'), { className: isLog ? 'active' : '', href: logSlug, textContent: 'Changelog', title: 'See what changed in each release' }),
            Object.assign(document.createElement('span'), { className: 'spacer' }),
            Object.assign(document.createElement('a'), { className: 'tab-right', href: reportUrl(info), target: '_blank', rel: 'noopener', title: 'Open a GitHub issue prefilled with this page', textContent: 'Report a problem' }),
            Object.assign(document.createElement('a'), { className: 'tab-right', href: 'https://www.curseforge.com/minecraft-bedrock/addons/quality-of-feature', target: '_blank', rel: 'noopener', textContent: 'Download' })
        )

        root.insertBefore(tabs, root.firstChild)
        const h1 = main.querySelector('h1')
        if (h1 && !main.querySelector('.wiki-sitesub')) {
            const sub = document.createElement('div')
            sub.className = 'wiki-sitesub'
            sub.textContent = 'From QoF Wiki, the Quality of Feature documentation'
            h1.after(sub)
        }
        const toc = buildToc(main)
        if (toc) {
            const firstH2 = main.querySelector('h2')
            if (firstH2) firstH2.before(toc)
        }

        if (info) {
            const container = info.item.classList.contains('has-children') || info.item.querySelector(':scope > .nav-children')
                ? info.item : info.parentItem
            if (container) {
                const head = container.querySelector(':scope > .nav-row > .nav-link')
                const links = [...container.querySelectorAll(':scope > .nav-children > .nav-item > .nav-row > .nav-link')]
                if (head && links.length > 1) {
                    const box = document.createElement('div')
                    box.className = 'navbox'
                    const title = document.createElement('div'); title.className = 'navbox-title'
                    const ta = document.createElement('a'); ta.href = head.dataset.slug; ta.textContent = head.textContent.trim()
                    title.appendChild(ta)
                    const list = document.createElement('div'); list.className = 'navbox-list'
                    links.forEach((a, i) => {
                        if (i) { const d = document.createElement('span'); d.className = 'dot'; d.textContent = '\u2022'; list.appendChild(d) }
                        const x = document.createElement('a')
                        x.href = a.dataset.slug; x.textContent = a.textContent.trim()
                        if (a.dataset.slug === info.slug) x.className = 'current'
                        list.appendChild(x)
                    })
                    box.append(title, list)
                    main.appendChild(box)
                }
            }
            if (info.chain.length) {
                const cat = document.createElement('div')
                cat.className = 'catlinks'
                cat.replaceChildren(Object.assign(document.createElement('b'), { textContent: info.chain.length > 1 ? 'Categories:' : 'Category:' }))
                info.chain.forEach((c, i) => {
                    if (i) cat.append(' | ')
                    const a = document.createElement('a'); a.href = c.slug; a.textContent = c.title
                    cat.appendChild(a)
                })
                main.appendChild(cat)
            }
        }
    }

    window.QoFWiki = { apply }
    document.addEventListener('DOMContentLoaded', () => apply(document.getElementById('main-content')))
})()
