import { useSyncExternalStore } from 'react'

// Lyd på storskjermen. Nettleseren slipper ikke lyd ut før noen har trykket på siden,
// så første trykk (også på Fullskjerm) låser opp. Lydene er fra Mixkit (gratis lisens), i public/sfx.
// Kampmusikken i kamp.mp3 er «Battle Theme A» fra OpenGameArt (CC0), klippet så smellene i fight3d.jsx treffer slaget (146 i minuttet).
const NAMES = ['whoosh-in', 'riser', 'impact', 'metal-hit', 'title-hit', 'crackle', 'sparks', 'lightning', 'whoosh-out', 'alarm', 'intro', 'kamp', 'steg', 'opp', ...['ki', 'plan', 'ign', 'chaos', 'wild', 'esc', 'rev'].flatMap(h => ['land', 'lad', 'skudd', 'treff', 'fall', 'aura'].map(k => k + '-' + h))]
let ctx = null, out = null, ready = false, loaded = false, busy = 0
const buf = {}, peak = {}, subs = new Set()
const emit = () => subs.forEach(f => f())

async function load() {
  await Promise.all(NAMES.map(async n => {
    if (buf[n]) return
    try {
      const b = await ctx.decodeAudioData(await (await fetch(`/sfx/${n}.mp3`)).arrayBuffer())
      // Finn toppen i lyden, så smellet kan treffe på riktig bilde
      const d = b.getChannelData(0); let m = 0, at = 0
      for (let i = 0; i < d.length; i += 4) { const v = Math.abs(d[i]); if (v > m) { m = v; at = i } }
      buf[n] = b; peak[n] = at / b.sampleRate
    } catch { /* en lyd som mangler skal ikke stoppe resten */ }
  }))
}

function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .25
    out = ctx.createGain(); out.gain.value = .9; out.connect(comp); comp.connect(ctx.destination)
    load().then(() => { loaded = true; emit() })
  }
  ctx.resume().then(() => { if (!ready && ctx.state === 'running') { ready = true; emit() } })
}

// Kalles én gang når siden er storskjerm
export function armSound() {
  const go = () => unlock()
  for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, go, { capture: true, passive: true })
}

// Innfris når lyden er åpnet og alle lydene er lastet. Uten støtte for lyd med en gang.
export const soundReady = () => new Promise(done => {
  if (!(window.AudioContext || window.webkitAudioContext)) return done()
  const f = () => { if (ready && loaded) { subs.delete(f); done() } }
  subs.add(f); f()
})

export const useSoundReady = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => ready)

// Spill en lyd: `at` er sekunder fra start. Med `hit` havner lydens topp nøyaktig på `at`.
function play(bus, t0, n, at, { gain = 1, pan = 0, rate = 1, hit = false } = {}) {
  const b = buf[n]; if (!b) return
  let when = t0 + at, off = 0
  if (hit) { when -= peak[n] / rate; if (when < t0) { off = (t0 - when) * rate; when = t0 } }
  const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate
  const g = ctx.createGain()
  if (off) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + .04) } else g.gain.value = gain
  const p = ctx.createStereoPanner(); p.pan.value = pan
  s.connect(g); g.connect(p); p.connect(bus); s.start(when, off)
}

// Lydsporet til battle-sliden. hit = sekundet VS-en slår ned, len = hvor lenge sliden står.
export function battleSound(hit, len) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  bus.gain.setValueAtTime(1, t0 + len - .7); bus.gain.linearRampToValueAtTime(0, t0 + len + .6)
  play(bus, t0, 'whoosh-in', 0, { gain: .8 })
  play(bus, t0, 'title-hit', .42, { gain: .55, hit: true })
  play(bus, t0, 'whoosh-in', .45, { gain: .5, pan: -.7, rate: 1.15 })
  play(bus, t0, 'whoosh-in', .55, { gain: .5, pan: .7, rate: 1.05 })
  play(bus, t0, 'riser', hit, { gain: .7, hit: true })
  // Treffet: dypt smell, metall og et lynnedslag oppå hverandre
  play(bus, t0, 'impact', hit, { gain: 1, hit: true })
  play(bus, t0, 'metal-hit', hit, { gain: .65, hit: true })
  play(bus, t0, 'lightning', hit + .04, { gain: .5, hit: true })
  play(bus, t0, 'sparks', hit + .25, { gain: .35 })
  // Lynene mellom kortene knitrer fra side til side
  for (let at = hit + .7; at < len - 1; at += .45 + Math.random() * .6) play(bus, t0, 'crackle', at, { gain: .22 + Math.random() * .15, pan: Math.random() * 1.4 - .7, rate: .85 + Math.random() * .4 })
  play(bus, t0, 'whoosh-out', len - .65, { gain: .6 })
  return () => { const n = ctx.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n); bus.gain.linearRampToValueAtTime(0, n + .25) }
}

