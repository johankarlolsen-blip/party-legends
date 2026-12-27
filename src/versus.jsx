import { Fragment, useEffect, useRef } from 'react'
import { hero, nm, names, actName } from './game.js'
import { Face } from './ui.jsx'
import VS3D from './vs3d.jsx'
import { battleSound } from './sound.js'
import { preload } from './hero3d.js'
import './versus.css'

// Battle-slide på storskjermen. Rekkefølge: blits, fargefelt, tittel, kortene glir inn, VS slår ned med sjokkbølge, lyn og gnister.
export const VS_MS = 5200
const HIT = 950

// Lyn mellom kortene og gnister fra midten, tegnet på ett lerret
function Sparks({ colors }) {
  const ref = useRef()
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio, 1.5), still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0, raf = 0, bolts = [], next = 0
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size(); addEventListener('resize', size)
    const pal = [...colors, '#fff1c1', '#ffd36b', '#ffffff'], ps = [], t0 = performance.now()
    const burst = (n, x, y, power) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = power * (.3 + Math.random()); ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 1, decay: .008 + Math.random() * .02, c: pal[Math.floor(Math.random() * pal.length)], w: 1 + Math.random() * 2.5 }) } }
    const ends = () => {
      const l = document.querySelector('.vsside.l .vsface'), r = document.querySelector('.vsside.r .vsface, .vsside.r .vsgroup')
      if (!l || !r) return [W * .3, H * .55, W * .7, H * .55]
      const a = l.getBoundingClientRect(), b = r.getBoundingClientRect(); return [a.right - 6, a.top + a.height * .45, b.left + 6, b.top + b.height * .45]
    }
    const bolt = () => {
      const [x1, y1, x2, y2] = ends(), pts = [[x1, y1]], n = 14
      for (let i = 1; i < n; i++) { const k = i / n; pts.push([x1 + (x2 - x1) * k + (Math.random() - .5) * 18, y1 + (y2 - y1) * k + (Math.random() - .5) * 70 * Math.sin(k * Math.PI)]) }
      pts.push([x2, y2]); return pts
    }
    let hit = false
    const frame = now => {
      raf = requestAnimationFrame(frame); const t = now - t0
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'
      if (!hit && t > HIT) { hit = true; burst(220, W / 2, H * .55, 14); for (let i = 0; i < 2; i++) bolts.push({ pts: bolt(), life: 1 }) }
      if (hit && t < VS_MS - 600) {
        if (now > next) { bolts.push({ pts: bolt(), life: 1 }); next = now + 70 + Math.random() * 160 }
        if (Math.random() < .35) burst(2, W / 2 + (Math.random() - .5) * 120, H * .55, 4)
        if (Math.random() < .5) ps.push({ x: Math.random() * W, y: H + 10, vx: (Math.random() - .5) * .6, vy: -2 - Math.random() * 3, life: 1, decay: .006, c: pal[Math.floor(Math.random() * pal.length)], w: 1 + Math.random() * 2 })
      }
      bolts = bolts.filter(b => (b.life -= .12) > 0)
      for (const b of bolts) {
        for (const [w, a, col] of [[14, .12, colors[0]], [6, .35, colors[1] || colors[0]], [2, .95, '#ffffff']]) {
          g.strokeStyle = col; g.globalAlpha = a * b.life; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); b.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke()
        }
      }
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.vy += .12; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.life -= p.decay
        if (p.life <= 0) { ps.splice(i, 1); continue }
        g.globalAlpha = p.life; g.strokeStyle = p.c; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5); g.stroke()
      }
      g.globalAlpha = 1
    }
    if (!still) raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [])
  return <canvas ref={ref} className="vssparks" aria-hidden="true" />
}

export default function Versus({ s, id, done }) {
  const it = s.arena.find(a => a.id === id), ref = useRef(done); ref.current = done
  useEffect(() => { const t = setTimeout(() => ref.current(), VS_MS), quiet = battleSound(HIT / 1000, VS_MS / 1000); return () => { clearTimeout(t); quiet?.() } }, [])
  useEffect(() => { if (!it) ref.current() }, [!it])
  // Følger det en 3D-kamp, hentes figurene mens sliden står, så kampen starter uten å vente
  useEffect(() => { if (it && (it.power || it.players.length === 2)) preload(it.power ? [it.by, ...it.players] : it.players) }, [])
  if (!it) return null
  const by = hero(s, it.by), power = !!it.power, ps = it.players.map(p => hero(s, p)), duel = power || ps.length === 2
  const left = power ? by : ps[0], right = power ? ps : [ps[1]]
  const a = left.color, b = right[0]?.color || '#c8102e'
  const P = (h, i, cls = '') => <span key={h.id} className={'vsp ' + cls} style={{ '--c': h.color, '--i': i }}><span className="vsface"><Face h={h} /></span><b>{nm(s, h.id)}</b>{h.player && <small>{h.player}</small>}</span>
  return <div className={'vs' + (duel ? ' duel' : ' crowd')} style={{ '--a': a, '--b': b, '--pa': `url(/heroes/${left.id}-poster.jpg)`, '--pb': `url(/heroes/${(right[0] || left).id}-poster.jpg)` }} role="dialog" aria-modal="true" aria-label={`Battle: ${actName(s, it.type)}`}>
    <div className="vsbg"><i className="vsl" /><i className="vsr" /></div><div className="vsrays" /><div className="vslines" />
    <Sparks colors={[a, b]} />
    <div className="vsin">
      <p className="vskick">{power ? (it.power === actName(s, it.type) ? `${nm(s, it.by)} utfordrer` : `${nm(s, it.by)} bruker ${it.power}`) : 'Battle'}</p>
      <h2>{actName(s, it.type)}</h2>
      {duel ? <div className="vsrow">
        <span className="vsside l">{P(left, 0, 'big')}</span>
        <span className="vsmid"><i className="vsflare" /><i className="vscore" /><i className="vsring" /><i className="vsring two" /><VS3D a={a} b={b} delay={HIT - 320} /></span>
        <span className="vsside r">{right.length === 1 ? P(right[0], 1, 'big') : <span className={'vsgroup n' + Math.min(right.length, 4)}>{right.map((h, i) => P(h, i + 1, right.length <= 3 ? 'mid' : ''))}</span>}</span>
      </div> : <div className="vsrow">{ps.map((h, i) => <Fragment key={h.id}>{P(h, i)}</Fragment>)}</div>}
      <p className="vsnote">{power ? `${names(s, it.players)} er valgt` : 'Spill på mobilen deres'}</p>
    </div>
    <div className="vsflash" />
  </div>
}
