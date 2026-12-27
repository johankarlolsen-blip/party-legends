import { useEffect, useRef, useState } from 'react'
import { hero, nm, actName } from './game.js'
import { heroModel, pacer, warmUp } from './hero3d.js'
import { createFx, floor } from './fx3d.js'
import { fightSound } from './sound.js'
import './fight3d.css'

// 3D-kamp på storskjermen etter battle-sliden: den som utfordrer lader opp og skyter med kraften sin,
// motstanderne skyter tilbake, og til slutt møtes skuddene på midten i et stort smell. Hvem som vinner,
// avgjøres av aktiviteten etterpå, så scenen ender uavgjort.
export const FIGHT_S = 13.6
const T_A = 1.7, T_B = 5.4, T_C = 9.92, FLY = .55
// Hver helt har to egne angrep: shoot og super (det store til slutt). lead: sekunder fra bevegelsen starter til skuddet går,
// t: hvor i bevegelsen den starter, foot: skuddet kommer fra foten, lift: så høyt svever han mens han lader opp
const MOVE = {
  ki: { shoot: { lead: .1, lift: .45, pre: 'idle', o: { fade: .1, holdAt: .1, end: .4, hold: .6 } }, super: { lead: 1.08, lift: .9, o: { t: .8, speed: 1.3 } } },
  plan: { shoot: { lead: .68 }, super: { lead: 1.18, o: { t: .1 } } },
  ign: { shoot: { lead: .43, foot: true }, super: { lead: .67 } },
  chaos: { shoot: { lead: .56, foot: true }, super: { lead: .75, o: { t: .8 } } },
  wild: { shoot: { lead: .67 }, super: { lead: .52 } },
  esc: { shoot: { lead: .66 }, super: { lead: 1.2, o: { t: .3 } } },
  rev: { shoot: { lead: .52 }, super: { lead: 1.08, lift: 1, o: { t: .8, speed: 1.3 } } },
}
// Hver helt tar imot treffet på sin måte. vx/vy/g: farten bakover, opp og tyngden. spin: saltoer, yaw: piruetter, away: snur ryggen til,
// slide: hvor fort han bremser, air: bevegelsen i lufta, land: bevegelsen når han lander på beina, up: når han reiser seg, run: når han løper tilbake
const FALL = {
  ki: { vx: 1.9, vy: 3.6, g: 5.2, spin: 1, air: { loop: true }, land: { t: .2, speed: 1.3 } },              // svever og fanger seg selv
  plan: { vx: 3.2, vy: 4.1, g: 11, spin: 1, bounce: true, air: { t: .1, speed: 1.6 }, up: 1.15, get: { t: .2, speed: 1.7 } },   // salto, på ryggen
  ign: { vx: 4.8, vy: 2.6, g: 11, slide: .12, away: true, air: { t: .1, speed: 1.35 }, run: 1.12 },            // ruller bortover gulvet
  chaos: { vx: 6.2, vy: 0, g: 11, slide: .02, skid: true, air: { fade: .12 }, run: 1.9 },                   // nekter å falle, sklir ned på kne
  wild: { vx: 2.8, vy: 4.6, g: 10, yaw: 2, air: { speed: 1.5 }, land: { t: .25, speed: 1.2 }, run: 1.9 },  // snurrer og blir svimmel
  esc: { vx: 2.8, vy: 3.8, g: 11, spin: .5, air: { speed: .8 }, land: { t: .1, speed: 1.5 }, gone: [.38, 1.05] },   // blir borte i røyk og kommer tilbake
  rev: { vx: 2.6, vy: 3, g: 11, air: { t: .3, speed: 2 }, up: 1.2, rise: { t: 1.55, speed: 1.7, end: 3.05 }, run: 2.05 },       // rett i bakken, gjenoppstår i ild
}
const RUN = 1.93, HOME = .45

