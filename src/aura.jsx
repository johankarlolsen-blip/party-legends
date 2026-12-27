import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// Kraften lever rundt kortet når helten er klar, i samme stil som plakatene:
// lyn for KI-Master, Ignition og Chaos King, klokkeringer for Planmaster, kort og terninger for Wild Card,
// spøkelsesrøyk for Escapist og gylne flammer for Revenant.
export const KIND = {
  ki: { type: 'bolt', core: '#f1dcff', glow: '#a64dff' },
  ign: { type: 'bolt', core: '#fff3b0', glow: '#ff7a1a' },
  chaos: { type: 'bolt', core: '#e4ffd8', glow: '#39ff4a' },
  plan: { type: 'clock', core: '#fff1c1', glow: '#f5b42a' },
  wild: { type: 'cards', core: '#fff1c1', glow: '#f5c451' },
  esc: { type: 'smoke', core: '#e6d6ff', glow: '#9a6bff' },
  rev: { type: 'phoenix', core: '#fff4c8', glow: '#ffb31a' },
}
const R = Math.random, ROMAN = ['XII', 'III', 'VI', 'IX'], SUITS = ['♠', '♥', '♦', '♣', '⚃', '⚄', 'A']

// Et punkt på kanten av kortet, med retning utover
function edge(r) {
  const p = R() * 2 * (r.width + r.height)
  if (p < r.width) return [r.left + p, r.top, 0, -1]
  if (p < r.width + r.height) return [r.right, r.top + p - r.width, 1, 0]
  if (p < 2 * r.width + r.height) return [r.right - (p - r.width - r.height), r.bottom, 0, 1]
  return [r.left, r.bottom - (p - 2 * r.width - r.height), -1, 0]
}
function bolt(g, x, y, dx, dy, len, k) {
  const pts = [[x, y]], n = 7, ang = Math.atan2(dy, dx) + (R() - .5) * 1.6
  for (let i = 1; i <= n; i++) { const d = len * i / n; pts.push([x + Math.cos(ang) * d + (R() - .5) * 16, y + Math.sin(ang) * d + (R() - .5) * 16]) }
  for (const [w, a, c] of [[9, .18, k.glow], [4, .5, k.glow], [1.6, 1, k.core]]) { g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke() }
  // Gren
  if (R() < .5) { const [bx, by] = pts[3]; g.globalAlpha = .7; g.lineWidth = 1; g.strokeStyle = k.core; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (R() - .5) * 40, by + (R() - .5) * 40); g.stroke() }
}

