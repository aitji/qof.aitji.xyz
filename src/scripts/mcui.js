(function () {
    const IMG = 'https://minecraft.wiki/images/Invicon_'
    const WIKI = 'https://minecraft.wiki/w/'
    const NOLINK = /^(Poplar|Cinnabar|Sulfur|Shelf Mushroom|Cushion|Wool Slab|Wool Stairs|Concrete Slab|\w+ (Wool|Concrete) (Slab|Stairs))\b|Poplar|Cinnabar|Sulfur/
    const us = n => n.trim().replace(/ /g, '_')
    const ALIAS = {
        'Bamboo Block': ['Block_of_Bamboo', 'Bamboo_Block'],
        'Stripped Bamboo Block': ['Block_of_Stripped_Bamboo', 'Stripped_Bamboo_Block'],
        'Coal Block': ['Block_of_Coal', 'Coal_Block'],
        'Redstone': ['Redstone_Dust', 'Redstone'],
        'Prismarine': ['Prismarine'],
        'Prismarine Slab': ['Prismarine_Slab'],
        'Skull Banner Pattern': ['Skull_Charge_Banner_Pattern', 'Skull_Banner_Pattern', 'Banner_Pattern'],
        'Sulfur Brick': ['Sulfur_Bricks', 'Sulfur_Brick'],
        'Book': ['Enchanted_Book']
    }
    const files = n => ALIAS[n.trim()] || [us(n)]
    const icon = n => IMG + files(n)[0] + '.png'
    const page = n => WIKI + files(n)[0]

    const tip = document.createElement('div')
    tip.id = 'mcui-tip'
    tip.setAttribute('role', 'tooltip')
    tip.hidden = true
    const mount = () => document.body.appendChild(tip)
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount)

    const slotOf = e => e.target.closest && e.target.closest('.invslot-item[data-name]')
    const HEX = {
        0: '000000', 1: '0000aa', 2: '00aa00', 3: '00aaaa', 4: 'aa0000', 5: 'aa00aa', 6: 'ffaa00', 7: 'aaaaaa',
        8: '555555', 9: '5555ff', a: '55ff55', b: '55ffff', c: 'ff5555', d: 'ff55ff', e: 'ffff55', f: 'ffffff'
    }
    const BEDROCK_HEX = {
        g: 'ddd605', h: 'e3d4d1', i: 'cecaca', j: '443a3b', m: '971607', n: 'b4684d',
        p: 'deb12d', q: '47a036', s: '2cbaa8', t: '21497b', u: '9a5cc6', v: 'eb7114'
    }
    const shadowOf = hex => {
        const n = parseInt(hex, 16)
        return '#' + ((n & 0xfcfcfc) >> 2).toString(16).padStart(6, '0')
    }
    const paint = (map, out = {}) => { for (const k in map) out[k] = ['#' + map[k], shadowOf(map[k])]; return out }
    const COLORS = { java: paint(HEX), bedrock: paint(BEDROCK_HEX, paint(HEX)) }
    const RARITY = { common: 'f', uncommon: 'e', rare: 'b', epic: 'd' }
    const FORMAT = { java: 'klmnor', bedrock: 'klor' }
    const CODE = /[§&]([0-9a-vr])/gi
    const edition = el => (el && el.closest('[data-edition]')?.dataset.edition) === 'java' ? 'java' : 'bedrock'
    const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&?@'

    function line(text, base, ed = 'bedrock') {
        const row = document.createElement('span')
        row.style.display = 'block'
        const table = COLORS[ed], fmts = FORMAT[ed]
        let color = base, f = {}
        text = String(text).replace(/\u00a7/g, '&')
        let last = 0, m
        CODE.lastIndex = 0
        const put = chunk => {
            if (!chunk) return
            const s = document.createElement('span')
            s.className = 'mc-t' + (f.l ? ' mc-b' : '') + (f.o ? ' mc-i' : '') + (f.n ? ' mc-u' : '') + (f.m ? ' mc-s' : '') + (f.k ? ' mc-k' : '')
            s.textContent = chunk
            if (f.l) s.dataset.t = chunk
            if (f.k) s.dataset.raw = chunk
            if (color) { s.style.setProperty('--c', color[0]); s.style.setProperty('--s', color[1]) }
            row.appendChild(s)
        }
        while ((m = CODE.exec(text))) {
            const c = m[1].toLowerCase()
            const isFmt = fmts.includes(c)
            if (!isFmt && c !== 'r' && !table[c]) continue
            put(text.slice(last, m.index))
            last = m.index + m[0].length
            if (c === 'r') { color = base; f = {} }
            else if (isFmt) f[c] = true
            else { color = table[c]; if (ed === 'java') f = {} }
        }
        put(text.slice(last))
        return row
    }

    function render(text, base, ed) {
        const frag = document.createDocumentFragment()
        String(text).split(/<br\s*\/?>|\n/i).forEach(t => frag.appendChild(line(t, base, ed)))
        return frag
    }
    const WHITE = COLORS.bedrock.f, GREY = COLORS.bedrock[7]

    function show(el, x, y) {
        const d = el.dataset, ed = edition(el)
        const nameBase = COLORS[ed][RARITY[d.rarity] || 'f']

        tip.replaceChildren(line(d.minetipTitle || d.name, nameBase, ed))
        if (d.minetipText) d.minetipText.split(/<br\s*\/?>|\n/i).forEach(t => tip.appendChild(line(t, GREY, ed)))
        if (d.tag) tip.appendChild(line(d.tag, GREY, ed))
        tip.hidden = false
        move(x, y)
        scramble()
    }

    function move(x, y) {
        const w = tip.offsetWidth, h = tip.offsetHeight
        let l = x + 14, t = y - 34
        if (l + w > innerWidth - 4) l = Math.max(4, x - w - 10)
        if (t < 4) t = y + 18
        if (t + h > innerHeight - 4) t = innerHeight - h - 4
        tip.style.left = l + 'px'
        tip.style.top = t + 'px'
    }
    const hide = () => { tip.hidden = true; clearInterval(kTimer) }

    document.addEventListener('mouseover', e => { const s = slotOf(e); if (s) show(s, e.clientX, e.clientY) })
    document.addEventListener('mousemove', e => { if (!tip.hidden && slotOf(e)) move(e.clientX, e.clientY) })
    document.addEventListener('mouseout', e => { if (slotOf(e)) hide() })
    document.addEventListener('scroll', hide, { passive: true })
    document.addEventListener('touchstart', e => {
        const s = slotOf(e)
        if (!s) return hide()
        const t = e.touches[0]
        show(s, t.clientX, t.clientY)
        clearTimeout(show.t); show.t = setTimeout(hide, 1800)
    }, { passive: true })

    let kTimer = 0
    function scramble() {
        clearInterval(kTimer)
        const els = tip.querySelectorAll('.mc-k')
        if (!els.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return
        kTimer = setInterval(() => {
            if (tip.hidden) return clearInterval(kTimer)
            els.forEach(e => { e.textContent = [...e.dataset.raw].map(c => c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('') })
        }, 60)
    }

    function renderAll(root) {
        (root || document).querySelectorAll('.mctext[data-mc]').forEach(el => {
            el.replaceChildren(render(el.dataset.mc, WHITE, edition(el)))
            el.removeAttribute('data-mc')
        })
    }

    window.QoFMC = { render, line, renderAll, colors: COLORS, shadowOf }
    renderAll()
    new MutationObserver(() => renderAll()).observe(document.body || document.documentElement, { childList: true, subtree: true })

    document.addEventListener('error', e => {
        const img = e.target
        if (!(img instanceof HTMLImageElement) || !img.closest('.mcui, .mcitem')) return
        const host = img.closest('[data-fb]')
        const urls = files(img.alt || '?').map(f => IMG + f + '.png')
        if (host) urls.push(icon(host.dataset.fb))
        const next = urls.indexOf(img.src) + 1
        if (next < urls.length) {
            img.src = urls[next]
            return
        }
        const name = img.alt || '?'
        let h = 0
        for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360
        const words = name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean)
        const tile = document.createElement('span')
        tile.className = 'mcui-missing'
        tile.style.setProperty('--h', h)
        tile.textContent = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase()
        img.replaceWith(tile)
    }, true)

    let step = 0
    const sprites = new Map()
    function preload(name) {
        let rec = sprites.get(name)
        if (!rec) {
            const im = new Image()
            im.decoding = 'async'
            im.src = icon(name)
            rec = { im, ready: (im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no })).then(() => true, () => false) }
            sprites.set(name, rec)
        }
        return rec.ready
    }

    async function setSlot(el, name) {
        el._want = name
        const ok = await preload(name)
        if (el._want !== name) return
        const a = el.querySelector('.mcu-ico')
        if (!a) return
        el.dataset.name = name
        let img = a.querySelector('img')
        if (!img || !ok) {
            img = document.createElement('img')
            img.width = img.height = 32
            img.alt = name
            img.src = icon(name)
            a.replaceChildren(img)
        } else {
            img.alt = name
            img.src = icon(name)
        }
        if (NOLINK.test(name)) a.removeAttribute('href'); else a.href = page(name)
    }

    const seen = new WeakSet()
    const io = 'IntersectionObserver' in window
        ? new IntersectionObserver(es => es.forEach(e => { e.target._vis = e.isIntersecting }), { rootMargin: '120px' })
        : null

    function tick() {
        step++
        document.querySelectorAll('.mcui').forEach(ui => {
            if (io && !seen.has(ui)) { seen.add(ui); ui._vis = false; io.observe(ui) }
            if (io && !ui._vis) return
            const hovered = ui.matches(':hover')
            ui.querySelectorAll('.invslot-item[data-names]:not([data-tag="Any fuel"])').forEach(el => {
                const list = el._names || (el._names = el.dataset.names.split('|'))
                if (!hovered) {
                    const name = list[step % list.length]
                    if (name !== el.dataset.name && name !== el._want) setSlot(el, name)
                }
                preload(list[(step + 1) % list.length])
            })
        })
    }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(tick, 1000)
})()
