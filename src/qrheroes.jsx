import { useEffect, useRef, useState } from 'react'
import { nm } from './game.js'
import { heroModel, pacer, warmUp, pixels, scrap, shadows } from './hero3d.js'
import { createFx, floor } from './fx3d.js'
import { ENTRY, LAND } from './assemble.jsx'
import { MOVE } from './fight3d.jsx'

// Heltene i 3D på hver side av QR-koden mens folk skanner. To om gangen slår ned fra himmelen, hilser og viser seg fram,
// og så tar de to neste over. Hvert par gjør én av tre små forestillinger (duell, fest eller oppvisning), så det alltid skjer noe nytt.
// Bevegelsene ligger i figurfilene (wave, taunt, dance, special, block, hit, power, victory). Mangler en figur en bevegelse, hoppes den over.
// FALL/DROP: fallet inn, som i introen. FLY: så lenge et skudd er i lufta. BASE/DUEL: hvor mye de er vendt mot midten når de står og når de slåss (radianer).
// TALL: så stor del av skjermhøyden en helt fyller. FEET: hvor langt ned på skjermen føttene står. FOV: smalt synsfelt, så de ikke strekkes ute ved kanten
const FALL = .7, DROP = 6, FLY = .5, BASE = .42, DUEL = 1.05, TWIST = .5, TALL = .56, FEET = .8, FOV = 24
// Det egne påfunnet til hver helt (special i figurfila): de korte går i ring så mange sekunder
const OWN = { ki: { loop: 4.2 }, ign: { loop: 3.06 }, esc: { loop: 2.4 } }
// Ertingen (taunt): de korte går i ring så mange sekunder
const TEASE = { chaos: { loop: 2.2 }, wild: { loop: 2.94 } }
// Hvem som står sammen: to nye helter hver gang, så ingen står to ganger på rad. STEP: for hver runde gjennom alle sju får de en ny makker og bytter side
const STEP = [1, 3, 4, 6]
// Hvilket par som er på tur. Ligger utenfor scenen, så den fortsetter der den slapp når QR-skjermen kommer tilbake etter en kamp
let turn = -1