export default function Auras() {
  const ref = useRef()
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio, 1.5)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let W = 0, H = 0, raf = 0
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size(); addEventListener('resize', size)
    const parts = [], live = new Map()   // live: lyn som blinker noen bilder
    // Snø som daler stille over storskjermen (Christmas Edition). x/y: plassen som del av skjermen, v: farten nedover, s: størrelsen, p: hvor den er i svaiingen
    const snow = Array.from({ length: 46 }, () => ({ x: R(), y: R(), v: .03 + R() * .05, s: .8 + R() * 1.7, p: R() * 9 })); let last = 0
    const frame = now => {
      raf = requestAnimationFrame(frame); if (document.hidden || document.querySelector('.assemble,.fight3d,.qrscreen')) return
      const t = now / 1000
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round'
      for (const el of document.querySelectorAll('.hcard.up[data-hero]')) {
        const id = el.dataset.hero, k = KIND[id]; if (!k) continue
        const r = el.getBoundingClientRect(); if (!r.width) continue
        const pic = el.querySelector('.hpic')?.getBoundingClientRect() || r
        // Effekten holder seg til bildet: litt ut på sidene og over, aldri ned i svakhetsteksten eller inn på nabokortet
        const B = [pic.left - 10, pic.top - 50, pic.right + 10, pic.bottom]
        g.save(); g.beginPath(); g.rect(B[0], B[1], B[2] - B[0], B[3] - B[1]); g.clip()
        if (k.type === 'bolt') {
          // Nye lyn med ujevne mellomrom, hvert blinker i noen bilder
          let l = live.get(id) || []; if (R() < .16) l.push({ e: edge(pic), len: 26 + R() * 46, life: 3 + Math.floor(R() * 3), seed: R() })
          l = l.filter(b => b.life-- > 0); live.set(id, l)
          for (const b of l) bolt(g, b.e[0], b.e[1], b.e[2], b.e[3], b.len, k)
          // Glødende kant som pulserer
          g.globalAlpha = .25 + .15 * Math.sin(t * 6 + r.left); g.strokeStyle = k.glow; g.lineWidth = 3; g.strokeRect(pic.left + 1, pic.top + 1, pic.width - 2, pic.height - 2)
        } else if (k.type === 'clock') {
          const cx = pic.left + pic.width / 2, cy = pic.top + pic.height * .62, rx = pic.width * .5, ry = pic.width * .17
          for (const [s, dir, a] of [[1, 1, .9], [.78, -1.4, .6]]) {
            g.save(); g.translate(cx, cy); g.rotate(-.18 * dir)
            g.globalAlpha = a * .55; g.strokeStyle = k.glow; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, rx * s, ry * s, 0, 0, Math.PI * 2); g.stroke()
            g.globalAlpha = a; g.strokeStyle = k.core; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 0, rx * s, ry * s, 0, 0, Math.PI * 2); g.stroke()
            g.fillStyle = k.core; g.font = `700 ${Math.max(9, pic.width * .06)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
            for (let i = 0; i < 12; i++) { const a2 = t * .5 * dir + i * Math.PI / 6, x = Math.cos(a2) * rx * s, y = Math.sin(a2) * ry * s; g.globalAlpha = a * (.35 + .65 * (Math.sin(a2) + 1) / 2); i % 3 ? g.fillRect(x - 1, y - 1, 2, 2) : g.fillText(ROMAN[i / 3], x, y) }
            g.restore()
          }
          if (R() < .3) parts.push({ b: B, x: cx + (R() - .5) * rx * 2, y: cy + (R() - .5) * ry * 2, vx: (R() - .5) * .3, vy: -.4 - R() * .5, life: 1, d: .015, c: k.core, s: 1.5, kind: 'dot' })
        } else if (k.type === 'cards') {
          if (R() < .07) { const e = edge(pic); parts.push({ b: B, x: e[0], y: e[1], vx: e[2] * .4 + (R() - .5) * .6, vy: -.5 - R() * .6, rot: R() * 6, vr: (R() - .5) * .05, life: 1, d: .006, c: k.core, s: 12 + R() * 10, kind: 'card', g: SUITS[Math.floor(R() * SUITS.length)] }) }
          if (R() < .25) parts.push({ b: B, x: pic.left + R() * pic.width, y: pic.bottom, vx: (R() - .5) * .4, vy: -1 - R(), life: 1, d: .012, c: k.glow, s: 1.8, kind: 'dot' })
        } else if (k.type === 'smoke') {
          // Spøkelsesrøyk: bølgende tråder langs høyre kant
          for (let j = 0; j < 5; j++) {
            const x0 = pic.right - pic.width * (.05 + j * .07), ph = t * (.8 + j * .15) + j * 1.7
            g.globalAlpha = .18 + .08 * Math.sin(ph); g.strokeStyle = j % 2 ? k.core : k.glow; g.lineWidth = 1.2 + j * .4; g.beginPath()
            for (let y = pic.bottom; y > pic.top; y -= 8) { const q = (pic.bottom - y) / pic.height; const x = x0 + Math.sin(q * 6 + ph) * pic.width * .08 * (1 + q); y === pic.bottom ? g.moveTo(x, y) : g.lineTo(x, y) }
            g.stroke()
          }
          g.globalAlpha = .12 + .06 * Math.sin(t * 2); g.fillStyle = k.glow; g.fillRect(pic.left, pic.top, pic.width, pic.height)
        } else if (k.type === 'phoenix') {
          // Flammetunger langs toppen og gnister som stiger
          for (let i = 0; i < 3; i++) if (R() < .9) parts.push({ b: B, x: pic.left + R() * pic.width, y: pic.bottom - R() * pic.height * .3, vx: (R() - .5) * .5, vy: -1.2 - R() * 1.8, life: 1, d: .012 + R() * .01, c: R() < .5 ? k.core : k.glow, s: 1.2 + R() * 2.2, kind: 'spark' })
          const gr = g.createLinearGradient(0, pic.bottom, 0, pic.top); gr.addColorStop(0, k.glow + '55'); gr.addColorStop(.5, k.glow + '00')
          g.globalAlpha = .6 + .3 * Math.sin(t * 3); g.fillStyle = gr; g.fillRect(pic.left, pic.top, pic.width, pic.height)
        }
        g.restore()
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.x += p.vx; p.y += p.vy; p.life -= p.d; if (p.rot != null) p.rot += p.vr
        if (p.life <= 0 || (p.b && (p.x < p.b[0] || p.x > p.b[2] || p.y < p.b[1] || p.y > p.b[3]))) { parts.splice(i, 1); continue }
        g.globalAlpha = Math.min(1, p.life * 1.5)
        if (p.kind === 'card') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = '#fffdf2'; g.globalAlpha *= .85; g.fillRect(-p.s * .36, -p.s / 2, p.s * .72, p.s); g.fillStyle = /[♥♦]/.test(p.g) ? '#d0122e' : '#111'; g.font = `700 ${p.s * .6}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.g, 0, 1); g.restore() }
        else if (p.kind === 'spark') { g.strokeStyle = p.c; g.lineWidth = p.s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); g.stroke() }
        else { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s, 0, Math.PI * 2); g.fill() }
      }
      if (parts.length > 900) parts.splice(0, parts.length - 900)
      const dt = Math.min(.05, (now - last) / 1000); last = now; g.fillStyle = '#eef2ff'
      for (const o of snow) { o.y += o.v * dt; if (o.y > 1.02) { o.y = -.02; o.x = R() } g.globalAlpha = .16 + o.s * .14; g.beginPath(); g.arc((o.x + Math.sin(t * .45 + o.p) * .012) * W, o.y * H, o.s, 0, Math.PI * 2); g.fill() }
      g.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [])
  // Lerretet legges rett i <body>, utenfor zoomen på storskjermen, så effektene treffer kortene
  return createPortal(<canvas ref={ref} className="auras" aria-hidden="true" />, document.body)
}
