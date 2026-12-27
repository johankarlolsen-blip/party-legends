import { useEffect, useRef, useState } from 'react'
import { nm } from './game.js'
import { heroModel, shadows, pacer, warmUp, pixels, scrap } from './hero3d.js'
import { createFx, floor } from './fx3d.js'
import { assembleSound, assembleNames, soundReady, useSoundReady } from './sound.js'
import './assemble.css'

// Intro før QR-koden: heltene slår ned fra himmelen én og én, i hver sin farge, og står til slutt i ring
// mens kameraet går rundt dem. Helter med ferdig 3D-figur vises i 3D, de andre som plakat til figuren er klar.
// Sangen spilles rett gjennom én gang. GAP er tiden hver helt får: to takter i musikken, lagt så femte helt lander idet orkesteret slår inn (12.35 s). SHOW: når han viser sin egen bevegelse etter landingen
// FALL: så lenge fallet varer, DROP: høyden han kommer fra. Lavt og rolig nok til at han synes på vei ned. PASS: så lenge før neste nedslag kameraet flytter seg dit
const START = 1.22, GAP = 2.783, SHOW = 1, FALL = .7, DROP = 6, PASS = .45, R = 3.4
// Landingen starter så lenge før nedslaget at foten treffer bakken akkurat da
export const LAND = .45
// Hver helt kommer inn på sin måte (bevegelsene ligger i figurfilene). hit: sekundet i bevegelsen der han treffer bakken,
// speed: farten, end: når han går over i hvilestillingen, hold: hvor lenge han blir i nedslaget, fade: hvor lang overgangen er, rise: kommer opp av bakken i stedet for ned fra himmelen
export const ENTRY = {
  ki: { hit: .4, speed: .8, end: 1.1, fade: .9 }, plan: { hit: .6, fade: .55 }, ign: { hit: .8, speed: 1.05, fade: .4 }, chaos: { hit: .7, end: 1.7, fade: .5, show: 99 },
  wild: { hit: 1.65, fade: .4 }, esc: { hit: .1, speed: .8, fade: .5 }, rev: { hit: 1.55, speed: 1.3, end: 3.05, fade: .5, show: 1.3, rise: true },
}
// Tittelen kommer på siste akkord i musikken
const TITLE = .95
export const introLength = n => START + GAP * n - .75 + 4.6
// Tidene lydsporet følger: når hver helt slår ned (hits), når siste helt er ferdig (last), når tittelen kommer, og når introen er slutt
export const introPlan = n => { const hits = Array.from({ length: n }, (_, i) => START + i * GAP), last = hits[n - 1] + GAP - .75; return { hits, last, title: last + TITLE, end: introLength(n) } }