// onFail: skjermkortet kan ikke tegne 3D. Da viser QR-skjermen de flate kortene i stedet
export default function QrHeroes({ s, onFail }) {
  const ref = useRef(), live = useRef(s), fail = useRef(onFail); live.current = s; fail.current = onFail
  const [pair, setPair] = useState(null), [on, setOn] = useState(false)
  useEffect(() => {
    // Alt som må ryddes når QR-skjermen lukkes, uansett hvor langt scenen er kommet
    let dead = false; const bin = [], stop = () => bin.splice(0).reverse().forEach(f => f())
    ;(async () => {
      const T = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
      const cv = ref.current, heroes = live.current.heroes; if (dead || !cv) return
      if (heroes.length < 2) { fail.current?.(); return }
      let r
      try { r = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }) } catch { fail.current?.(); return }
      bin.push(() => { r.dispose(); r.forceContextLoss() })
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.outputColorSpace = T.SRGBColorSpace
      // Gulvet er bare lys, så det som havner under det (Revenant som reiser seg fra bakken) skjæres bort
      r.localClippingEnabled = true; const under = new T.Plane(new T.Vector3(0, 1, 0), 0)
      const scene = new T.Scene(); scene.background = new T.Color('#06050c'); bin.push(() => scrap(scene))
      const pm = new T.PMREMGenerator(r); bin.push(() => pm.dispose()); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55
      scene.add(new T.HemisphereLight('#cfc8ff', '#2a1e3a', .6))
      const key = new T.DirectionalLight('#fff0d8', 1.7); key.position.set(0, 9, 8); scene.add(key); shadows(T, r, scene, key, { w: 12 })
      const cam = new T.PerspectiveCamera(FOV, 1, .1, 200)
      const ground = floor(T); ground.material.color.set('#2b2644'); ground.material.blending = T.AdditiveBlending; ground.material.transparent = true; ground.renderOrder = -1; scene.add(ground)
      // Myk glød bak: lilla på midten (som bakgrunnen QR-skjermen har ellers) og heltens farge bak hver av dem. Tones ut i svart, så det ikke blir kanter
      const gc = document.createElement('canvas'); gc.width = gc.height = 256
      const gg = gc.getContext('2d'), gr = gg.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 8; i++) { const v = Math.round(255 * Math.cos(i / 8 * Math.PI / 2) ** 2); gr.addColorStop(i / 8, `rgb(${v},${v},${v})`) }
      gg.fillStyle = gr; gg.fillRect(0, 0, 256, 256)
      const glowTex = new T.CanvasTexture(gc), glow = (w, h, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: glowTex, color: '#000', blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); m.position.z = z; m.renderOrder = -1; scene.add(m); return m }
      const back = glow(34, 22, -12); back.material.color.set('#3a2c6b').multiplyScalar(.55)
      const fx = await createFx(T, { r, scene, cam }), loader = new GLTFLoader(), tex = new T.TextureLoader()
      bin.push(() => fx.dispose())
      if (dead) { stop(); return }

      // Alle sju hentes med en gang (filene ligger alt i minnet etter introen), så byttet mellom parene går uten hakk
      const all = heroes.map((h, i) => { const w = { h, g: null }; w.load = heroModel(T, h, { loader, tex, dead: () => dead, floor: under, phase: i * .37 % 1 }).then(g => { w.g = g; g.visible = false; g.rotation.order = 'YXZ'; scene.add(g); fx.follow(h.id, g); return g }); return w })
      // De to plassene. Lysene står i scenen hele tiden og bytter bare farge: endres antallet, må alle materialene bygges på nytt, og det hakker
      const side = k => {
        const s = k ? 1 : -1, rim = new T.PointLight('#fff', 0, 6, 2), flash = new T.PointLight('#fff', 0, 5, 2); scene.add(rim, flash)
        return { k, s, rim, flash, halo: glow(9, 7.5, -6), w: null, x: s * 2, base: -s * BASE, duel: -s * DUEL, hand: new T.Vector3(), glow: 0 }
      }
      const L = side(0), R = side(1), sides = [L, R]

      // Heltene står midt i feltene på hver side av midten (tittel, QR-kode og navneliste), og er så store som feltet har plass til
      const root = cv.parentElement, mid = root.parentElement?.querySelector('.qrmid')
      let lookY = 1, camZ = 8, wide = 5
      const size = () => {
        const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return
        r.setPixelRatio(pixels(w, h)); r.setSize(w, h, false); cam.aspect = w / h; fx.size(w, h)
        const gw = Math.max(80, mid ? mid.getBoundingClientRect().left : w * .3), px = Math.min(TALL * h, (gw - 12) / .62) / 1.85   // punkter på skjermen per meter
        const hh = h / 2 / px; lookY = (FEET - .5) * 2 * hh; camZ = hh / Math.tan(FOV * Math.PI / 360); wide = w / 2 / px
        cam.updateProjectionMatrix(); root.style.setProperty('--gw', gw + 'px')
        for (const sd of sides) { sd.x = sd.s * (w - gw) / 2 / px; sd.halo.position.set(sd.x * 1.08, 1.15, -6); sd.rim.position.set(sd.x + sd.s * 1.3, 1.9, -1.3); sd.flash.position.set(sd.x - sd.s * .7, 1.3, 1.3) }
        back.position.set(0, lookY + hh * .1, -12); back.scale.setScalar(Math.max(1, hh / 1.65))
      }
      size(); const ro = new ResizeObserver(size); ro.observe(cv); if (mid) ro.observe(mid); bin.push(() => ro.disconnect())

      await warmUp(fx, scene, all.map(w => w.load), 60, () => dead)
      await Promise.all(all.map(w => w.load))
      if (dead) { stop(); return }

      // Forestillingen: hendelser på tidslinja, i den rekkefølgen de skal skje
      let ev = [], clock = 0, n = turn, shake = 0
      const shots = [], P = new T.Vector3(), HIP = new T.Vector3(), Q1 = new T.Vector3(), Q2 = new T.Vector3()
      const at = (time, f) => ev.push({ at: time, f })
      // En bevegelse som starter på et gitt tidspunkt og går tilbake til hvilestillingen etterpå. Gir tiden den er ferdig.
      // loop: bevegelsen går i ring så mange sekunder. face: han vender seg mot den andre. lv: så sterk er kraften rundt ham imens
      const act = (sd, time, clip, { loop = 0, face = false, lv = 1.25, speed = 1 } = {}) => {
        const len = sd.ud.length(clip); if (!len) return time
        const dur = loop || len / speed
        at(time, () => { sd.ud.play(clip, loop ? { loop: true, fade: .3, speed, at: 0 } : { next: 'idle', fade: .25, nextFade: .45, speed }); if (face) sd.want = sd.duel; sd.lvl = lv })
        at(time + dur, () => { if (loop) sd.ud.play('idle', { loop: true, fade: .45 }); sd.want = sd.base; sd.lvl = 1 })
        return time + dur
      }
      // Escapist blir borte i røyk og lander på samme sted igjen
      const vanish = (sd, time) => {
        at(time, () => { fx.poof(sd.id, P.set(sd.x, 0, 0)); sd.hide = clock + .06 })
        at(time + 1.1, () => { sd.hide = 0; sd.g.visible = true; fx.poof(sd.id, P.set(sd.x, 0, 0)); fx.boost(sd.id, 1.6); sd.ud.play('land', { next: 'idle', fade: 0, nextFade: .5, speed: .8, t: .1 }) })
        return time + 2.3
      }
      const own = (sd, time) => sd.id === 'esc' ? vanish(sd, time) : act(sd, time, 'special', { ...OWN[sd.id], lv: 1.4 })
      // Et skudd fra den ene til den andre. react: hvordan den som blir truffet tar imot (block eller hit)
      const shoot = (from, to, t0, react) => {
        const m = (MOVE[from.id] || MOVE.plan).shoot
        at(t0 - 1.5, () => { from.fight = to.fight = true; from.want = from.duel; to.want = to.duel; from.ud.play(m.pre || (from.ud.length('power') ? 'power' : 'guard'), { loop: true, fade: .25 }); to.ud.play('guard', { loop: true, fade: .35 }) })
        at(t0 - m.lead, () => from.ud.play('shoot', { fade: .18, ...m.o, next: 'guard' }))
        if (to.ud.length(react)) at(t0 + FLY - (react === 'block' ? .32 : .04), () => to.ud.play(react, { fade: .1, next: 'guard', nextFade: .3 }))
        from.until = Math.max(from.until, t0 + 1.5); to.until = Math.max(to.until, t0 + FLY + 1.3)
        shots.push({ from, to, t0, m, react, done: false, b: new T.Vector3() })
      }
      // De tre forestillingene. Hver gir tiden den er ferdig
      const SHOWS = [
        // Duell: de hilser, erter hverandre, og så går det ett skudd hver vei
        (a, b, t) => { let q = Math.max(act(a, t + 3, 'wave'), act(b, t + 3.7, 'wave')) + .6; q = Math.max(act(a, q, 'taunt', { face: true, ...TEASE[a.id] }), act(b, q + 1, 'taunt', { face: true, ...TEASE[b.id] })) + 2; shoot(a, b, q, 'block'); shoot(b, a, q + 2.6, 'hit'); q += 4.9; return Math.max(act(a, q, 'cheer', { lv: 1.6 }), act(b, q + .25, 'victory', { lv: 1.6 })) },
        // Fest: begge danser, og så viser hver sitt eget påfunn
        (a, b, t) => { let q = Math.max(act(a, t + 3, 'wave'), act(b, t + 3.6, 'wave')) + .5; act(a, q, 'dance', { loop: 5.6, lv: 1.5 }); q = act(b, q + .4, 'dance', { loop: 5.6, lv: 1.5 }) + .6; q = Math.max(own(a, q), own(b, q + .8), q) + .5; return Math.max(act(a, q, 'victory', { lv: 1.6 }), act(b, q + .2, 'cheer', { lv: 1.6 })) },
        // Oppvisning: hver sitt påfunn, så skyter den til høyre først, og til slutt danser de
        (a, b, t) => { let q = Math.max(own(b, t + 3), own(a, t + 3.8), t + 3) + .6; q = act(b, q, 'taunt', { face: true, ...TEASE[b.id] }) + 1.9; shoot(b, a, q, 'block'); shoot(a, b, q + 2.6, 'hit'); q += 4.9; act(a, q, 'dance', { loop: 4.4, lv: 1.5 }); return act(b, q + .3, 'dance', { loop: 4.4, lv: 1.5 }) },
      ]
      const leave = sd => { fx.poof(sd.id, P.set(sd.g.position.x, 0, 0)); sd.gone = clock + .06 }
      // Neste par. Med sju helter går de to og to bortover rekka, så alle kommer like ofte, på begge sider, og aldri to ganger på rad
      const begin = t0 => {
        turn = ++n; const N = heroes.length, pick = N === 7 ? [2 * n % N, (2 * n + STEP[Math.floor(n / N) % STEP.length]) % N] : [n % N, (n + 1 + Math.floor(n / N) % (N - 1)) % N]
        ev = []; shots.length = 0
        sides.forEach((sd, i) => {
          const w = all[pick[i]]; if (sd.w && sd.w !== w) sd.w.g.visible = false
          Object.assign(sd, { w, id: w.h.id, g: w.g, ud: w.g.userData, at: t0 + .9 + i * .8, air: false, landed: false, hit: false, gone: 0, hide: 0, y: 0, lift: 0, off: 0, vx: 0, yaw: sd.base, want: sd.base, lvl: 1, lv: 1, tall: 1, fight: false, until: 0, was: !!live.current.claims[w.h.id] })
          const c = fx.colour(sd.id); sd.rim.color.copy(c); sd.flash.color.copy(c)
        })
        const end = SHOWS[n % SHOWS.length](L, R, t0) + 1.2
        at(end, () => { leave(L); setPair(p => p && { ...p, out: true }) }); at(end + .3, () => leave(R)); at(end + 1.6, () => begin(clock))
        ev.sort((a, b) => a.at - b.at)
        setPair({ n, hs: [L.w.h, R.w.h], out: false })
      }
      // Snø som daler stille (Christmas Edition)
      const snow = Array.from({ length: 90 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 4.6, z: -5 + Math.random() * 6.5, v: .22 + Math.random() * .4, s: .03 + Math.random() * .045, p: Math.random() * 9 })), white = new T.Color('#dfe6ff')

      begin(0)
      let prev = performance.now(), raf = 0, drawn = false
      // Ventescreenen står lenge, så scenen tegnes rolig: 60 bilder i sekundet holder, også på raskere skjermer
      const due = pacer(14), frame = now => {
        raf = requestAnimationFrame(frame)
        if (!due(now)) return
        const real = Math.min(.1, (now - prev) / 1000), dt = Math.min(.05, real); prev = now
        if (!cv.clientWidth) return   // skjult på smale skjermer
        // Klokka står stille mens fanen er skjult, så forestillingen fortsetter der den var
        clock += real; const t = clock
        fx.begin(dt, t)
        while (ev.length && ev[0].at <= t) ev.shift().f()
        for (const sd of sides) {
          const { ud, g, id } = sd, k = t - sd.at, e = ENTRY[id] || ENTRY.plan
          if (sd.gone) { if (t > sd.gone) g.visible = false }
          else if (k > -FALL) {
            g.visible = !(sd.hide && t > sd.hide)
            const sp = e.speed || 1, lead = Math.min(LAND, e.hit / sp), f = Math.min(1, (k + FALL) / FALL)
            // Først stillingen i lufta, så selve landingen, timet så den treffer bakken akkurat på nedslaget (som i introen)
            if (!sd.air) { sd.air = true; ud.play('land', { fade: 0, speed: .0001, t: Math.max(0, e.hit - LAND * sp) }) }
            if (!sd.landed && k > -lead) { sd.landed = true; ud.play('land', { next: 'idle', fade: 0, nextFade: e.fade, speed: sp, t: e.hit + k * sp, end: e.end, hold: e.hold, holdAt: e.hit }) }
            sd.y = k < 0 && !e.rise ? DROP * (1 - f * f) : 0
            if (k >= 0 && !sd.hit) { sd.hit = true; fx.land(id, P.set(sd.x, 0, 0), .5); sd.flash.intensity = e.rise ? 6 : 9; sd.rim.intensity = 6; shake = .08 }
            else if (!sd.hit) fx.fall(id, P.set(sd.x, sd.y, 0), f)
          }
          ud.update(real)
          const here = sd.hit && !sd.gone
          // Etter en skuddveksling går de tilbake til hvilestillingen og vender seg ut mot rommet igjen
          if (sd.fight && t > sd.until) { sd.fight = false; ud.play('idle', { loop: true, fade: .5 }); sd.want = sd.base }
          // Blir helten valgt på en mobil mens han står her, jubler han
          const inn = !!live.current.claims[id]
          if (inn && !sd.was && here && !sd.fight) { ud.play(ud.length('victory') ? 'victory' : 'cheer', { next: 'idle', fade: .2, nextFade: .4 }); fx.boost(id, 2) }
          sd.was = inn
          // Svever mens han lader (de som gjør det i kampen, men lavere her, så hodet ikke når skjermkanten), og et treff dytter ham bakover før han fjærer tilbake
          const mine = shots.find(x => x.from === sd && t > x.t0 - 1.1 && t < x.t0 + .35)
          sd.lift += ((mine?.m.lift || 0) * .6 - sd.lift) * (1 - Math.exp(-dt * 6))
          sd.vx += (-sd.off * 40 - sd.vx * 9) * dt; sd.off += sd.vx * dt
          sd.yaw += (sd.want - sd.yaw) * (1 - Math.exp(-dt * 5))
          g.position.set(sd.x + sd.s * sd.off, sd.y + sd.lift, 0); g.rotation.y = sd.yaw - TWIST * ud.weight('guard')
          sd.flash.intensity *= Math.pow(.03, dt); sd.rim.intensity += ((here ? 3.2 : 0) - sd.rim.intensity) * (1 - Math.exp(-dt * 2.5))
          sd.glow += ((here ? 1 : 0) - sd.glow) * (1 - Math.exp(-dt * 2)); sd.halo.material.color.copy(fx.colour(id)).multiplyScalar(.17 * sd.glow)
          // Kraften rundt helten følger kroppen: midt på overkroppen, og lav når han sitter eller ligger
          if (here && g.visible) {
            let low = 1
            if (ud.back(P, Q1, Q2, HIP)) { low = sd.y + sd.lift > .15 ? 1 : Math.min(1, Math.max(.3, P.y / 1.3)); P.set((P.x + HIP.x) / 2, Math.max(0, HIP.y - .89 * low), (P.z + HIP.z) / 2) }
            else P.copy(g.position)
            sd.tall += (low - sd.tall) * (1 - Math.exp(-dt * 10)); sd.lv += (sd.lvl - sd.lv) * (1 - Math.exp(-dt * 4))
            fx.aura(id, P, sd.yaw, sd.lv, sd.tall)
          }
        }
        // Skuddene: kraften samler seg i hånda, flyr bak QR-koden og smeller i den andre
        for (const x of shots) {
          const k = (t - x.t0) / FLY, to = x.to
          if (x.done || k < -.7 / FLY) continue
          x.b.set(to.x + to.s * to.off - to.s * .35, to.y + to.lift + 1.15, 0)
          if (k < .12) x.from.ud.hand(x.b, x.from.hand, x.m.foot)
          if (k < 0) { fx.charge(x.from.id, x.from.hand, 1 + k * FLY / .7, 1); continue }
          if (k <= 1) { fx.shot(x.from.id, x.from.hand, x.b, k, .9); continue }
          x.done = true; const hard = x.react !== 'block'
          fx.hit(x.from.id, x.b, hard ? 1 : .7); to.flash.color.copy(fx.colour(x.from.id)); to.flash.intensity = hard ? 9 : 6; shake = Math.max(shake, hard ? .12 : .07)
          if (hard) to.vx = 2.6
        }
        for (const o of snow) { o.y -= o.v * dt; if (o.y < 0) { o.y = 4.6; o.x = Math.random() * 2 - 1 } fx.ember(P.set(o.x * (wide + 1.5) + Math.sin(t * .6 + o.p) * .25, o.y, o.z), white, o.s, .55) }
        shake = Math.max(0, shake - dt * .8)
        cam.position.set(Math.sin(t * .21) * .12 + (Math.random() - .5) * shake, lookY + .45 + (Math.random() - .5) * shake, camZ); cam.lookAt(0, lookY, 0)
        fx.end(); fx.render()
        // De flate fargene bak tones over i scenen når det første bildet er tegnet
        if (!drawn) { drawn = true; setOn(true) }
      }
      raf = requestAnimationFrame(frame); bin.push(() => cancelAnimationFrame(raf))
    })().catch(e => { console.error(e); if (!dead) fail.current?.() })   // går noe galt, vises de flate kortene i stedet
    return () => { dead = true; stop() }
  }, [])
  return <div className={'qrheroes' + (on ? ' on' : '')} aria-hidden="true">
    <canvas ref={ref} />
    {pair && pair.hs.map((h, i) => <div key={pair.n + h.id} className={'qrname ' + 'lr'[i] + (pair.out ? ' out' : '')} style={{ '--c': h.color }}><b>{nm(s, h.id)}</b>{h.player && <span>{h.player}</span>}<em>{h.power}</em></div>)}
  </div>
}
