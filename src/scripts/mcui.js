// Minecraft-wiki style recipe boxes: hover tooltip, cycling tag slots, sprite fallback
(function () {
    const IMG = 'https://minecraft.wiki/images/Invicon_'
    const WIKI = 'https://minecraft.wiki/w/'
    const NOLINK = /^(Poplar|Cinnabar|Sulfur|Shelf Mushroom|Cushion|Wool Slab|Wool Stairs|Concrete Slab|\w+ (Wool|Concrete) (Slab|Stairs))\b|Poplar|Cinnabar|Sulfur/
    const us = n => n.trim().replace(/ /g, '_')
    const icon = n => IMG + us(n) + '.png'

    const tip = document.createElement('div')
    tip.id = 'mcui-tip'
    tip.setAttribute('role', 'tooltip')
    tip.hidden = true
    const mount = () => document.body.appendChild(tip)
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount)

    const slotOf = e => e.target.closest && e.target.closest('.invslot-item[data-name]')

    // Minecraft colour codes (&7 etc.), as used by the wiki's minetip
    const COLORS = { 0: '#000', 1: '#0000aa', 2: '#00aa00', 3: '#00aaaa', 4: '#aa0000', 5: '#aa00aa', 6: '#ffaa00', 7: '#aaa', 8: '#555', 9: '#5555ff', a: '#55ff55', b: '#55ffff', c: '#ff5555', d: '#ff55ff', e: '#ffff55', f: '#fff' }
    function line(text, base) {
        const row = document.createElement('span')
        row.style.display = 'block'
        let color = base
        text.split(/&([0-9a-fr])/).forEach((part, i) => {
            if (i % 2) { color = part === 'r' ? base : COLORS[part]; return }
            if (!part) return
            const s = document.createElement('span')
            s.textContent = part
            if (color) s.style.color = color
            row.appendChild(s)
        })
        return row
    }
    function show(el, x, y) {
        const d = el.dataset
        tip.replaceChildren(line(d.minetipTitle || d.name, '#fff'))
        if (d.minetipText) d.minetipText.split(/<br\s*\/?>|\n/i).forEach(t => tip.appendChild(line(t, '#aaa')))
        if (d.tag) tip.appendChild(line('&7' + d.tag, '#aaa'))
        tip.hidden = false
        move(x, y)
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
    const hide = () => { tip.hidden = true }

    document.addEventListener('mouseover', e => { const s = slotOf(e); if (s) show(s, e.clientX, e.clientY) })
    document.addEventListener('mousemove', e => { if (!tip.hidden && slotOf(e)) move(e.clientX, e.clientY) })
    document.addEventListener('mouseout', e => { if (slotOf(e)) hide() })
    document.addEventListener('scroll', hide, { passive: true })
    // touch: tap a slot to peek at the name
    document.addEventListener('touchstart', e => {
        const s = slotOf(e)
        if (!s) return hide()
        const t = e.touches[0]
        show(s, t.clientX, t.clientY)
        clearTimeout(show.t); show.t = setTimeout(hide, 1800)
    }, { passive: true })

    // sprite failed to load: try fallback sprite once, then draw a coloured tile
    document.addEventListener('error', e => {
        const img = e.target
        if (!(img instanceof HTMLImageElement) || !img.closest('.mcui, .mcitem')) return
        const host = img.closest('[data-fb]')
        if (host && !img.dataset.fbTried) {
            img.dataset.fbTried = '1'
            img.src = icon(host.dataset.fb)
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

    // tag slots (data-names="A|B|C") rotate through their items once a second
    let step = 0
    function setSlot(el, name) {
        el.dataset.name = name
        const a = el.querySelector('.mcu-ico')
        if (!a) return
        const img = document.createElement('img')
        img.src = icon(name)
        img.alt = name
        img.width = img.height = 32
        a.replaceChildren(img)
        if (NOLINK.test(name)) a.removeAttribute('href'); else a.href = WIKI + us(name)
    }
    function tick() {
        step++
        document.querySelectorAll('.mcui').forEach(ui => {
            if (ui.matches(':hover')) return
            ui.querySelectorAll('.invslot-item[data-names]').forEach(el => {
                const list = el._names || (el._names = el.dataset.names.split('|'))
                const name = list[step % list.length]
                if (name !== el.dataset.name) setSlot(el, name)
            })
        })
    }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(tick, 1000)
})()
