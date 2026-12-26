import { useEffect, useRef, useState } from 'react'
import { hero, nm, actName } from './game.js'
import { heroModel } from './hero3d.js'
import { fightSound } from './sound.js'
import './fight3d.css'

// 3D-kamp på storskjermen etter battle-sliden: den som utfordrer lader opp og skyter med kraften sin,
// motstanderne skyter tilbake, og til slutt møtes skuddene på midten i et stort smell. Hvem som vinner,
// avgjøres av aktiviteten etterpå, så scenen ender uavgjort.
export const FIGHT_S = 8.2
// Hvordan hver helts kraft ser ut: lyn, ildkule, kort, klokkering eller røyk
const KIND = { ki: 'bolt', chaos: 'bolt', ign: 'orb', rev: 'orb', wild: 'cards', plan: 'clock', esc: 'smoke' }
const T_A = 1.2, T_B = 2.7, T_C = 4.8, FLY = .55
// Wild Card kaster kortene sine, de andre skyter fra hånda. Tallet er hvor lenge før skuddet bevegelsen må starte.
const ATTACK = { cards: ['throw', .55] }, SHOOT = ['shoot', .12]

const glowTex = T => {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t
}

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
      const ground = new T.Mesh(new T.CircleGeometry(40, 64), new T.MeshStandardMaterial({ color: '#0d0b14', roughness: .35, metalness: .7 }))
      ground.rotation.x = -Math.PI / 2; scene.add(ground)
      const sprite = glowTex(T), loader = new GLTFLoader(), tex = new T.TextureLoader()

      // Plassering: utfordreren til venstre, motstanderne til høyre, vendt mot hverandre på skrå
      const side = async (h, x, z, face) => {
        const g = await heroModel(T, h, { loader, tex, dead: () => dead })
        g.position.set(x, 0, z); g.rotation.y = face; scene.add(g); g.userData.play('guard', { loop: true })
        const col = new T.Color(h.color), rim = new T.PointLight(col, 10, 6, 2); rim.position.set(x - Math.sign(x) * 1.2, 1.8, z - 1); scene.add(rim)
        const flash = new T.PointLight(col, 0, 8, 2); flash.position.set(x, 1.2, z + .6); scene.add(flash)
        const aura = new T.Sprite(new T.SpriteMaterial({ map: sprite, color: col, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); aura.position.set(x + Math.sign(-x) * .45, 1.25, z); scene.add(aura)
        return { h, g, x, z, home: x, flash, aura, col, kind: KIND[h.id] || 'orb', knock: 0, kv: 0, tilt: 0 }
      }
      const A = await side(left, -3, 0, Math.PI / 2 * .62)
      const n = right.length, B = await Promise.all(right.map((h, i) => side(h, 3 + Math.abs(i - (n - 1) / 2) * .35, (i - (n - 1) / 2) * 1.7, -Math.PI / 2 * .62)))
      if (dead) return

      // Skudd: hvert skudd flyr fra den ene til den andre, med glød og hale
      const acts = [], shots = [], sparks = [], NS = 900, sp = new Float32Array(NS * 3), sc = new Float32Array(NS * 3)
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('color', new T.BufferAttribute(sc, 3))
      scene.add(new T.Points(sg, new T.PointsMaterial({ size: .08, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })))
      const spark = (p, col, k, speed = 4) => { for (let i = 0; i < k; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2, v = speed * (.3 + Math.random()); sparks.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * Math.cos(b) * v, vy: Math.sin(b) * v + 1.5, vz: Math.sin(a) * Math.cos(b) * v, life: 1, c: col }) } }
      const lightning = new T.Group(); scene.add(lightning)
      const fire = (from, to, t0, big = 1, meet = false) => {
        const a = new T.Vector3(from.x + Math.sign(-from.x) * .45, 1.25, from.z), b = meet ? new T.Vector3(0, 1.3, (from.z + to.z) / 4) : new T.Vector3(to.x, 1.15, to.z)
        const m = new T.Sprite(new T.SpriteMaterial({ map: sprite, color: from.col, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }))
        m.scale.setScalar(.7 * big); scene.add(m)
        let extra = null
        if (from.kind === 'clock') { extra = new T.Mesh(new T.TorusGeometry(.35 * big, .035 * big, 8, 48), new T.MeshBasicMaterial({ color: '#ffe7a8', transparent: true, blending: T.AdditiveBlending })); scene.add(extra) }
        if (from.kind === 'cards') { extra = new T.Group(); for (let i = 0; i < 4; i++) { const c = new T.Mesh(new T.PlaneGeometry(.22 * big, .32 * big), new T.MeshBasicMaterial({ color: '#fffdf2', side: T.DoubleSide })); c.userData.o = i; extra.add(c) } scene.add(extra) }
        if (extra) extra.visible = false
        acts.push({ who: from, at: t0 - 1.0, clip: 'charge', o: { loop: true, fade: .3 } })
        const [clip, lead] = ATTACK[from.kind] || SHOOT; acts.push({ who: from, at: t0 - lead, clip, o: { fade: .1 } })
        shots.push({ from, to, a, b, m, extra, t0, big, meet, hit: false })
      }
      const knock = (who, k) => { who.kv = k }

      const size = () => { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
      size(); const ro = new ResizeObserver(size); ro.observe(cv)
      const quiet = fightSound({ a: T_A, b: T_B, c: T_C, fly: FLY, bolt: A.kind === 'bolt', n, len: FIGHT_S })

      fire(A, B[0], T_A); B.slice(1).forEach((b, i) => fire(A, b, T_A + .14 * (i + 1)))
      B.forEach((b, i) => fire(b, A, T_B + .12 * i, .8))
      fire(A, B[0], T_C, 2, true); B.forEach(b => fire(b, A, T_C, 2 / Math.sqrt(n), true))

      // Én ting om gangen: samme bevegelse på samme tid bare én gang (utfordreren skyter på flere)
      acts.sort((a, b) => a.at - b.at).forEach((x, i) => { x.done = acts.slice(0, i).some(y => !y.done && y.who === x.who && y.clip === x.clip && x.at - y.at < .6) })
      const camPos = new T.Vector3(0, 1.8, 11), look = new T.Vector3(0, 1.1, 0), wp = new T.Vector3(), wl = new T.Vector3()
      let t0 = performance.now(), prev = t0, raf = 0, shake = 0, boom = false, ph = 0
      const tmp = new T.Vector3()
      const frame = now => {
        raf = requestAnimationFrame(frame)
        const t = (now - t0) / 1000, dt = Math.min(.05, (now - prev) / 1000); prev = now
        for (const x of acts) if (!x.done && t >= x.at) { x.done = true; x.who.g.userData.play(x.clip, x.o) }
        for (const w of [A, ...B]) w.g.userData.update(dt)
        // Opplading: glød foran brystet før hvert skudd
        const charge = (who, at, big) => { const k = t - (at - .6); who.aura.material.opacity = k > 0 && k < .75 ? Math.min(1, k / .5) * .9 : Math.max(0, who.aura.material.opacity - dt * 3); who.aura.scale.setScalar((.4 + Math.min(1, Math.max(0, k) / .6) * 1.1) * big) }
        charge(A, t < T_C - .7 ? T_A : T_C, t < T_C - .7 ? 1 : 1.8); B.forEach(b => charge(b, t < T_C - .7 ? T_B : T_C, t < T_C - .7 ? .8 : 1.4))
        for (const x of shots) {
          const k = (t - x.t0) / FLY
          if (k < 0) continue
          if (k <= 1) {
            const e = k * k * (3 - 2 * k); tmp.lerpVectors(x.a, x.b, e); tmp.y += Math.sin(e * Math.PI) * (x.from.kind === 'cards' ? .5 : .15)
            x.m.position.copy(tmp); x.m.material.opacity = 1; x.m.scale.setScalar((.6 + Math.random() * .25) * x.big)
            if (Math.random() < .9) spark(tmp, x.from.col, 2, .6)
            if (x.extra) { x.extra.visible = true; x.extra.position.copy(tmp); x.extra.rotation.set(t * 6, t * 9, 0); if (x.from.kind === 'cards') x.extra.children.forEach(c => { const o = c.userData.o; c.position.set(Math.cos(t * 9 + o * 1.6) * .3 * x.big, Math.sin(t * 9 + o * 1.6) * .3 * x.big, 0) }) }
          } else if (!x.hit) {
            x.hit = true; x.m.material.opacity = 0; if (x.extra) x.extra.visible = false
            if (x.meet) { if (!boom) { boom = true; shake = .6; spark(x.b, new T.Color('#ffffff'), 160, 7); spark(x.b, A.col, 90, 5); B.forEach(b => spark(x.b, b.col, 90 / n, 5)); A.flash.intensity = 30; B.forEach(b => { b.flash.intensity = 30; knock(b, 1.2) }); knock(A, -1.2); [A, ...B].forEach(w => w.g.userData.play('hit', { fade: .06 })) } }
            else { shake = Math.max(shake, .35); spark(x.b, x.from.col, 70, 4.5); x.to.flash.intensity = 25; knock(x.to, x.to.x > 0 ? 1.6 : -1.6); x.to.g.userData.play('hit', { fade: .06 }) }
          }
        }
        // Lyn for KI-Master og Chaos King: en takket stråle fra hånda mens skuddet flyr
        lightning.clear()
        for (const x of shots) if (x.from.kind === 'bolt' && t > x.t0 && t < x.t0 + FLY + .1) {
          const pts = [], e = Math.min(1, (t - x.t0) / FLY)
          for (let i = 0; i <= 12; i++) { const k = i / 12 * e; tmp.lerpVectors(x.a, x.b, k); pts.push(new T.Vector3(tmp.x + (Math.random() - .5) * .05, tmp.y + (i && i < 12 ? (Math.random() - .5) * .35 : 0), tmp.z + (Math.random() - .5) * .25)) }
          const geo = new T.BufferGeometry().setFromPoints(pts)
          lightning.add(new T.Line(geo, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, blending: T.AdditiveBlending })))
          lightning.add(new T.Line(geo, new T.LineBasicMaterial({ color: x.from.col, transparent: true, opacity: .6, blending: T.AdditiveBlending, linewidth: 3 })))
        }
        // Rekyl og tilbakeslag: den som blir truffet glir bakover og lener seg, så kommer den tilbake
        for (const w of [A, ...B]) {
          w.knock += w.kv * dt * 4; w.kv *= Math.pow(.02, dt); w.knock *= Math.pow(.25, dt)
          w.g.position.x = w.home + w.knock * .5; w.g.rotation.z = -w.knock * .12
          w.flash.intensity *= Math.pow(.03, dt)
        }
        // Gnister
        for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.vy -= 6 * dt; p.x += p.vx * dt; p.y = Math.max(.02, p.y + p.vy * dt); p.z += p.vz * dt; p.life -= dt * 1.1; if (p.life <= 0) sparks.splice(i, 1) }
        if (sparks.length > NS) sparks.splice(0, sparks.length - NS)
        sp.fill(0); sc.fill(0); sparks.forEach((p, i) => { sp.set([p.x, p.y, p.z], i * 3); sc.set([p.c.r * p.life, p.c.g * p.life, p.c.b * p.life], i * 3) })
        sg.attributes.position.needsUpdate = true; sg.attributes.color.needsUpdate = true; sg.setDrawRange(0, sparks.length)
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
        r.render(scene, cam)
      }
      raf = requestAnimationFrame(frame)
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); quiet?.(); r.dispose(); pm.dispose(); sprite.dispose() }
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
