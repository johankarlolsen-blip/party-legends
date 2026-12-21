import { useSyncExternalStore } from 'react'

// Lyd på storskjermen. Nettleseren slipper ikke lyd ut før noen har trykket på siden,
// så første trykk (også på Fullskjerm) låser opp. Lydene er fra Mixkit (gratis lisens), i public/sfx.
const NAMES = ['whoosh-in', 'riser', 'impact', 'metal-hit', 'title-hit', 'crackle', 'sparks', 'lightning', 'whoosh-out', 'alarm']
let ctx = null, out = null, ready = false, busy = 0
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
    load()
  }
  ctx.resume().then(() => { if (!ready && ctx.state === 'running') { ready = true; emit() } })
}

// Kalles én gang når siden er storskjerm
export function armSound() {
  const go = () => unlock()
  for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, go, { capture: true, passive: true })
}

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

// Lydsporet til introen: sus når hver helt faller, smell når han lander, og et stort slag når tittelen kommer.
export function assembleSound(hits, title, len) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  play(bus, t0, 'riser', hits[0], { gain: .45, hit: true })
  hits.forEach((at, i) => {
    const pan = Math.sin(i * 2.4) * .6
    play(bus, t0, 'whoosh-in', at - .1, { gain: .55, pan, hit: true })
    play(bus, t0, 'impact', at, { gain: .9, pan, hit: true })
    play(bus, t0, 'metal-hit', at, { gain: .4, pan, hit: true, rate: .9 + i * .03 })
    play(bus, t0, 'sparks', at + .1, { gain: .25, pan })
  })
  play(bus, t0, 'riser', title, { gain: .6, hit: true })
  play(bus, t0, 'title-hit', title, { gain: .9, hit: true })
  play(bus, t0, 'lightning', title + .05, { gain: .4, hit: true })
  play(bus, t0, 'whoosh-out', len - 1, { gain: .5 })
  return () => { const n = ctx.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n); bus.gain.linearRampToValueAtTime(0, n + .25) }
}

// Lydsporet til 3D-kampen: opplading (riser), sus når skuddet flyr, smell når det treffer, og et stort sammenstøt til slutt.
export function fightSound({ a, b, c, fly, bolt, n, len }) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  bus.gain.setValueAtTime(1, t0 + len - .8); bus.gain.linearRampToValueAtTime(0, t0 + len)
  const shot = (at, pan, gain = 1) => {
    play(bus, t0, 'whoosh-in', at + fly * .5, { gain: .5 * gain, pan, hit: true, rate: 1.2 })
    play(bus, t0, 'impact', at + fly, { gain: .75 * gain, pan: -pan, hit: true })
    play(bus, t0, 'sparks', at + fly + .05, { gain: .3 * gain, pan: -pan })
  }
  play(bus, t0, 'riser', a, { gain: .45, hit: true, rate: 1.3 })
  if (bolt) play(bus, t0, 'lightning', a + .1, { gain: .45, pan: -.4 })
  shot(a, -.5)
  for (let i = 0; i < n; i++) shot(b + .12 * i, .5, i ? .6 : 1)
  play(bus, t0, 'riser', c, { gain: .7, hit: true })
  play(bus, t0, 'impact', c + fly, { gain: 1, hit: true })
  play(bus, t0, 'metal-hit', c + fly, { gain: .6, hit: true })
  play(bus, t0, 'title-hit', c + fly + .05, { gain: .8, hit: true })
  play(bus, t0, 'lightning', c + fly + .1, { gain: .5, hit: true })
  for (let at = c + fly + .5; at < len - 1; at += .5 + Math.random() * .5) play(bus, t0, 'crackle', at, { gain: .18, pan: Math.random() * 1.4 - .7 })
  return () => { const m = ctx.currentTime; bus.gain.cancelScheduledValues(m); bus.gain.setValueAtTime(bus.gain.value, m); bus.gain.linearRampToValueAtTime(0, m + .25) }
}
