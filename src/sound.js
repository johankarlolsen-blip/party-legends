import { useSyncExternalStore } from 'react'

// Lyd på storskjermen. Nettleseren slipper ikke lyd ut før noen har trykket på siden,
// så første trykk (også på Fullskjerm) låser opp. Lydene er fra Mixkit (gratis lisens), i public/sfx.
// Kampmusikken i kamp.mp3 er «Battle Theme A» fra OpenGameArt (CC0), klippet så smellene i fight3d.jsx treffer slaget (146 i minuttet).
const NAMES = ['whoosh-in', 'riser', 'impact', 'metal-hit', 'title-hit', 'crackle', 'sparks', 'lightning', 'whoosh-out', 'alarm', 'intro', 'kamp', 'steg', 'opp', ...['ki', 'plan', 'ign', 'chaos', 'wild', 'esc', 'rev'].flatMap(h => ['land', 'lad', 'skudd', 'treff', 'fall', 'aura'].map(k => k + '-' + h))]
let ctx = null, out = null, ready = false, busy = 0, alarm = 0
const buf = {}, peak = {}, subs = new Set(), files = {}, made = {}
const emit = () => subs.forEach(f => f())

// Filene hentes med en gang storskjermen åpnes, før noen har trykket. Svikter en henting, prøves den én gang til
const grab = n => files[n] ||= fetch(`/sfx/${n}.mp3`).then(x => x.ok ? x.arrayBuffer() : null).catch(() => null)
// Hver lyd pakkes ut for seg når lyden er låst opp, så en scene bare venter på sine egne
const make = n => made[n] ||= (async () => {
  let raw = await grab(n)
  if (!raw) { files[n] = null; raw = await grab(n) }
  if (!raw) return
  try {
    const b = await ctx.decodeAudioData(raw)
    // Finn toppen i lyden, så smellet kan treffe på riktig bilde
    const d = b.getChannelData(0); let m = 0, at = 0
    for (let i = 0; i < d.length; i += 4) { const v = Math.abs(d[i]); if (v > m) { m = v; at = i } }
    buf[n] = b; peak[n] = at / b.sampleRate
  } catch { /* en lyd som mangler skal ikke stoppe resten */ }
})()

function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .25
    // Helt sist en myk sperre: under 0,9 slipper lyden urørt gjennom, over det bøyes toppene av mot 1, så de største smellene aldri klipper hardt
    // i høyttaleren. Formeren tar bare imot verdier mellom -1 og 1, så lyden halveres på vei inn, og kurven er tegnet for det dobbelte
    const lim = ctx.createWaveShaper(), half = ctx.createGain(), N = 4096, bend = new Float32Array(N + 1)
    for (let i = 0; i <= N; i++) { const x = (i / N * 2 - 1) * 2, v = Math.abs(x); bend[i] = Math.sign(x) * (v < .9 ? v : .9 + .1 * Math.tanh((v - .9) / .1)) }
    lim.curve = bend; half.gain.value = .5
    out = ctx.createGain(); out.gain.value = .9; out.connect(comp); comp.connect(half); half.connect(lim); lim.connect(ctx.destination)
    NAMES.forEach(make)
  }
  ctx.resume().then(() => { if (!ready && ctx.state === 'running') { ready = true; emit() } })
}

// Kalles én gang når siden er storskjerm
export function armSound() {
  NAMES.forEach(grab)
  const go = () => unlock()
  for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, go, { capture: true, passive: true })
}