export default function Fight3D({ s, id, done }) {
  const it = s.arena.find(a => a.id === id), ref = useRef(), fin = useRef(done); fin.current = done
  const [phase, setPhase] = useState(0)
  const by = it && hero(s, it.by), ps = it ? it.players.map(p => hero(s, p)) : []
  const left = it?.power ? by : ps[0], right = it?.power ? ps : ps.slice(1, 2)
  useEffect(() => {
    if (!it || !left || !right.length || matchMedia('(prefers-reduced-motion: reduce)').matches) { fin.current(); return }
    let dead = false, stop = () => {}
    ;(async () => {
      const T = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
      const cv = ref.current; if (dead || !cv) return
      let r
      try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }) } catch { fin.current(); return }
      r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = T.SRGBColorSpace
      const scene = new T.Scene(); scene.background = new T.Color('#06050b'); scene.fog = new T.FogExp2('#06050b', .03)
      const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .6
      scene.add(new T.HemisphereLight('#cfc8ff', '#2a1e3a', .65))
      const key = new T.DirectionalLight('#fff0d8', 1.8); key.position.set(0, 9, 7); scene.add(key)
      const cam = new T.PerspectiveCamera(36, 1, .1, 200)
      const ground = floor(T); ground.material.color.set('#2b2644'); ground.material.blending = T.AdditiveBlending; ground.material.transparent = true; ground.renderOrder = -1; scene.add(ground)
      // Glød i heltens farge på veggen bak ham, så scenen ikke er svart og silhuetten synes. Tones ut i svart, så det ikke blir kanter
      const gc = document.createElement('canvas'); gc.width = gc.height = 256
      const gg = gc.getContext('2d'), gr = gg.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 8; i++) { const v = Math.round(255 * Math.cos(i / 8 * Math.PI / 2) ** 2); gr.addColorStop(i / 8, `rgb(${v},${v},${v})`) }
      gg.fillStyle = gr; gg.fillRect(0, 0, 256, 256)
      const glowTex = new T.CanvasTexture(gc), glow = (c, x, w, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, w * .7), new T.MeshBasicMaterial({ map: glowTex, color: new T.Color(c).multiplyScalar(k), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); m.position.set(x, 1, -14); m.renderOrder = -1; scene.add(m) }
      const fx = await createFx(T, { r, scene, cam }), loader = new GLTFLoader(), tex = new T.TextureLoader()
      if (dead) { fx.dispose(); r.dispose(); pm.dispose(); return }

      // Plassering: utfordreren til venstre, motstanderne til høyre, vendt mot hverandre på skrå
      const side = async (h, x, z, face) => {
        const g = await heroModel(T, h, { loader, tex, dead: () => dead })
        fx.follow(h.id, g); g.position.set(x, 0, z); g.rotation.order = 'YXZ'; g.rotation.y = face; scene.add(g); g.userData.play('guard', { loop: true })
        const col = fx.colour(h.id), rim = new T.PointLight(col, x < 0 ? 5 : 4.5 / right.length ** 2, 6, 2); rim.position.set(x - Math.sign(x) * 1.2, 1.8, z - 1); scene.add(rim)
        const flash = new T.PointLight(col, 0, 8, 2); flash.position.set(x * .55, 2, z + 2); scene.add(flash)
        return { h, g, x, z, home: x, face, flash, hand: new T.Vector3(), col, f: FALL[h.id] || FALL.plan, off: 0, vx: 0, y: 0, vy: 0, lift: 0, lunge: 0, turn: 0, yaw: 0, at: -9, stage: 0, gone: 0 }
      }
      glow(fx.colour(left.id), -8, 34, .1); glow(fx.colour(right[0].id), 8, 34, .1); glow('#5a4a9a', 0, 80, .14)
      const A = await side(left, -2.1, 0, Math.PI / 2 * .62)
      const n = right.length, B = await Promise.all(right.map((h, i) => side(h, 2 + i * Math.min(.75, 1.5 / Math.max(1, n - 1)), (i - (n - 1) / 2) * 1.7, -Math.PI / 2 * .62)))
      if (dead) return

      // Skudd: hvert skudd flyr fra den ene til den andre, med glød og hale
      const acts = [], shots = []
      const fire = (from, to, t0, big = 1, meet = false) => {
        const b = meet ? new T.Vector3(0, 1.3, (from.z + to.z) / 4) : new T.Vector3(to.x, 1.15, to.z)
        const clip = meet ? 'super' : 'shoot', m = (MOVE[from.h.id] || MOVE.plan)[clip]
        if (m.pre) acts.push({ who: from, at: t0 - 1.1, clip: m.pre, o: { loop: true, fade: .3 } })
        acts.push({ who: from, at: t0 - m.lead, clip, o: { fade: .18, ...m.o } })
        shots.push({ from, to, b, t0, big, meet, m, hit: false })
      }
      const launch = (w, now, k) => {
        if (now - w.at < 2.4) return
        const f = w.f, s = Math.sign(w.home)
        Object.assign(w, { at: now, vx: s * f.vx * k, vy: f.vy, y: Math.max(w.y, w.lift) + .01, lift: 0, lunge: 0, turn: 0, yaw: 0, stage: 1, gone: 0 })
        w.g.userData.play('fall', { fade: .06, next: null, ...f.air })
      }
      const free = (w, now) => { w.stage = 0; if (!acts.some(x => x.done && x.who === w && x.at <= now && now - x.at < 1)) w.g.userData.play('guard', { loop: true, fade: .15 }) }

      const size = () => { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fx.size(w, h) }
      size(); const ro = new ResizeObserver(size); ro.observe(cv)
      stop = () => { ro.disconnect(); r.dispose(); pm.dispose(); fx.dispose() }
      await warmUp(fx, scene, [A, ...B].map(w => w.g))
      if (dead) return
      const quiet = fightSound({ a: T_A, b: T_B, c: T_C, fly: FLY, from: A.h.id, to: B.map(b => b.h.id), len: FIGHT_S })

      fire(A, B[0], T_A); B.slice(1).forEach((b, i) => fire(A, b, T_A + .14 * (i + 1)))
      B.forEach((b, i) => fire(b, A, T_B + .12 * i, .8))
      fire(A, B[0], T_C, 2, true); B.forEach(b => fire(b, A, T_C, 2 / Math.sqrt(n), true))

      // Én ting om gangen: samme bevegelse på samme tid bare én gang (utfordreren skyter på flere)
      acts.sort((a, b) => a.at - b.at).forEach((x, i) => { x.done = acts.slice(0, i).some(y => !y.done && y.who === x.who && y.clip === x.clip && x.at - y.at < .6) })
      const camPos = new T.Vector3(0, 1.6, 7.5), look = new T.Vector3(0, 1.1, 0), wp = new T.Vector3(), wl = new T.Vector3()
      const mid = B.reduce((v, b) => v + b.home, 0) / n, cx = (mid - 2) / 2 + Math.max(0, n - 2) * .4, wide = (n - 1) * .95   // flere motstandere: litt lenger unna og mot høyre, så alle er med
      let t0 = performance.now(), prev = t0, raf = 0, shake = 0, punch = 0, boom = false, ph = 0
      const due = pacer(), frame = now => {
        raf = requestAnimationFrame(frame)
        if (!due(now)) return
        const t = (now - t0) / 1000, real = (now - prev) / 1000, dt = Math.min(.05, real); prev = now
        for (const x of acts) if (!x.done && t >= x.at) { x.done = true; x.who.g.userData.play(x.clip, x.o) }
        for (const w of [A, ...B]) w.g.userData.update(real)
        fx.begin(dt, t)
        for (const w of [A, ...B]) if (w.g.visible) fx.aura(w.h.id, w.g.position, w.face, t > T_C - .9 && t < T_C + FLY ? 1.8 : 1)
        // Opplading: kraften samler seg i hånda før hvert skudd
        const fired = new Set()
        for (const x of shots) {
          const k = (t - x.t0) / FLY
          if (k < -.7 / FLY || (k > 1 && x.hit)) continue
          if (k < .12) x.from.g.userData.hand(x.b, x.from.hand, x.m.foot)
          if (k < 0) { if (!fired.has(x.from)) { fired.add(x.from); fx.charge(x.from.h.id, x.from.hand, 1 + k * FLY / .7, x.meet ? 1.5 : 1) } }
          else if (k <= 1) fx.shot(x.from.h.id, x.from.hand, x.b, k, x.big)
          else {
            x.hit = true
            if (x.meet) { if (!boom) { boom = true; shake = .8; punch = 1; fx.clash([A, ...B].map(w => w.h.id), x.b); for (const w of [A, ...B]) { w.flash.intensity = 30; launch(w, t, .6) } } }
            else { shake = Math.max(shake, .5); punch = 1; fx.hit(x.from.h.id, x.b, 1.25); x.to.flash.intensity = 25; launch(x.to, t, 1 + .25 * Math.max(0, B.indexOf(x.to))) }
          }
        }
        for (const w of [A, ...B]) {
          const s = Math.sign(w.home), u = t - w.at, f = w.f, TAU = Math.PI * 2
          if (w.stage === 1) {
            w.vy -= f.g * dt; w.y += w.vy * dt; w.off += w.vx * dt
            const k = Math.min(1, u * f.g / (2 * f.vy || 1)); if (f.spin && !w.gone) w.turn = f.spin * TAU * k; if (f.yaw) w.yaw = f.yaw * TAU * k
            if (f.gone && !w.gone && u > f.gone[0]) { w.gone = 1; w.stage = 5; w.g.visible = false; fx.poof(w.h.id, w.g.position) }
            else if (w.y <= 0 && w.vy <= 0) {
              w.y = 0; w.turn = 0; w.yaw = f.away ? w.yaw : 0
              if (w.vy < -2) { shake = Math.max(shake, f.land ? .15 : .35); fx.thud(w.g.position, f.land ? .5 : 1) }
              if (f.land) { w.stage = 2; w.vx *= .3; w.g.userData.play('getup', { fade: .1, ...f.land }) }
              else if (f.bounce && w.vy < -2) { w.vy = 1.3; w.vx *= .5 } else { w.vy = 0; w.stage = 2 }
            }
          }
          if (w.stage === 5 && u > f.gone[1]) { w.stage = 1; w.g.visible = true; w.off = w.vx = w.vy = w.turn = 0; w.y = .9; fx.poof(w.h.id, w.g.position.set(w.home, .9, w.z)) }
          if (f.away && w.stage) w.yaw = u < (f.run || RUN) ? Math.PI * Math.min(1, u / .12) : Math.PI * (1 + Math.min(1, (u - f.run) / .15))
          if (w.stage === 2) {
            w.vx *= Math.pow(f.slide || .004, dt); w.off += w.vx * dt; if (f.skid && Math.abs(w.vx) > .5) fx.skid(w.g.position, dt)
            if (f.up && u > f.up) { w.stage = 3; if (f.rise) { fx.land(w.h.id, w.g.position); w.g.userData.play('land', { fade: .12, ...f.rise }) } else w.g.userData.play('getup', { fade: .2, ...f.get }) }
          }
          if ((w.stage === 3 || (w.stage === 2 && !f.up)) && u > (f.run || RUN)) { if (Math.abs(w.off) < .2) free(w, t); else { w.stage = 4; w.from = w.off; w.g.userData.play('run', { loop: true, fade: .12 }) } }
          if (w.stage === 4) { const k = Math.min(1, (u - (f.run || RUN)) / HOME); w.off = w.from * (1 - k * k * (3 - 2 * k)); if (k === 1) { w.yaw = 0; free(w, t) } }
          // Svever mens han lader, og kaster seg fram idet skuddet går
          const mine = w.stage ? null : shots.find(x => x.from === w && t > x.t0 - 1.1 && t < x.t0 + .35), going = mine && Math.abs(t - mine.t0) < .25
          w.lift += ((mine?.m.lift || 0) - w.lift) * (1 - Math.exp(-dt * 6)); w.lunge += ((going ? .55 : 0) - w.lunge) * (1 - Math.exp(-dt * (going ? 14 : 5)))
          // Saltoen går rundt midjen, ikke føttene
          const y = w.y + w.lift, sn = Math.sin(w.turn), cs = Math.cos(w.turn)
          const an = w.face + w.yaw; w.g.rotation.x = -w.turn; w.g.rotation.y = an; w.g.position.set(w.home + w.off - s * w.lunge + sn * Math.sin(an), y + (1 - cs), w.z + sn * Math.cos(an))
          w.flash.intensity *= Math.pow(.03, dt)
        }
        // Kamera: bredt, over skulderen på den som skyter, tett på den som flyr, så motsatt vei, lavt forfra i sammenstøtet, og ut til slutt
        const hA = T_A + FLY, hB = T_B + FLY, hC = T_C + FLY, bx = B.reduce((v, b) => v + b.g.position.x, 0) / n, by = B.reduce((v, b) => v + b.y, 0) / n
        if (t < T_A - .9) { wp.set(cx, 1.35, 6 + wide - t * .5); wl.set(cx, 1.05, 0) }
        else if (t < hA) { wp.set(-3.5, 1.45, 4.1); wl.set(-.3, 1.15, 0) }
        else if (t < T_B - 1.1) { wp.set(bx - 1.6, .8 + by * .4, 4.5 + by * .8 + (n - 1) * 1.1); wl.set(bx - .3, .95 + by * .95, 0) }
        else if (t < hB) { wp.set(mid + 1.5 + (n - 1) * .5 + (bx - mid) * .6, 1.45, 4 + (n - 1) * .9); wl.set(.3 + (bx - mid) * .8, 1.1, 0) }
        else if (t < T_C - 1.4) { wp.set(A.g.position.x + 1.6, .8 + A.y * .4, 4.5 + A.y * .8); wl.set(A.g.position.x + .3, .95 + A.y * .95, 0) }
        else if (t < hC + .9) { wp.set(cx, .75, (t > hC + .1 ? 6.6 : 6.1) + wide); wl.set(cx, t > hC ? 1.25 : 1.5, 0) }
        else { const k = t - hC - .9; wp.set(cx + Math.sin(k * .3) * 1.2, 1.35 + k * .1, 6.9 + wide - Math.min(1.5, k * .55)); wl.set(cx, .85, 0) }
        wp.z *= Math.max(1, 1.6 / cam.aspect)   // smal skjerm: lenger unna, så begge er med
        // Treffet: kameraet rykker inn og slipper sakte ut igjen
        punch *= Math.pow(.03, dt); cam.fov = 36 - punch * 6; cam.updateProjectionMatrix()
        const d = 1 - Math.exp(-dt * ([A, ...B].some(w => w.stage === 1) ? 9 : 4.5)); camPos.lerp(wp, d); look.lerp(wl, d)
        shake = Math.max(0, shake - dt * .9)
        cam.position.set(camPos.x + (Math.random() - .5) * shake, camPos.y + (Math.random() - .5) * shake, camPos.z); cam.lookAt(look)
        const want = t < T_A + 1 ? 1 : t > T_C + 1.5 ? 2 : 0; if (want !== ph) { ph = want; setPhase(want) }
        if (t > FIGHT_S) { cancelAnimationFrame(raf); fin.current() }
        fx.end(); fx.render()
      }
      raf = requestAnimationFrame(frame)
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); quiet?.(); r.dispose(); pm.dispose(); fx.dispose() }
    })()
    return () => { dead = true; stop() }
  }, [])
  if (!it || !left) return null
  return <div className="fight3d" role="dialog" aria-label={`Kamp: ${actName(s, it.type)}`}>
    <canvas ref={ref} />
    {phase === 1 && <p className="fkick" style={{ '--c': left.color }}>{it.power ? `${nm(s, left.id)} bruker ${it.power}` : `${nm(s, left.id)} mot ${nm(s, right[0].id)}`}</p>}
    {phase === 2 && <div className="ftitle"><h2>{actName(s, it.type)}</h2><p>Hvem vinner? Spill på mobilen deres.</p></div>}
    <button className="fskip" onClick={() => fin.current()}>Hopp over</button>
  </div>
}