export default function Assemble({ s, onDone }) {
  const ref = useRef(), [cur, setCur] = useState(-1), [title, setTitle] = useState(false), [out, setOut] = useState(false), sound = useSoundReady()
  // got: hvor mange figurer som er hentet. on: scenen er i gang
  const [got, setGot] = useState(0), [on, setOn] = useState(false)
  const heroes = s.heroes, plan = introPlan(heroes.length)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onDone(); return }
    // Alt som må ryddes når introen lukkes, uansett hvor langt den er kommet
    let dead = false; const bin = [], stop = () => bin.splice(0).reverse().forEach(f => f())
    ;(async () => {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
      const cv = ref.current; if (dead || !cv) return
      let r
      // Bildet tegnes via effektene (fx3d.js), som glatter kantene selv, så lerretet trenger ikke gjøre det en gang til
      try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }) } catch { onDone(); return }
      // Skjermkortet får minnet tilbake med en gang, ikke først når nettleseren rydder
      bin.push(() => { r.dispose(); r.forceContextLoss() })
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1
      r.outputColorSpace = THREE.SRGBColorSpace
      // Tåka er tett mens heltene kommer én og én, så de som alt står bak ham i ringen trer tilbake, og letter når alle vises sammen
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#05040a'); scene.fog = new THREE.FogExp2('#05040a', .07); bin.push(() => scrap(scene))
      const pm = new THREE.PMREMGenerator(r); bin.push(() => pm.dispose()); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45
      const cam = new THREE.PerspectiveCamera(38, 1, .1, 200)
      scene.add(new THREE.HemisphereLight('#b9b0ff', '#120a06', .35))
      const key = new THREE.DirectionalLight('#fff0d8', 1.6); key.position.set(4, 9, 6); scene.add(key); shadows(THREE, r, scene, key, { w: 14, d: 16, dark: .6 })

      // Bakken: mørk og blank, med en ring av gull som tennes når alle står
      scene.add(floor(THREE))
      const ringMat = new THREE.MeshBasicMaterial({ color: '#f5b42a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - .06, R + .06, 128), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring)

      // Glør som stiger hele tiden
      const NE = 260, es = []
      for (let i = 0; i < NE; i++) { es.push({ x: (Math.random() - .5) * 30, y: Math.random() * 12, z: (Math.random() - .5) * 30, v: .2 + Math.random() * .6 }) }
      const fx = await createFx(THREE, { r, scene, cam }), gold = new THREE.Color('#ffb54a'), ep = new THREE.Vector3()
      bin.push(() => fx.dispose())
      if (dead) { stop(); return }
      const loader = new GLTFLoader(), tex = new THREE.TextureLoader()
      const slots = heroes.map((h, i) => {
        const a = i * Math.PI * 2 / heroes.length, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
        const g = new THREE.Group(); g.position.copy(dir).multiplyScalar(R); g.rotation.y = a; g.visible = false; scene.add(g)
        const col = fx.colour(h.id)
        // Lys i heltens farge bak og under, så silhuetten får en farget kant
        // Lysene står i scenen fra start med styrke 0: endres antallet underveis, må alle materialene bygges på nytt, og det hakker
        const rim = new THREE.PointLight(col, 0, 6, 2); rim.position.copy(dir).multiplyScalar(R - 1.2).setY(1.7); scene.add(rim)
        // Godt foran og over: heltene lander på kne, og et lys nær hodet brenner ut ansiktet
        const flash = new THREE.PointLight(col, 0, 9, 2); flash.position.copy(dir).multiplyScalar(R + 2.1).setY(2.3); scene.add(flash)
        const slot = { h, a, dir, g, rim, flash, at: plan.hits[i], hit: false, m: null, lv: 1 }
        slot.load = heroModel(THREE, h, { loader, tex, dead: () => dead }).then(m => { slot.m = m; g.add(m); fx.follow(h.id, m); m.userData.ready.then(() => { if (!dead) setGot(x => x + 1) }); return m })
        return slot
      })

      // Store skjermer tegnes ikke skarpere enn skjermkortet klarer jevnt
      const size = () => { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; r.setPixelRatio(pixels(w, h)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fx.size(w, h) }
      size(); const ro = new ResizeObserver(size); ro.observe(cv); bin.push(() => ro.disconnect())

      // Introen starter først når alle figurene er hentet (første gang kan det ta litt tid over nettet)
      await warmUp(fx, scene, slots.map(x => x.load), 90, () => dead)
      // Nettleseren slipper ikke ut lyd før noen har trykket, så introen venter på det og starter med lyd fra første sekund.
      // Den venter bare på sine egne lyder, og ikke lenger enn åtte sekunder etter trykket
      await soundReady(assembleNames(heroes.map(h => h.id)), 8)
      if (dead) { stop(); return }
      const { last, end: END } = plan
      const stopSound = assembleSound(heroes.map(h => h.id), plan.hits, plan.title, END); bin.push(() => stopSound?.())
      const camPos = new THREE.Vector3(0, .5, 16), look = new THREE.Vector3(0, 1, 0), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3(), side = new THREE.Vector3()
      let t0 = performance.now(), prev = t0, raf = 0, shake = 0, shown = -1, titled = false, ended = false, drawn = false
      const due = pacer(), frame = now => {
        raf = requestAnimationFrame(frame)
        if (!due(now)) return
        const t = (now - t0) / 1000, real = (now - prev) / 1000, dt = Math.min(.05, real); prev = now
        if (t > END) { cancelAnimationFrame(raf); onDone(); return }
        // Hvem er i fokus nå. Kameraet blir hos helten til like før den neste slår ned
        const i = slots.findIndex((x, j) => t < x.at + GAP - (j < slots.length - 1 ? PASS : .75))
        const fi = i < 0 ? -1 : i
        if (fi !== shown && fi >= 0 && t > slots[fi].at - .15) { shown = fi; setCur(fi) }
        if (t > last + .3 && shown !== -2) { shown = -2; setCur(-1) }
        scene.fog.density += ((t < last ? .07 : .045) - scene.fog.density) * (1 - Math.exp(-dt * 2))
        fx.begin(dt, t)
        for (const x of slots) {
          const k = t - x.at
          if (k > -FALL) {
            x.g.visible = true
            const f = Math.min(1, (k + FALL) / FALL)
            const e = ENTRY[x.h.id] || ENTRY.plan, sp = e.speed || 1, lead = Math.min(LAND, e.hit / sp)
            // Først stillingen i lufta, så selve landingen, timet så den treffer bakken akkurat på nedslaget
            if (x.m && !x.air) { x.air = true; x.m.userData.play('land', { fade: 0, speed: .0001, t: Math.max(0, e.hit - LAND * sp) }) }
            if (x.m && !x.landed && k > -lead) { x.landed = true; x.m.userData.play('land', { next: 'idle', fade: 0, nextFade: e.fade, speed: sp, t: e.hit + k * sp, end: e.end, hold: e.hold, holdAt: e.hit }) }
            x.g.position.y = k < 0 && !e.rise ? DROP * (1 - f * f) : 0
          }
          x.m?.userData.update(real)
          if (x.m && !x.show && k > ((ENTRY[x.h.id] || ENTRY.plan).show || SHOW)) { x.show = true; x.m.userData.play('cheer', { next: 'idle', fade: .3 }) }
          if (x.m && !x.cheer && t > last + 1.2 + x.a * .08) { x.cheer = true; x.m.userData.play('cheer', { next: 'idle' }) }
          // Den som kommer opp av bakken, står midt i sitt eget nedslag: lyset er svakere, så han ikke blir borte i det
          if (k >= 0 && !x.hit) { x.hit = true; x.rim.intensity = 10; shake = .45; x.flash.intensity = (ENTRY[x.h.id] || ENTRY.plan).rise ? 12 : 22; fx.land(x.h.id, x.g.position) }
          if (x.hit) {
            x.flash.intensity = Math.max(4 + Math.random(), x.flash.intensity * Math.pow(.02, dt))
            // Lyset bak ham er sterkt mens han er alene i bildet. Etterpå dempes det, ellers brenner ryggen ut når han ses bakfra
            if (k > GAP - PASS) x.rim.intensity = Math.max(3, x.rim.intensity * Math.pow(.15, dt))
            // Kraften øker mykt når de jubler til slutt
            x.lv += ((x.cheer && t < last + 3.4 ? 1.7 : 1) - x.lv) * (1 - Math.exp(-dt * 5)); fx.aura(x.h.id, x.g.position, x.a, x.lv)
          }
          else if (k > -FALL) fx.fall(x.h.id, x.g.position, (k + FALL) / FALL)
        }
        for (const e of es) { e.y += e.v * dt; if (e.y > 12) e.y = 0; fx.ember(ep.set(e.x + Math.sin(t * .5 + e.z) * .3, e.y, e.z), gold, .045, 1.6) }
        // Kameraet: lavt sveip inn, så foran hver helt når han lander, til slutt en runde rundt hele gjengen
        if (t < START - .6) { wantPos.set(0, .45, 14 - t * 2); wantLook.set(0, .8, 0) }
        else if (t < last) {
          const x = slots[Math.max(0, fi)], k = t - x.at, d = 4.6 - Math.min(.7, Math.max(0, k) * .4)
          // Litt til siden for helten, så de som står på motsatt side av ringen synes på hver side av ham og ikke rett bak
          wantPos.copy(x.dir).multiplyScalar(R + d).setY(1.2).add(side.set(-x.dir.z, 0, x.dir.x).multiplyScalar(.3 - Math.max(0, k) * .3))
          // Før nedslaget ser kameraet litt opp, men aldri så høyt at bakken er ute av bildet (den som kommer opp av bakken, starter der)
          wantLook.copy(x.dir).multiplyScalar(R).setY(k < 0 && !(ENTRY[x.h.id] || ENTRY.plan).rise ? 1.4 : .9)
        } else {
          const k = t - last, an = slots[slots.length - 1].a + k * .62, rr = 7 + Math.min(4, k * 1.3)
          wantPos.set(Math.sin(an) * rr, 1.1 + Math.min(2.6, k * .7), Math.cos(an) * rr); wantLook.set(0, 1, 0)
          ringMat.opacity = Math.min(1, k / 1.2)
        }
        const damp = 1 - Math.exp(-dt * (t < last ? 5.5 : 2))
        camPos.lerp(wantPos, damp); look.lerp(wantLook, damp)
        shake = Math.max(0, shake - dt)
        cam.position.copy(camPos).add(side.set((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0))
        cam.lookAt(look)
        if (!titled && t > plan.title) { titled = true; setTitle(true) }
        if (!ended && t > END - .9) { ended = true; setOut(true) }
        fx.end(); fx.render()
        // Startbildet blir stående til det første bildet av scenen er tegnet
        if (!drawn) { drawn = true; setOn(true) }
      }
      raf = requestAnimationFrame(frame); bin.push(() => cancelAnimationFrame(raf))
    })().catch(e => { console.error(e); if (!dead) onDone() })   // går noe galt, hoppes introen over i stedet for at skjermen blir stående svart
    return () => { dead = true; stop() }
  }, [])
  const h = cur >= 0 ? heroes[cur] : null
  return <div className={'assemble' + (out ? ' out' : '')} role="dialog" aria-label="Intro">
    <canvas ref={ref} />
    {h && <div className="asname" key={h.id} style={{ '--c': h.color }}><b>{nm(s, h.id)}</b>{h.player && <span>{h.player}</span>}<em>{h.power}</em></div>}
    <div className={'astitle' + (title ? ' on' : '')} aria-hidden={!title}><h1>Party Legends</h1><p>Christmas Edition</p></div>
    {!on && <button className="asstart" autoFocus><h1>Party Legends</h1><p>{!sound ? 'Trykk hvor som helst for å starte' : got < heroes.length ? `Henter heltene … ${got} av ${heroes.length}` : 'Starter …'}</p></button>}
    <button className="asskip" onClick={onDone}>Hopp over</button>
  </div>
}