// Innfris når lyden er åpnet og lydene i `names` er klare, men venter aldri lenger enn `max` sekunder på dem etter at lyden er åpnet
// (da starter scenen, og de lydene som mangler er stille). Uten støtte for lyd med en gang.
export const soundReady = (names = NAMES, max = 8) => new Promise(done => {
  if (!(window.AudioContext || window.webkitAudioContext)) return done()
  const f = () => { if (!ready) return; subs.delete(f); Promise.race([Promise.all(names.map(make)), new Promise(r => setTimeout(r, max * 1000))]).then(done) }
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
// Stopper lydsporet til en scene som lukkes før den er ferdig. Er det denne scenen som holder på lyden (end), blir den ledig med en gang
const hush = (bus, end) => () => { const n = ctx.currentTime; if (busy === end) busy = Math.min(busy, n); bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n); bus.gain.linearRampToValueAtTime(0, n + .25) }

export function battleSound(hit, len) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  bus.gain.setValueAtTime(1, t0 + len - .7); bus.gain.linearRampToValueAtTime(0, t0 + len + .6)
  play(bus, t0, 'whoosh-in', 0, { gain: .8 })
  play(bus, t0, 'title-hit', .42, { gain: .55, hit: true })
  play(bus, t0, 'whoosh-in', .45, { gain: .5, pan: -.7, rate: 1.15 })
  play(bus, t0, 'whoosh-in', .55, { gain: .5, pan: .7, rate: 1.05 })
  play(bus, t0, 'riser', hit, { gain: .7, hit: true })
  // Treffet: dypt smell, metall og et lynnedslag oppå hverandre (sammen blir de sterke, så hver er dempet)
  play(bus, t0, 'impact', hit, { gain: .75, hit: true })
  play(bus, t0, 'metal-hit', hit, { gain: .5, hit: true })
  play(bus, t0, 'lightning', hit + .04, { gain: .38, hit: true })
  play(bus, t0, 'sparks', hit + .25, { gain: .35 })
  // Lynene mellom kortene knitrer fra side til side
  for (let at = hit + .7; at < len - 1; at += .45 + Math.random() * .6) play(bus, t0, 'crackle', at, { gain: .22 + Math.random() * .15, pan: Math.random() * 1.4 - .7, rate: .85 + Math.random() * .4 })
  play(bus, t0, 'whoosh-out', len - .65, { gain: .6 })
  return hush(bus, t0 + len)
}

// Svakhet slår inn: dyp tromme, en elektrisk kortslutning og alarm som når noen bryter seg inn i basen.
// Kommer den samtidig med en battle-slide, venter den til sliden og kampen etterpå er helt ferdige.
export function weakSound() {
  if (!ready || !ctx || alarm) return
  // Vent et øyeblikk, så en battle-slide som starter i samme øyeblikk rekker å melde seg først
  alarm = setTimeout(weakNow, 60)
}
function weakNow() {
  // Så lenge en slide, en kamp eller introen står på skjermen, eller lyden deres ennå ikke er ferdig, prøver den igjen litt senere.
  // Kommer det flere svakheter mens den venter, blir det likevel bare én alarm
  if (document.querySelector('.vs,.fight3d,.assemble') || ctx.currentTime < busy + .2) { alarm = setTimeout(weakNow, 250); return }
  alarm = 0
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out)
  bus.gain.setValueAtTime(1, t0 + 3.2); bus.gain.linearRampToValueAtTime(0, t0 + 4.4)
  play(bus, t0, 'title-hit', .05, { gain: .7, rate: .78, hit: true })
  play(bus, t0, 'crackle', .1, { gain: .3, pan: -.3, rate: .7 })
  play(bus, t0, 'alarm', .12, { gain: .75 })
}

// Lydene introen bruker. Den venter på disse før den starter, ikke på alle de andre
export const assembleNames = ids => ['intro', 'title-hit', 'whoosh-in', 'whoosh-out', ...ids.flatMap(id => ['land-' + id, 'aura-' + id])]

