import { useEffect, useRef, useState } from 'react'
import { hero, nm, actName } from './game.js'
import { heroModel, warmUp } from './hero3d.js'
import { createFx, floor } from './fx3d.js'
import { fightSound } from './sound.js'
import './fight3d.css'

// 3D-kamp på storskjermen etter battle-sliden: den som utfordrer lader opp og skyter med kraften sin,
// motstanderne skyter tilbake, og til slutt møtes skuddene på midten i et stort smell. Hvem som vinner,
// avgjøres av aktiviteten etterpå, så scenen ender uavgjort.
export const FIGHT_S = 8.2
const T_A = 1.2, T_B = 2.7, T_C = 4.8, FLY = .55
// Wild Card kaster kortene sine, de andre skyter fra hånda. Tallet er hvor lenge før skuddet bevegelsen må starte.
const ATTACK = { wild: ['throw', .55] }, SHOOT = ['shoot', .12]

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
      r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.toneMapping = T.ACESFilmicToneMapping; r.outputColorSpace = T.SRGBColorSpace
      const scene = new T.Scene(); scene.background = new T.Color('#06050b'); scene.fog = new T.FogExp2('#06050b', .05)
      const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45
      scene.add(new T.HemisphereLight('#b9b0ff', '#120a06', .35))
      const key = new T.DirectionalLight('#fff0d8', 1.5); key.position.set(0, 9, 7); scene.add(key)
      const cam = new T.PerspectiveCamera(36, 1, .1, 200)
      scene.add(floor(T))
      const fx = await createFx(T, { r, scene, cam }), loader = new GLTFLoader(), tex = new T.TextureLoader()
      if (dead) { fx.dispose(); r.dispose(); pm.dispose(); return }

      // Plassering: utfordreren til venstre, motstanderne til høyre, vendt mot hverandre på skrå
      const side = async (h, x, z, face) => {
        const g = await heroModel(T, h, { loader, tex, dead: () => dead })
        fx.follow(h.id, g); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g); g.userData.play('guard', { loop: true })
        const col = fx.colour(h.id), rim = new T.PointLight(col, 10, 6, 2); rim.position.set(x - Math.sign(x) * 1.2, 1.8, z - 1); scene.add(rim)
        const flash = new T.PointLight(col, 0, 8, 2); flash.position.set(x * .55, 2, z + 2); scene.add(flash)
        return { h, g, x, z, home: x, face, flash, hand: new T.Vector3(), col, knock: 0, kv: 0, tilt: 0 }
      }
      const A = await side(left, -3, 0, Math.PI / 2 * .62)
      const n = right.length, B = await Promise.all(right.map((h, i) => side(h, 3 + Math.abs(i - (n - 1) / 2) * .35, (i - (n - 1) / 2) * 1.7, -Math.PI / 2 * .62)))
      if (dead) return

      // Skudd: hvert skudd flyr fra den ene til den andre, med glød og hale
      const acts = [], shots = []
      const fire = (from, to, t0, big = 1, meet = false) => {
        const b = meet ? new T.Vector3(0, 1.3, (from.z + to.z) / 4) : new T.Vector3(to.x, 1.15, to.z)
        acts.push({ who: from, at: t0 - 1.0, clip: 'charge', o: { loop: true, fade: .3 } })
        const [clip, lead] = ATTACK[from.h.id] || SHOOT; acts.push({ who: from, at: t0 - lead, clip, o: { fade: .1 } })
        shots.push({ from, to, b, t0, big, meet, hit: false })
      }
      const knock = (who, k) => { who.kv = k }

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
      const camPos = new T.Vector3(0, 1.8, 11), look = new T.Vector3(0, 1.1, 0), wp = new T.Vector3(), wl = new T.Vector3()
      let t0 = performance.now(), prev = t0, raf = 0, shake = 0, boom = false, ph = 0
      const frame = now => {
        raf = requestAnimationFrame(frame)
        if (now - prev < 12) return   // Høyst ca. 80 bilder i sekundet, ellers fylles skjermkortet opp og det hakker
        const t = (now - t0) / 1000, real = (now - prev) / 1000, dt = Math.min(.05, real); prev = now
        for (const x of acts) if (!x.done && t >= x.at) { x.done = true; x.who.g.userData.play(x.clip, x.o) }
        for (const w of [A, ...B]) w.g.userData.update(real)
        fx.begin(dt, t)
        for (const w of [A, ...B]) fx.aura(w.h.id, w.g.position, w.face, t > T_C - .9 && t < T_C + FLY ? 1.8 : 1)
        // Opplading: kraften samler seg i hånda før hvert skudd
        const fired = new Set()
        for (const x of shots) {
          const k = (t - x.t0) / FLY
          if (k < -.7 / FLY || (k > 1 && x.hit)) continue
          x.from.g.userData.hand(x.b, x.from.hand)
          if (k < 0) { if (!fired.has(x.from)) { fired.add(x.from); fx.charge(x.from.h.id, x.from.hand, 1 + k * FLY / .7, x.meet ? 1.5 : 1) } }
          else if (k <= 1) fx.shot(x.from.h.id, x.from.hand, x.b, k, x.big)
          else {
            x.hit = true
            if (x.meet) { if (!boom) { boom = true; shake = .7; fx.clash([A, ...B].map(w => w.h.id), x.b); A.flash.intensity = 30; B.forEach(b => { b.flash.intensity = 30; knock(b, 1.2) }); knock(A, -1.2); [A, ...B].forEach(w => w.g.userData.play('hit', { fade: .06 })) } }
            else { shake = Math.max(shake, .35); fx.hit(x.from.h.id, x.b); x.to.flash.intensity = 25; knock(x.to, x.to.x > 0 ? 1.6 : -1.6); x.to.g.userData.play('hit', { fade: .06 }) }
          }
        }
        // Rekyl og tilbakeslag: den som blir truffet glir bakover og lener seg, så kommer den tilbake
        for (const w of [A, ...B]) {
          w.knock += w.kv * dt * 4; w.kv *= Math.pow(.02, dt); w.knock *= Math.pow(.25, dt)
          w.g.position.x = w.home + w.knock * .5; w.g.rotation.z = -w.knock * .12
          w.flash.intensity *= Math.pow(.03, dt)
        }
        // Kamera: bredt, over skulderen på den som skyter, lavt forfra i sammenstøtet, og opp og ut til slutt
        if (t < T_A - .7) { wp.set(0, 1.4, 9 - t); wl.set(0, 1.1, 0) }
        else if (t < T_B - .5) { wp.set(-5.6, 1.7, 4.6); wl.set(-.3, 1.15, 0) }
        else if (t < T_C - .9) { wp.set(5.6, 1.7, 4.6); wl.set(.3, 1.15, 0) }
        else if (t < T_C + .9) { wp.set(0, .8, 6.2); wl.set(0, 1.3, 0) }
        else { const k = t - T_C - .9; wp.set(Math.sin(k * .3) * 2, 1.6 + k * .5, 8 + k * 1.2); wl.set(0, 1.1, 0) }
        const d = 1 - Math.exp(-dt * 4); camPos.lerp(wp, d); look.lerp(wl, d)
        shake = Math.max(0, shake - dt * .9)
        cam.position.set(camPos.x + (Math.random() - .5) * shake, camPos.y + (Math.random() - .5) * shake, camPos.z); cam.lookAt(look)
        const want = t < 2.4 ? 1 : t > T_C + 1.2 ? 2 : 0; if (want !== ph) { ph = want; setPhase(want) }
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
