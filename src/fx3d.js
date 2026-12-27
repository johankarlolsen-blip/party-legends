import { KIND } from './aura.jsx'

// Kreftene i 3D, samme uttrykk som rundt kortene (aura.jsx): grenete lyn, klokkeringer med romertall, kort med farger,
// spøkelsesrøyk og gylne flammer med føniksvinger. Alt som lyser tegnes som bånd og puffer som alltid vender mot kameraet,
// og gløden kommer fra bloom. Bruk: begin(dt, t) → aura/fall/land/shot/hit/clash → end() → render().
const R = Math.random, TAU = Math.PI * 2, rnd = (a, b) => a + R() * (b - a)
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], SUITS = ['♠', '♥', '♦', '♣', 'A', 'K']
const MAXQ = 26000

const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c }
// Tre ruter ved siden av hverandre: myk glød, røykpuff og flammetunge
const atlas = () => canvas(768, 256, g => {
  const blob = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.5, `rgba(255,255,255,${a * .35})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
  g.fillStyle = '#000'; g.fillRect(0, 0, 768, 256); g.globalCompositeOperation = 'lighter'
  blob(128, 128, 124, 1)
  for (let i = 0; i < 46; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 72; blob(384 + Math.cos(a) * d, 128 + Math.sin(a) * d, rnd(18, 46), rnd(.05, .16)) }
  // Flammen holder seg innenfor ruta si, også nederst: ellers får den en rett, avkuttet kant
  for (let i = 0; i < 60; i++) { const q = i / 60; blob(640 + Math.sin(q * 5) * 16 * q + rnd(-1, 1) * 46 * (1 - q), 196 - q * 170, 6 + 36 * (1 - q), .13) }
})
const strip = () => canvas(4, 64, (g, w, h) => { for (let y = 0; y < h; y++) { const d = Math.abs((y + .5) / h * 2 - 1), v = Math.round(255 * Math.exp(-d * d * 5) * (1 - d ** 6)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1) } })
const dial = big => canvas(1024, 1024, g => {
  g.translate(512, 512); g.strokeStyle = g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
  const ring = (r, w, a = 1) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke() }
  ring(496, 5); ring(478, 2, .7); ring(380, 3); g.globalAlpha = 1
  for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * TAU / 60); g.globalAlpha = i % 5 ? .55 : 1; g.fillRect(-2, -476, i % 5 ? 3 : 7, i % 5 ? 14 : 24); g.restore() }
  g.font = '700 74px Georgia,serif'; ROMAN.forEach((n, i) => { g.save(); g.rotate(i * TAU / 12); g.fillText(n, 0, -418); g.restore() })
  if (big) { ring(250, 2, .6); ring(236, 6, .5); for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * TAU / 24); g.globalAlpha = .5; g.fillRect(-9, -262, 18, 22); g.restore() } for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12); g.globalAlpha = .28; g.fillRect(-1, -380, 2, 130); g.restore() } }
})
const cardFace = s => canvas(128, 180, g => {
  g.fillStyle = '#fffdf2'; g.beginPath(); g.roundRect(0, 0, 128, 180, 14); g.fill(); g.strokeStyle = '#c99a2e'; g.lineWidth = 5; g.beginPath(); g.roundRect(5, 5, 118, 170, 10); g.stroke()
  g.fillStyle = /[♥♦]/.test(s) ? '#d0122e' : '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 84px Georgia,serif'; g.fillText(s, 64, 94); g.font = '700 28px Georgia,serif'; g.fillText(s, 22, 26); g.save(); g.translate(106, 154); g.rotate(Math.PI); g.fillText(s, 0, 0); g.restore()
})

export async function createFx(T, { r, scene, cam }) {
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([import('three/examples/jsm/postprocessing/EffectComposer.js'), import('three/examples/jsm/postprocessing/RenderPass.js'), import('three/examples/jsm/postprocessing/UnrealBloomPass.js'), import('three/examples/jsm/postprocessing/OutputPass.js')])
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), junk = []
  const K = Object.fromEntries(Object.entries(KIND).map(([id, k]) => [id, { ...k, id, c: new T.Color(k.core), g: new T.Color(k.glow), d: new T.Color(k.glow).multiply(new T.Color('#c02a10')) }]))
  const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; junk.push(t); return t }

  // Firkanter i én buffer per tekstur
  const batch = map => {
    const pos = new Float32Array(MAXQ * 12), col = new Float32Array(MAXQ * 12), uv = new Float32Array(MAXQ * 8), ix = new Uint32Array(MAXQ * 6)
    for (let i = 0; i < MAXQ; i++) ix.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6)
    const geo = new T.BufferGeometry(), at = (n, a, s) => { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); geo.setAttribute(n, b); return b }
    const bs = [at('position', pos, 3), at('color', col, 3), at('uv', uv, 2)]; geo.setIndex(new T.BufferAttribute(ix, 1))
    // forceSinglePass: lys som legges sammen ser likt ut i én omgang som i to, og koster halvparten
    const mat = new T.MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, forceSinglePass: true })
    const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); junk.push(geo, mat)
    // Er det ingenting å tegne, sendes ingenting til skjermkortet (et tomt område betyr «hele bufferen»)
    return { n: 0, pos, col, uv, flush() { geo.setDrawRange(0, this.n * 6); if (this.n) bs.forEach((b, i) => { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * (i === 2 ? 8 : 12)); b.needsUpdate = true }); this.n = 0 } }
  }
  const lines = batch(tex(strip())), puffs = batch(tex(atlas()))
  const a = V(), b = V(), d = V(), s = V(), view = V(), up = V(), right = V(), q1 = V(), q2 = V()
  const mid = V(), heat = new T.Color()
  // Tones ut helt inntil kameraet. Ellers fyller hundrevis av lag hele bildet, og skjermkortet hakker
  const near = p => Math.min(1, Math.max(0, (p.distanceTo(cam.position) - 1.3) / 1.4))
  // Bånd gjennom punktene; taper: smalner og blekner mot endene (0 = jevnt, 1 = bare slutten, 2 = begge).
  // Vanligvis vender båndet flaten mot kameraet. hub: midten i en ring på bakken. Da står båndet som en skrå krage rundt midten,
  // like bredt hele veien rundt (et bånd som vender mot kameraet, må vri seg to steder i en ring)
  const ribbon = (pts, w, c, k, taper = 1, hub = null) => {
    const n = pts.length - 1; if (n < 1 || k <= .002) return
    let first = true, px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0, pk = 0
    const P = lines.pos, C = lines.col, U = lines.uv, cr = c.r, cg = c.g, cb = c.b, lo = n > 3 ? .002 : .02
    for (let i = 0; i <= n; i++) {
      const p = pts[i], u = i / n, f = taper === 2 ? Math.sin(Math.PI * Math.min(1 - lo, Math.max(lo, u))) ** .6 : taper ? 1 - u * .85 : 1
      if (hub) { s.set(p.x - hub.x, 0, p.z - hub.z).normalize().multiplyScalar(.7); s.y = .7 }
      else { d.subVectors(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]); view.subVectors(cam.position, p); s.crossVectors(d, view).normalize() }
      s.multiplyScalar(w * .5 * (.35 + .65 * f))
      const x1 = p.x + s.x, y1 = p.y + s.y, z1 = p.z + s.z, x2 = p.x - s.x, y2 = p.y - s.y, z2 = p.z - s.z, kk = k * f * near(p)
      if (!first && lines.n < MAXQ && kk + pk > .004) {
        // Rett inn i bufferen: fire hjørner med plass, farge og teksturpunkt
        const o = lines.n++ * 12, v = o / 12 * 8
        P[o] = px; P[o + 1] = py; P[o + 2] = pz; P[o + 3] = qx; P[o + 4] = qy; P[o + 5] = qz; P[o + 6] = x1; P[o + 7] = y1; P[o + 8] = z1; P[o + 9] = x2; P[o + 10] = y2; P[o + 11] = z2
        C[o] = C[o + 3] = cr * pk; C[o + 1] = C[o + 4] = cg * pk; C[o + 2] = C[o + 5] = cb * pk; C[o + 6] = C[o + 9] = cr * kk; C[o + 7] = C[o + 10] = cg * kk; C[o + 8] = C[o + 11] = cb * kk
        U[v] = 0; U[v + 1] = 0; U[v + 2] = 0; U[v + 3] = 1; U[v + 4] = 1; U[v + 5] = 0; U[v + 6] = 1; U[v + 7] = 1
      }
      px = x1; py = y1; pz = z1; qx = x2; qy = y2; qz = z2; pk = kk; first = false
    }
  }
  const puff = (p, size, c, k, tile = 0, rot = 0, tall = 1) => {
    k *= near(p); if (puffs.n >= MAXQ || k <= .002) return
    const co = Math.cos(rot) * size * .5, si = Math.sin(rot) * size * .5, o = puffs.n++ * 12, v = o / 12 * 8, P = puffs.pos, C = puffs.col, U = puffs.uv
    q1.copy(right).multiplyScalar(co).addScaledVector(up, si); q2.copy(up).multiplyScalar(co * tall).addScaledVector(right, -si * tall)
    const u0 = (tile + .01) / 3, u1 = (tile + .99) / 3, cr = c.r * k, cg = c.g * k, cb = c.b * k
    P[o] = p.x - q1.x - q2.x; P[o + 1] = p.y - q1.y - q2.y; P[o + 2] = p.z - q1.z - q2.z; P[o + 3] = p.x + q1.x - q2.x; P[o + 4] = p.y + q1.y - q2.y; P[o + 5] = p.z + q1.z - q2.z
    P[o + 6] = p.x - q1.x + q2.x; P[o + 7] = p.y - q1.y + q2.y; P[o + 8] = p.z - q1.z + q2.z; P[o + 9] = p.x + q1.x + q2.x; P[o + 10] = p.y + q1.y + q2.y; P[o + 11] = p.z + q1.z + q2.z
    for (let i = 0; i < 12; i += 3) { C[o + i] = cr; C[o + i + 1] = cg; C[o + i + 2] = cb }
    U[v] = u0; U[v + 1] = 0; U[v + 2] = u1; U[v + 3] = 0; U[v + 4] = u0; U[v + 5] = 1; U[v + 6] = u1; U[v + 7] = 1
  }

  // Klokkeskiver og kort: gjenbrukte flater, skjules når de ikke brukes i bildet
  const pool = (make, max) => { const l = []; let n = 0; return { get() { if (n >= max) return null; const m = l[n] || (l[n] = make(l.length)); n++; m.visible = true; return m }, end() { for (let i = n; i < l.length; i++) l[i].visible = false; n = 0 } } }
  const plane = new T.PlaneGeometry(1, 1); junk.push(plane)
  const dials = [dial(false), dial(true)].map(tex), dialPool = [0, 1].map(k => pool(() => { const m = new T.Mesh(plane, new T.MeshBasicMaterial({ map: dials[k], transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, forceSinglePass: true })); m.renderOrder = 4; junk.push(m.material); scene.add(m); return m }, 12))
  const dialAt = (big, p, size, c, k, rx, rz, spin) => { const m = dialPool[big ? 1 : 0].get(); if (!m) return; m.position.copy(p); m.rotation.set(rx, 0, rz); m.rotateZ(spin); m.scale.setScalar(size); m.material.color.copy(c).multiplyScalar(k) }
  const cardGeo = new T.PlaneGeometry(.2, .28); junk.push(cardGeo)
  const cardMats = SUITS.map(x => { const m = new T.MeshBasicMaterial({ map: tex(cardFace(x)), transparent: true, alphaTest: .5, side: T.DoubleSide, forceSinglePass: true }); junk.push(m); return m })
  const cards = pool(() => { const m = new T.Mesh(cardGeo, cardMats[0]); scene.add(m); return m }, 170)
  const cardAt = (p, rx, ry, rz, suit, size = 1) => { const m = cards.get(); if (!m) return; m.material = cardMats[suit % SUITS.length]; m.position.copy(p); m.rotation.set(rx, ry, rz); m.scale.setScalar(size) }

  // Lyn: takket linje som får ny form 30 ganger i sekundet, med greiner
  // Midtpunktet flyttes, så midten av hver halvdel, og så videre: store svinger med små takker i, som ekte lyn
  const jag = (p, q, jit, n = 16) => {
    const lv = Math.max(2, Math.min(6, Math.round(Math.log2(n)))), N = 2 ** lv, o = new Array(N + 1); o[0] = V(p.x, p.y, p.z); o[N] = V(q.x, q.y, q.z)
    let amp = p.distanceTo(q) * jit * .55
    for (let st = N; st > 1; st /= 2, amp *= .56) for (let i = 0; i < N; i += st) { const A = o[i], B = o[i + st]; o[i + st / 2] = V((A.x + B.x) / 2 + (R() + R() - 1) * amp, (A.y + B.y) / 2 + (R() + R() - 1) * amp, (A.z + B.z) / 2 + (R() + R() - 1) * amp) }
    return o
  }
  const drawBolt = (pts, w, k, f, taper = 1) => { ribbon(pts, w * 9, k.g, .22 * f, taper); ribbon(pts, w * 3, k.g, 1.5 * f, taper); ribbon(pts, w, k.c, 5 * f, taper) }
  const bolts = [], parts = [], waves = []
  const zap = (p, q, k, w = .02, life = .12, jit = .3, taper = 1) => { if (bolts.length < 90) bolts.push({ p: p.clone(), q: q.clone(), k, w, life, max: life, jit, next: 0, pts: null, br: [], taper }) }
  const add = o => { if (parts.length < 2600) parts.push({ v: V(), life: 1, max: 1, g: 0, drag: 0, s: .03, f: 1, rot: 0, vr: 0, ...o, max: o.life ?? 1 }) }
  const sparks = (p, k, n, speed, o = {}) => { for (let i = 0; i < n; i++) { const an = R() * TAU, e = rnd(-.2, 1.2), v = speed * rnd(.3, 1.2); add({ t: 'spark', p: p.clone(), v: V(Math.cos(an) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(an) * Math.cos(e) * v), c: R() < .4 ? k.c : k.g, s: rnd(.012, .035), g: 7, drag: 1, life: rnd(.4, 1.1), f: 4, ...o }) } }
  const smoke = (p, k, n, o = {}) => { for (let i = 0; i < n; i++) add({ t: 'puff', p: p.clone().add(V(rnd(-.3, .3), rnd(-.1, .3), rnd(-.3, .3))), v: V(rnd(-.5, .5), rnd(.3, 1.2), rnd(-.5, .5)), c: R() < .4 ? k.c : k.g, s: rnd(.5, 1), grow: 1.2, tile: 1, life: rnd(.7, 1.5), f: .28, drag: 1.5, rot: R() * TAU, vr: rnd(-.8, .8), ...o }) }
  // o: egenskaper for alle flammene, eller en funksjon som gir hver flamme sine egne
  const flame = (p, k, n, spread, o = {}) => { const each = typeof o === 'function'; for (let i = 0; i < Math.ceil(n * 1.5); i++) add({ t: 'puff', fire: k, p: p.clone().add(V(rnd(-spread, spread), rnd(0, .1), rnd(-spread, spread))), v: V(rnd(-.15, .15), rnd(.4, 1.3), rnd(-.15, .15)), c: R() < .12 ? k.c : k.g, s: rnd(.2, .5), grow: -.5, tile: 2, tall: rnd(1.4, 2.3), life: rnd(.3, .7), f: .8, rot: rnd(-.25, .25), ...(each ? o() : o) }) }
  // Flammer som slår ut fra et treff i alle retninger og dør fort, i stedet for å bli hengende som en klump i lufta
  const burst = (p, k, n, speed, size) => flame(p, k, n, .12, () => { const an = R() * TAU, e = rnd(-.5, 1.1), v = speed * rnd(.4, 1); return { v: V(Math.cos(an) * Math.cos(e) * v, Math.sin(e) * v + .6, Math.sin(an) * Math.cos(e) * v), drag: 3, s: size * rnd(.6, 1.2), life: rnd(.25, .5), f: .5 } })
  // free: retningen (på bakken) som holdes fri for kort, så de ikke flyr rett i linsa
  const deck = (p, n, speed, o = {}, free) => { for (let i = 0; i < n; i++) { let an = R() * TAU; if (free !== undefined && Math.abs((an - free + Math.PI * 3) % TAU - Math.PI) < .6) an += 1.2 + R(); const v = speed * rnd(.4, 1.1); add({ t: 'card', p: p.clone(), v: V(Math.cos(an) * v, rnd(1.5, 5), Math.sin(an) * v), g: 5, drag: .6, life: rnd(1.1, 2.2), rot: R() * TAU, vr: rnd(-9, 9), suit: Math.floor(R() * 6), size: rnd(.8, 1.3), ...o }) } }
  const wave = (p, k, size, life = .8, f = 1) => waves.push({ p: p.clone().setY(.03), k, size, life, max: life, f })
  const every = (rate, dt) => { const n = rate * dt; return Math.floor(n) + (R() < n % 1 ? 1 : 0) }

  const boost = new Map(); let t = 0, dt = 0
  // Føniksvinger av ild, festet til ryggen: de følger kroppen, ligger foldet mens han er bøyd og slår ut når han reiser seg
  const backs = new Map(), wP = V(), wR = V(), wU = V(0, 1, 0), wN = V(), spin = new Map(); let open = 0, wing = .28
  const wings = (id, p, face, k, f) => {
    const has = backs.get(id)?.userData.back?.(wP, wR, wU), lift = has ? wU.y : 1
    if (!has) { wP.set(p.x, p.y + 1.35, p.z); wR.set(Math.cos(face), 0, -Math.sin(face)); wU.set(0, 1, 0) }
    wU.y += .5; wU.normalize(); wN.crossVectors(wR, wU).normalize(); wR.crossVectors(wU, wN); wP.addScaledVector(wN, -.14)
    const want = Math.min(1, Math.max(0, (lift - .3) / .55)); open += (want - open) * (1 - Math.exp(-dt * 7))
    // Foldet er de svake. Sett fra kanten ligger alle fjærene oppå hverandre og blir en hvit strek, så da dempes de også
    view.subVectors(cam.position, wP).normalize(); const g = f * (.3 + .7 * open) * (.4 + .6 * Math.min(1, Math.abs(wN.dot(view)) * 1.7))
    const flap = Math.sin(t * 5) * .12, size = (.45 + .55 * open) * (.5 + .5 * Math.min(1, f))
    for (const m of [-1, 1]) for (let i = 0; i < 9; i++) {
      const an = (-.35 + i * .17) * (.35 + .65 * open) - (1 - open) * .75 + flap * (.3 + .7 * open), L = (1.75 - Math.abs(i - 5) * .13) * size, pts = []
      for (let j = 0; j <= 9; j++) { const u = j / 9, o = (.03 + .97 * u) * L, h = Math.sin(an) * o + Math.sin(u * Math.PI) * .22 * size + Math.sin(t * 7 + i + u * 5) * .035 * u, w = Math.cos(an) * o * m; pts.push(wP.clone().addScaledVector(wR, w).addScaledVector(wU, h).addScaledVector(wN, -.2 * u)) }
      ribbon(pts, .62 * size, k.g, .3 * g * rnd(.85, 1.1), 2); ribbon(pts, .26 * size, k.g, .55 * g, 2); ribbon(pts, .05, k.c, .5 * g, 2)
      if (R() < 7 * dt * f * open) flame(pts[3 + Math.floor(R() * 6)], k, 1, .05, { f: .5, s: rnd(.25, .45) })
    }
  }

  const DUST = { g: new T.Color('#a79fc4'), c: new T.Color('#e6e0f5') }
  // Én av hver effekt, så alt de tegnes med finnes i scenen (til warm og compile), og etterpå ryddes de bort igjen
  const spawn = () => { fx.begin(.001, 0); const o = V(0, 1, 0), q = V(1, 1, 0); for (const id in K) { fx.aura(id, o); fx.shot(id, o, q, .5); fx.hit(id, o) } for (let i = 0; i < 6; i++) cardAt(o, 0, 0, 0, i); fx.end() }
  const wipe = () => { bolts.length = parts.length = waves.length = 0; boost.clear(); spin.clear() }
  // Bildene et materiale kan bære
  const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']
  const fx = {
    colour: id => K[id].g,
    // Figuren effektene skal feste seg til (vingene sitter på ryggen)
    follow(id, model) { backs.set(id, model) },
    begin(step, now, face = 0) { dt = Math.min(step, .05); t = now; cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); for (const [i, v] of boost) boost.set(i, v * Math.pow(.18, dt)) },
    boost(id, v) { boost.set(id, Math.max(boost.get(id) || 0, v)) },
    // Kraften som lever rundt helten hele tiden. level 1 = rolig, mer ved opplading og landing
    // h: hvor høyt kraften rekker. 1 når han står, mindre når han ligger, så den følger kroppen og ikke blir stående igjen i lufta
    aura(id, p, face = 0, level = 1, h = 1) {
      const k = K[id], L = level + (boost.get(id) || 0), at = (an, y, rr) => V(p.x + Math.cos(an) * rr, p.y + y * h, p.z + Math.sin(an) * rr)
      if (k.type === 'bolt') {
        for (let i = every(13 * L, dt); i > 0; i--) {
          const an = R() * TAU, y = rnd(.1, 1.75), rr = .42 + .06 * L
          if (R() < .62) zap(at(an, y, rr), at(an + rnd(-1.3, 1.3), Math.max(.03, y + rnd(-.7, .7)), rr * rnd(1, 1.5)), k, rnd(.009, .018), rnd(.07, .16), .42)
          else if (R() < .55) zap(at(an, rnd(.6, 1.7), .35), at(an + rnd(-.4, .4), rnd(.4, 2.1), rnd(.7, 1.1)), k, .012, .1, .4)
          else zap(at(an, .06, .25), at(an + rnd(-.5, .5), .03, rnd(.7, 1.5)), k, .013, .13, .35)
        }
        if (id === 'ign') for (let i = every(26 * L, dt); i > 0; i--) add({ t: 'spark', p: at(R() * TAU, rnd(0, .9), rnd(.2, .55)), v: V(rnd(-.3, .3), rnd(.8, 2), rnd(-.3, .3)), c: R() < .4 ? k.c : k.g, s: .018, life: rnd(.5, 1), f: 4 })
        puff(at(0, 1, 0), 2.5, k.g, .07 * L * (1 + .35 * Math.sin(t * 21)))
      } else if (k.type === 'clock') {
        dialAt(false, V(p.x, p.y + .95 * h, p.z), 1.75 + .15 * L, k.g, .75 + .5 * L, -Math.PI / 2 + .3 * h, .18 * h, t * .55); dialAt(false, V(p.x, p.y + 1.25 * h, p.z), 1.35, k.c, .35 + .25 * L, -Math.PI / 2 - .24 * h, -.2 * h, -t * .8)
        dialAt(true, V(p.x, p.y + .035, p.z), 2.3 + .5 * L, k.g, .3 + .3 * L, -Math.PI / 2, 0, -t * .25)
        for (let i = every(16 * L, dt); i > 0; i--) add({ t: 'dot', p: at(R() * TAU, rnd(.3, 1.2), rnd(.5, .9)), v: V(rnd(-.1, .1), rnd(.2, .6), rnd(-.1, .1)), c: k.c, s: rnd(.03, .06), life: rnd(.8, 1.6), f: 2.5 })
      } else if (k.type === 'cards') {
        // Vinkelen samles opp bilde for bilde, så kortene ikke hopper når farten endres. Ni kort går alltid rundt ham;
        // når kraften øker, kommer flere i en ytre ring som går motsatt vei, og de vokser fram ett og ett
        const sp = (spin.get(id) || 0) + dt * (1.1 + .5 * Math.min(2, L - 1)); spin.set(id, sp)
        for (let i = 0; i < 9; i++) { const an = sp + i * TAU / 9, y = Math.max(.25 / h, 1 + Math.sin(t * 1.4 + i * 1.9) * .55); cardAt(at(an, y, .82 + .1 * Math.sin(i * 3 + t)), Math.sin(t * 2 + i) * .5, -an + Math.PI / 2, Math.sin(t + i) * .4, i, 1) }
        for (let i = 0; i < 8; i++) { const sz = Math.min(1, (L - 1) * 4 - i * .5); if (sz < .05) break; const an = -sp * .8 + i * TAU / 8, y = Math.max(.25 / h, 1.1 + Math.sin(t * 1.7 + i * 2.3) * .6); cardAt(at(an, y, 1.15), Math.sin(t * 2.3 + i) * .5, -an + Math.PI / 2, Math.sin(t * 1.2 + i) * .4, i + 3, sz) }
        for (let i = every(24 * L, dt); i > 0; i--) add({ t: 'spark', p: at(R() * TAU, rnd(0, 1.2), rnd(.5, .9)), v: V(rnd(-.15, .15), rnd(.5, 1.3), rnd(-.15, .15)), c: R() < .5 ? k.c : k.g, s: .014, life: rnd(.6, 1.2), f: 3 })
      } else if (k.type === 'smoke') {
        const m = Math.min(L, 1.8)
        // Myke slør som løfter seg fra bakken, hver med sin egen høyde og takt
        for (let j = 0; j < 7; j++) { const a0 = j * 2.4 + t * (.25 + .07 * (j % 3)), q = (t * .32 + j * .37) % 1, y0 = q * 1.5 - .3, len = .7 + .25 * (j % 3), pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, an = a0 + u * 1.3 + Math.sin(u * 5 + t * 1.3 + j * 1.7) * .5; pts.push(at(an, Math.max(.02, y0 + u * len), .45 + .16 * Math.sin(u * 4 + j + t) + u * .15)) } const f = Math.sin(Math.PI * q) * m; ribbon(pts, .42, k.g, .2 * f, 2); ribbon(pts, .16, j % 2 ? k.c : k.g, .16 * f, 2) }
        for (let i = every(24 * L, dt); i > 0; i--) smoke(at(R() * TAU, rnd(0, .9), .45), k, 1, { v: V(rnd(-.15, .15), rnd(.4, 1), rnd(-.15, .15)), s: rnd(.4, .85), grow: .5, f: .24 })
      } else {
        for (let i = every(34 * L, dt); i > 0; i--) add({ t: 'spark', p: at(R() * TAU, rnd(0, .8), rnd(.25, .6)), v: V(rnd(-.4, .4), rnd(1, 2.6), rnd(-.4, .4)), c: R() < .5 ? k.c : k.g, s: rnd(.012, .03), life: rnd(.5, 1.1), f: 4 })
        for (let i = every(20 * L, dt); i > 0; i--) flame(at(R() * TAU, 0, rnd(.35, .55)), k, 1, .04, { f: .45 })
        // Styrken på vingene følger kraften mykt og har et tak, ellers brenner de ut til hvitt i nedslag og jubel
        wing += (.28 + .55 * Math.min(.4, Math.max(0, L - 1)) - wing) * (1 - Math.exp(-dt * 6)); wings(id, p, face, k, wing)
      }
    },
    // På vei ned fra himmelen: kraften trekker en hale etter seg. k går fra 0 til 1
    fall(id, p, k01) {
      const k = K[id], top = V(p.x, p.y + 9, p.z), c = V(p.x, p.y + 1, p.z)
      puff(c, 4, k.g, .5)
      if (k.type === 'bolt') { for (let i = every(70, dt); i > 0; i--) zap(V(p.x + rnd(-.8, .8), p.y + rnd(6, 13), p.z + rnd(-.8, .8)), c, k, rnd(.014, .03), .1, .13) }
      else if (k.type === 'clock') { for (let i = 0; i < 6; i++) dialAt(i % 2 === 0, V(p.x, p.y + .3 + i * 1.3, p.z), 1.8 + i * .28, i % 2 ? k.c : k.g, 1.3 * (1 - i / 7), -Math.PI / 2, 0, t * (i % 2 ? 4 : -4) + i); ribbon([c, top], .5, k.g, .7); ribbon([c, top], .09, k.c, 3) }
      else if (k.type === 'cards') { for (let i = every(110, dt); i > 0; i--) deck(V(p.x + rnd(-.6, .6), p.y + rnd(1, 3.5), p.z + rnd(-.6, .6)), 1, 1, { v: V(rnd(-1, 1), rnd(-6, -1), rnd(-1, 1)), life: .9 }); ribbon([c, top], .3, k.g, .6) }
      else if (k.type === 'smoke') { for (let i = every(90, dt); i > 0; i--) smoke(V(p.x, p.y + rnd(.5, 4), p.z), k, 1, { f: .3, s: rnd(.7, 1.3) }); for (let j = 0; j < 5; j++) { const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, an = j * TAU / 5 + u * 7 + t * 6; pts.push(V(p.x + Math.cos(an) * (.35 + u * .4), p.y + .5 + u * 7, p.z + Math.sin(an) * (.35 + u * .4))) } ribbon(pts, .3, k.g, .5); ribbon(pts, .06, k.c, .7) } }
      else { for (let i = every(200, dt); i > 0; i--) flame(V(p.x, p.y + rnd(.8, 3), p.z), k, 1, .35, { s: rnd(.4, .9), f: .3, life: rnd(.2, .4) }); sparks(V(p.x, p.y + 2, p.z), k, every(140, dt), 2.5); }
    },
    // Nedslaget
    // m: hvor kraftig (mindre når en helt reiser seg igjen midt i en kamp, så han ikke blir borte i lyset)
    land(id, p, m = 1) {
      const k = K[id], c = V(p.x, .15, p.z); fx.boost(id, 2.6 * m); wave(p, k, 5.2, .75, 1.4 * m); wave(p, k, 3.2, .5, m)
      add({ t: 'puff', p: V(p.x, .8, p.z), c: k.g, s: 4.5, grow: 2, tile: 0, life: .3, f: .7 * m }); add({ t: 'puff', p: V(p.x, .2, p.z), c: k.c, s: 1.6, grow: 1, tile: 0, life: .16, f: 1.5 * m })
      sparks(c, k, 110 * m, 5.5); smoke(c, { ...k, c: k.g }, 9, { f: .1, s: 1.2, v: V(rnd(-1, 1), .4, rnd(-1, 1)) })
      if (k.type === 'bolt') { for (let i = 0; i < 4; i++) zap(V(p.x + rnd(-2, 2), 15, p.z + rnd(-2, 2)), c, k, rnd(.022, .045), rnd(.2, .42), .09, 0); for (let i = 0; i < 12; i++) { const an = i * TAU / 12 + rnd(-.25, .25), L = rnd(.9, 2.6); zap(c, V(p.x + Math.cos(an) * L, .03, p.z + Math.sin(an) * L), k, rnd(.01, .022), rnd(.2, .5), .3) } if (id === 'ign') flame(c, k, 46, .8, { s: .8 }) }
      else if (k.type === 'clock') waves.push({ p: V(p.x, .04, p.z), k, size: 7, life: 1.5, max: 1.5, f: 1.6, dial: true })
      else if (k.type === 'cards') deck(V(p.x, .5, p.z), 45 * m, 4.2, {}, Math.atan2(cam.position.z - p.z, cam.position.x - p.x))
      else if (k.type === 'smoke') smoke(c, k, 40, { f: .13, s: rnd(.9, 1.6), life: 1.5 }), parts.slice(-40).forEach(x => { const an = R() * TAU; x.v.set(Math.cos(an) * rnd(1, 4), rnd(.2, 1.6), Math.sin(an) * rnd(1, 4)) })
      else { for (let i = 0; i < 34 * m; i++) { const an = R() * TAU, rr = rnd(.8, 1.5); flame(V(p.x + Math.cos(an) * rr, .05, p.z + Math.sin(an) * rr), k, 1, .08, { s: rnd(.4, .9), life: rnd(.4, .9), f: .4 }) } sparks(c, k, 130 * m, 7) }
    },
    // Skuddet mens det flyr: from er hånda, to er målet, k01 er hvor langt i tid det er kommet. Det øker farten hele veien og smeller i målet,
    // og gløden rundt er aldri større enn at den som skyter synes
    shot(id, from, to, k01, big = 1) {
      const k = K[id], e = k01 * (.55 + .45 * k01), gb = Math.min(big, 1.25), p = V().lerpVectors(from, to, e), back = u => V().lerpVectors(from, to, Math.max(0, e - u)); d.subVectors(to, from); const sx = d.z / d.length(), sz = -d.x / d.length()
      puff(from, .9 * gb, k.g, .9 * Math.max(0, 1 - k01 * 4)); puff(p, 1.2 * gb, k.g, .5); puff(p, .38 * gb, k.c, 1.8)
      if (k.type === 'bolt') { const q = back(.45); for (let i = 0; i < 3; i++) drawBolt(jag(p, q, .16 + .1 * i, 64), (i ? .02 : .045) * big, k, i ? .8 : 1.1); for (let i = every(50, dt); i > 0; i--) zap(p, V(p.x + rnd(-.7, .7), p.y + rnd(-.8, .7), p.z + rnd(-.7, .7)), k, .015, .1, .4); if (id === 'ign' && e > .15) flame(p, k, every(170, dt), .1 * gb, { v: V(0, .5, 0), s: rnd(.4, .8) * gb, life: .4, f: .7 / gb }) }
      else if (k.type === 'clock') { const yaw = Math.atan2(to.x - from.x, to.z - from.z); for (let i = 0; i < 5; i++) { const m = dialPool[i ? 0 : 1].get(); if (!m) continue; m.position.copy(back(i * .09)); m.rotation.set(0, yaw, 0); m.rotateZ(t * (i % 2 ? 9 : -9)); m.scale.setScalar((1.25 - i * .17) * big); m.material.color.copy(i ? k.g : k.c).multiplyScalar(1.7 * (1 - i * .17)) } ribbon([p, back(.5)], .28 * big, k.g, 1); ribbon([p, back(.45)], .06 * big, k.c, 4) }
      else if (k.type === 'cards') { for (let i = 0; i < 22 * Math.min(1.6, big); i++) { const o = back(i * .02), an = t * 13 + i * 1.1, rr = (.12 + .013 * i) * gb; cardAt(V(o.x + sx * Math.cos(an) * rr, o.y + Math.sin(an) * rr, o.z + sz * Math.cos(an) * rr), t * 9 + i, t * 12 + i, i, i, 1.05) } ribbon([p, back(.45)], .3 * big, k.g, .9); sparks(p, k, every(120, dt), 1.4) }
      else if (k.type === 'smoke') { for (let j = 0; j < 4; j++) { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, o = back(u * .6), an = j * TAU / 4 + u * 9 - t * 11, rr = (.06 + .3 * u) * big; pts.push(V(o.x + sx * Math.cos(an) * rr, o.y + Math.sin(an) * rr, o.z + sz * Math.cos(an) * rr)) } ribbon(pts, .26 * big, k.g, .5); ribbon(pts, .04 * big, k.c, .9) } smoke(p, k, every(200, dt), { v: V(rnd(-.3, .3), rnd(0, .5), rnd(-.3, .3)), s: rnd(.4, .9) * big, f: .3 }) }
      else { flame(p, k, every(260, dt), .14 * big, { v: V(0, rnd(.2, .9), 0), s: rnd(.5, 1) * big, life: .45, f: .5 / big }); sparks(p, k, every(160, dt), 1.6); for (const m of [-1, 1]) for (let j = 0; j < 5; j++) { const pts = [], L = (1.05 - j * .13) * big, fl = Math.sin(t * 16) * .35; for (let i = 0; i <= 7; i++) { const u = i / 7, o = back(u * (.1 + j * .05)); pts.push(V(o.x + sx * m * u * L, o.y + Math.sin(u * 2.2) * (.3 + fl) * big - j * .04, o.z + sz * m * u * L)) } ribbon(pts, .36 * big, k.g, .35, 2); ribbon(pts, .05 * big, k.c, .4, 2) } }
    },
    // Hånda lades opp før skuddet. k01 går mot 1
    charge(id, p, k01, big = 1) {
      const k = K[id]; puff(p, (.3 + k01 * .9) * big, k.g, .9 * k01); puff(p, .3 * k01 * big, k.c, 3); fx.boost(id, k01 * 1.1)
      for (let i = every(60 * k01, dt); i > 0; i--) { const an = R() * TAU, e = rnd(-1, 1), rr = rnd(.5, .9), o = V(Math.cos(an) * Math.cos(e) * rr, Math.sin(e) * rr, Math.sin(an) * Math.cos(e) * rr); if (k.type === 'bolt') zap(p.clone().add(o.multiplyScalar(.7)), p, k, .013, .09, .4); else add({ t: 'spark', p: p.clone().add(o), v: o.clone().multiplyScalar(-3), c: k.g, s: .02, life: .32, f: 4 }) }
    },
    hit(id, p, big = 1) {
      const k = K[id]; add({ t: 'puff', p: p.clone(), c: k.g, s: 2.6 * big, grow: 2, tile: 0, life: .22, f: .7 }); add({ t: 'puff', p: p.clone(), c: k.c, s: .8 * big, grow: 1, tile: 0, life: .14, f: 2.4 }); sparks(p, k, 90 * big, 5.5 * Math.sqrt(big)); wave(p, k, 2.6 * big, .5)
      if (k.type === 'bolt') { for (let i = 0; i < 14 * big; i++) zap(p, V(p.x + rnd(-1, 1) * big, Math.max(.03, p.y + rnd(-1.1, 1) * big), p.z + rnd(-1, 1) * big), k, rnd(.015, .035), rnd(.1, .26), .35); if (id === 'ign') burst(p, k, 22 * big, 3.2 * Math.sqrt(big), .7) }
      else if (k.type === 'clock') waves.push({ p: p.clone(), k, size: 1.9 * big, life: .5, max: .5, f: 2, dial: true, up: true })
      else if (k.type === 'cards') deck(p, 32 * big, 3.2)
      else if (k.type === 'smoke') smoke(p, k, 26 * big, { f: .34, s: 1.1 })
      else burst(p, k, 30 * big, 4 * Math.sqrt(big), .85)
    },
    // En kropp smeller i bakken
    // k: hvor hardt
    thud(p, k = 1) { const q = V(p.x, .1, p.z); wave(q, DUST, 2.6 * k, .45, .7 * k); smoke(q, DUST, 14, { f: .1, s: .7, drag: 2.5 }); parts.slice(-14).forEach(x => { const an = R() * TAU, v = rnd(1, 2.6); x.v.set(Math.cos(an) * v, rnd(.2, .7), Math.sin(an) * v) }) },
    // Støv og gnister fra føttene til en som sklir
    skid(p, dt) { for (let i = every(45, dt); i > 0; i--) smoke(V(p.x, .05, p.z), DUST, 1, { f: .22, s: rnd(.35, .7), life: .7 }); for (let i = every(40, dt); i > 0; i--) sparks(V(p.x, .06, p.z), { g: K.rev.g, c: K.rev.c }, 1, 2.6) },
    // Blir borte eller dukker opp i en røyksky
    poof(id, p) { const k = K[id], q = V(p.x, p.y + .9, p.z); smoke(q, k, 46, { f: .5, s: rnd(.7, 1), life: 1, drag: 2.2 }); parts.slice(-46).forEach(x => { x.s = rnd(.6, 1.1); x.v.set(rnd(-1, 1), rnd(-.8, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(.3, 1.6)) }); add({ t: 'puff', p: q, c: k.g, s: 2.4, grow: 2, tile: 0, life: .2, f: .9 }); sparks(q, k, 40, 4) },
    // To krefter møtes på midten og presser mot hverandre
    clash(ids, p) { ids.forEach(id => fx.hit(id, p, 1.7 / Math.sqrt(ids.length / 2))); add({ t: 'puff', p: p.clone(), c: new T.Color('#ffffff'), s: 5, grow: 4, tile: 0, life: .2, f: .8 }); wave(p, K[ids[0]], 9, 1.1, 1.6) },
    ember(p, c, s = .03, f = 2) { puff(p, s, c, f) },
    end() {
      for (let i = bolts.length - 1; i >= 0; i--) { const o = bolts[i]; o.life -= dt; if (o.life <= 0) { bolts.splice(i, 1); continue } if (t >= o.next || !o.pts) { o.next = t + .033; o.pts = jag(o.p, o.q, o.p.distanceTo(o.q) > 5 ? .26 : o.jit * 1.25, o.p.distanceTo(o.q) > 1.6 ? 64 : 16); o.br = R() < .6 ? [.25, .6].map(j => { const x = o.pts[Math.round(j * (o.pts.length - 1))], L = o.p.distanceTo(o.q) * .28; return jag(x, V(x.x + rnd(-L, L), x.y + rnd(-L, L), x.z + rnd(-L, L)), .45, 8) }) : [] } const f = Math.min(1, o.life / o.max * 1.8) * rnd(.7, 1.15); drawBolt(o.pts, o.w, o.k, f, o.taper); o.br.forEach(x => drawBolt(x, o.w * .5, o.k, f * .7)) }
      for (let i = parts.length - 1; i >= 0; i--) {
        const o = parts[i]; o.life -= dt; if (o.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue }
        const u = o.life / o.max; o.v.y -= o.g * dt; if (o.drag) o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.p.addScaledVector(o.v, dt); o.rot += o.vr * dt; if (o.g && o.p.y < .02) { o.p.y = .02; o.v.y *= -.35 }
        if (o.t === 'spark') { a.copy(o.p); b.copy(o.v).multiplyScalar(-.045).add(o.p); mid.lerpVectors(a, b, .4); ribbon([a, mid, b], o.s * .55, heat.copy(o.c).lerp(o.k || o.c, 1 - u), o.f * 1.3 * Math.min(1, u * 1.6), 2) }
        else if (o.t === 'dot') puff(o.p, o.s, o.c, o.f * Math.sin(Math.PI * u))
        else if (o.t === 'card') cardAt(o.p, o.rot, o.rot * .7, o.rot * .4, o.suit, o.size * Math.min(1, u * 4))
        else if (o.fire) { const q = 1 - u; if (q < .3) heat.copy(o.fire.c).lerp(o.fire.g, q / .3); else heat.copy(o.fire.g).lerp(o.fire.d, (q - .3) / .7); const sz = Math.max(.05, o.s * (1 - q * .55)); a.copy(o.p); a.y = Math.max(a.y, sz * o.tall * .46); puff(a, sz, heat, o.f * .8 * Math.sin(Math.PI * Math.min(1, u * .95 + .03)), 2, o.rot + Math.sin(t * 9 + o.p.x * 7) * .18, o.tall) }
        else puff(o.p, Math.max(.05, o.s + o.grow * (1 - u) * o.max), o.c, o.f * (o.tile === 0 ? u * u : Math.sin(Math.PI * Math.min(1, u * .9 + .02))), o.tile, o.rot, o.tall || 1)
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const o = waves[i]; o.life -= dt; if (o.life <= 0) { waves.splice(i, 1); continue } const u = 1 - o.life / o.max, e = 1 - (1 - u) ** 3, f = (1 - u) ** 1.5 * o.f
        if (o.dial) { dialAt(true, o.p, .4 + o.size * e, o.k.g, 1.6 * f, o.up ? 0 : -Math.PI / 2, 0, o.up ? 0 : e * 2.5); continue }
        const pts = [], rr = .2 + o.size * .5 * e, wd = .5 * (1 - u) + .06; for (let j = 0; j <= 96; j++) { const an = j * TAU / 96, w = rr * (1 + .005 * Math.sin(an * 9 + t * 30)); pts.push(V(o.p.x + Math.cos(an) * w, o.p.y + wd * .36, o.p.z + Math.sin(an) * w)) } ribbon(pts, wd, o.k.g, 1.1 * f, 0, o.p); ribbon(pts, .07, o.k.c, 3.5 * f, 0, o.p)
      }
      lines.flush(); puffs.flush(); dialPool.forEach(x => x.end()); cards.end()
    },
    // Tegner én av hver ting på forhånd, så ingenting hakker første gang det dukker opp
    warm() { spawn(); const cull = []; scene.traverse(o => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false } }); composer.render(); cull.forEach(o => { o.frustumCulled = true }); wipe(); r.setRenderTarget(null); r.clear() },
    // Før warm(): bygger programmene til alt i scenen og til gløden i bakgrunnen (der nettleseren kan det), mot samme slags bildeflate
    // som de siden tegnes til. Da fryser ikke det første bildet skjermen like lenge. Venter aldri mer enn fire sekunder
    async compile() {
      spawn()
      const flat = new T.PlaneGeometry(2, 2), pass = new T.Scene()
      for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials || [], bloom.compositeMaterial, bloom.blendMaterial]) if (m) pass.add(new T.Mesh(flat, m))
      r.setRenderTarget(composer.readBuffer)
      const made = Promise.all([r.compileAsync(scene, cam), r.compileAsync(pass, cam)])
      r.setRenderTarget(null)
      await Promise.race([made, new Promise(f => setTimeout(f, 4000))])
      flat.dispose(); wipe()
    },
    // Før warm(): bildene på figurene og effektene lastes opp til skjermkortet litt etter litt (så mange som rekker på åtte
    // millisekunder per bilde på skjermen), i stedet for alle på en gang i det første bildet
    async upload(dead = () => false) {
      const list = new Set()
      scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of MAPS) { const t = m[k]; if (t && t.image && t.image.width) list.add(t) } })
      let t0 = performance.now()
      for (const t of list) {
        if (dead()) return
        r.initTexture(t)
        if (performance.now() - t0 > 8) { await new Promise(f => { requestAnimationFrame(f); setTimeout(f, 100) }); t0 = performance.now() }
      }
    },
    size(w, h) { composer.setPixelRatio(r.getPixelRatio()); composer.setSize(w, h) },
    render() { composer.render() },
    dispose() { junk.forEach(x => x.dispose()); bloom.dispose(); composer.dispose() }
  }
  const composer = new EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, resolveDepthBuffer: false })), bloom = new UnrealBloomPass(new T.Vector2(4, 4), .55, .55, 1)
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass())
  return fx
}

// Mørkt gulv som tones ut i svart, så det ikke blir en hard kant i horisonten
export const floor = T => {
  const t = new T.CanvasTexture(canvas(256, 256, g => { const q = g.createRadialGradient(128, 128, 20, 128, 128, 127); q.addColorStop(0, '#fff'); q.addColorStop(.45, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 256, 256) }))
  const m = new T.Mesh(new T.CircleGeometry(16, 64), new T.MeshLambertMaterial({ color: '#1c1928', map: t })); m.rotation.x = -Math.PI / 2; return m
}