// Lydsporet til introen: musikken bærer, og hver helt har sin egen lyd som ligger under den.
// Musikken er public/sfx/intro.mp3: hele klippet spilt én gang. Orkesteret slår inn på femte landing, og siste akkord faller på tittelen.
// LAND: styrken på nedslagene. De siste er sterkere, for da spiller hele orkesteret
const LAND = [.3, .3, .3, .35, .45, .5, .33]
export function assembleSound(ids, hits, title, len) {
  if (!ready || !ctx) return
  const t0 = ctx.currentTime + .03, bus = ctx.createGain(); bus.connect(out); busy = t0 + len
  const song = !!buf.intro
  play(bus, t0, 'intro', 0, { gain: .85 })
  // Sangen har et lite opphold helt først: et sus fører fram til det første nedslaget
  play(bus, t0, 'whoosh-in', hits[0], { gain: .5, hit: true })
  hits.forEach((at, i) => play(bus, t0, 'land-' + ids[i], at - .02, { gain: song ? LAND[i] ?? .35 : .8, pan: Math.sin(i * 2.4) * .35 }))
  play(bus, t0, 'title-hit', title, { gain: song ? .25 : .8, hit: true })
  // Sangen toner ut etter siste akkord. Kraften til alle sju bærer bildet mens de jubler, og et sus fører over til QR-skjermen
  ids.forEach((id, i) => play(bus, t0, 'aura-' + id, title + .5 + i * .08, { gain: .9, pan: Math.sin(i * 2.4) * .5 }))
  play(bus, t0, 'whoosh-out', len - 1.2, { gain: .45 })
  bus.gain.setValueAtTime(1, t0 + len - .9); bus.gain.linearRampToValueAtTime(0, t0 + len)
  return hush(bus, t0 + len)
}

// Lydsporet til 3D-kampen. Hver helt har fire egne lyder: lad (slutter idet skuddet går), skudd, treff og fall.
// when(id, q) kommer fra fight3d.jsx og sier når helten treffer bakken (hit) og når han løper tilbake (run) etter et treff,
// så lyden følger bevegelsen. q: hvor mye fortere det går etter det store smellet.
// THUD: hvor langt ut i fallyden selve dunket kommer (Wild Card snurrer først)
const THUD = { wild: .62 }
export function fightSound({ a, b, c, fly, gap = .12, from, to, len, when = () => ({ hit: .5, run: 0 }), q = 1 }) {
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
  const fall = (id, at, pan, k = 1, q = 1) => {
    const w = when(id, q)
    play(bus, t0, 'whoosh-out', at + .22, { gain: .35 * k, pan, hit: true })
    play(bus, t0, 'fall-' + id, at + Math.max(.03, w.hit - (THUD[id] ?? .045)), { gain: .8 * k, pan })
    if (!w.run) return
    play(bus, t0, 'opp', at + Math.max(.2, w.run - .65), { gain: .7 * k, pan })
    play(bus, t0, 'steg', at + w.run, { gain: .9 * k, pan: pan * .6 })
  }
  // Kraften rundt heltene høres mens de står og måler hverandre
  const aura = (id, at, pan, k = 1) => play(bus, t0, 'aura-' + id, at, { gain: .8 * k, pan })
  const n = 1 / Math.sqrt(to.length)
  play(bus, t0, 'kamp', 0, { gain: .8 })
  for (const at of [0, a + fly + 1.5, b + fly + 1.4, c + fly + 1.2]) { aura(from, at, -.5); to.forEach((id, i) => aura(id, at + .15 * i, .5, n)) }
  shot(from, a, -.4); to.forEach((id, i) => fall(id, a + fly + gap * i, .4, n))
  // Skyter utfordreren på flere, går det ett skudd og ett treff for hver av dem
  to.slice(1).forEach((_, i) => { play(bus, t0, 'skudd-' + from, a + gap * (i + 1), { gain: .7 * n, pan: -.2 }); play(bus, t0, 'treff-' + from, a + fly + gap * (i + 1) - .01, { gain: .9 * n, pan: .4 }) })
  to.forEach((id, i) => shot(id, b + gap * i, .4, n)); fall(from, b + fly, -.4)
  // Det store sammenstøtet: alles krefter på en gang, dypere enn før. Hver lyd er litt dempet, så summen ikke slår i taket
  ;[from, ...to].forEach((id, i) => { shot(id, c, i ? .3 : -.3, .85 * (i ? n : 1), .8); fall(id, c + fly, i ? .5 : -.5, .7 * (i ? n : 1), q) })
  play(bus, t0, 'title-hit', c + fly + .02, { gain: .34, hit: true })
  return hush(bus, t0 + len)
}