// Svakhet slår inn: dyp tromme, en elektrisk kortslutning og alarm som når noen bryter seg inn i basen.
// Kommer den samtidig med en battle-slide, venter den til sliden er ferdig.
export function weakSound() {
  if (!ready || !ctx) return
  // Vent et øyeblikk, så en battle-slide som starter i samme øyeblikk rekker å melde seg først
  setTimeout(weakNow, 60)
}
function weakNow() {
  const t0 = Math.max(ctx.currentTime + .03, busy + .2), bus = ctx.createGain(); bus.connect(out)
  bus.gain.setValueAtTime(1, t0 + 3.2); bus.gain.linearRampToValueAtTime(0, t0 + 4.4)
  play(bus, t0, 'title-hit', .05, { gain: .7, rate: .78, hit: true })
  play(bus, t0, 'crackle', .1, { gain: .3, pan: -.3, rate: .7 })
  play(bus, t0, 'alarm', .12, { gain: .75 })
}

// Lydsporet til introen: musikken bærer, og hver helt har sin egen lyd (laget i kode) som ligger under den.
// Musikken er public/sfx/intro.mp3: hele klippet spilt én gang. Orkesteret slår inn på femte landing, og siste akkord faller på tittelen.
export function assembleSound(ids, hits, title, len) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  const song = !!buf.intro, k = song ? .3 : .8
  play(bus, t0, 'intro', 0, { gain: .85 })
  hits.forEach((at, i) => play(bus, t0, 'land-' + ids[i], at - .02, { gain: k, pan: Math.sin(i * 2.4) * .35 }))
  play(bus, t0, 'title-hit', title, { gain: song ? .25 : .8, hit: true })
  return () => { const n = ctx.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n); bus.gain.linearRampToValueAtTime(0, n + .25) }
}

// Lydsporet til 3D-kampen. Hver helt har fire egne lyder: lad (slutter idet skuddet går), skudd, treff og fall.
// FALL_AT: når fallyden starter etter treffet, tilpasset bevegelsen i fight3d.jsx
const FALL_AT = { ki: 1.2, plan: .7, ign: .42, chaos: .03, wild: .3, esc: .33, rev: .5 }
// RUN_AT: når han løper tilbake på plass, samme tall som run i fight3d.jsx. Escapist dukker opp der han sto og løper ikke.
const RUN_AT = { ki: 1.93, plan: 1.93, ign: 1.12, chaos: 1.9, wild: 1.9, rev: 2.05 }
export function fightSound({ a, b, c, fly, from, to, len }) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  bus.gain.value = .8; bus.gain.setValueAtTime(.8, t0 + len - .8); bus.gain.linearRampToValueAtTime(0, t0 + len)
  const lad = .9
  const shot = (id, at, pan, k = 1, rate = 1) => {
    play(bus, t0, 'lad-' + id, at - lad / rate, { gain: .55 * k, pan, rate })
    play(bus, t0, 'skudd-' + id, at, { gain: .8 * k, pan: pan * .5, rate })
    play(bus, t0, 'treff-' + id, at + fly - .01, { gain: 1.1 * k, pan: rate < 1 ? 0 : -pan, rate })
  }
  // Kastes bakover med et sus, faller, reiser seg og løper tilbake
  const fall = (id, at, pan, k = 1) => {
    play(bus, t0, 'whoosh-out', at + .22, { gain: .35 * k, pan, hit: true })
    play(bus, t0, 'fall-' + id, at + (FALL_AT[id] || 0), { gain: .8 * k, pan })
    if (!RUN_AT[id]) return
    play(bus, t0, 'opp', at + RUN_AT[id] - .65, { gain: .7 * k, pan })
    play(bus, t0, 'steg', at + RUN_AT[id], { gain: .9 * k, pan: pan * .6 })
  }
  // Kraften rundt heltene høres mens de står og måler hverandre
  const aura = (id, at, pan, k = 1) => play(bus, t0, 'aura-' + id, at, { gain: .8 * k, pan })
  const n = 1 / Math.sqrt(to.length)
  play(bus, t0, 'kamp', 0, { gain: .8 })
  for (const at of [0, a + fly + 1.5, b + fly + 1.4, c + fly + 1.2]) { aura(from, at, -.5); to.forEach((id, i) => aura(id, at + .15 * i, .5, n)) }
  shot(from, a, -.4); to.forEach((id, i) => fall(id, a + fly + .14 * i, .4, n))
  to.forEach((id, i) => shot(id, b + .12 * i, .4, n)); fall(from, b + fly, -.4)
  // Det store sammenstøtet: alles krefter på en gang, dypere enn før
  ;[from, ...to].forEach((id, i) => { shot(id, c, i ? .3 : -.3, i ? n : 1, .8); fall(id, c + fly, i ? .5 : -.5, .7 * (i ? n : 1)) })
  play(bus, t0, 'title-hit', c + fly + .02, { gain: .4, hit: true })
  return () => { const m = ctx.currentTime; bus.gain.cancelScheduledValues(m); bus.gain.setValueAtTime(bus.gain.value, m); bus.gain.linearRampToValueAtTime(0, m + .25) }
}
