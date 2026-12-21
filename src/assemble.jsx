import { useEffect, useRef, useState } from 'react'
import { nm } from './game.js'
import { assembleSound } from './sound.js'
import './assemble.css'

// Intro før QR-koden: heltene slår ned fra himmelen én og én, i hver sin farge, og står til slutt i ring
// mens kameraet går rundt dem. Helter med ferdig 3D-figur vises i 3D, de andre som plakat til figuren er klar.
const START = 1.6, GAP = 2.15, FALL = .45, R = 3.4
export const introLength = n => START + GAP * (n - 1) + 1.4 + 9

export default function Assemble({ s, onDone }) {
  const ref = useRef(), [cur, setCur] = useState(-1), [title, setTitle] = useState(false), [out, setOut] = useState(false)
  const heroes = s.heroes
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onDone(); return }
    let dead = false, stop = () => {}
    ;(async () => {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
      const cv = ref.current; if (dead || !cv) return
      let r
      try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }) } catch { onDone(); return }
      r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1
      r.outputColorSpace = THREE.SRGBColorSpace
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#05040a'); scene.fog = new THREE.FogExp2('#05040a', .045)
      const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45
      const cam = new THREE.PerspectiveCamera(38, 1, .1, 200)
      scene.add(new THREE.HemisphereLight('#b9b0ff', '#120a06', .35))
      const key = new THREE.DirectionalLight('#fff0d8', 1.6); key.position.set(4, 9, 6); scene.add(key)

      // Bakken: mørk og blank, med en ring av gull som tennes når alle står
      const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: '#0d0b14', roughness: .35, metalness: .7 }))
      ground.rotation.x = -Math.PI / 2; scene.add(ground)
      const ringMat = new THREE.MeshBasicMaterial({ color: '#f5b42a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - .06, R + .06, 128), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring)

      // Glør som stiger hele tiden
      const NE = 500, ep = new Float32Array(NE * 3), es = []
      for (let i = 0; i < NE; i++) { es.push({ x: (Math.random() - .5) * 30, y: Math.random() * 12, z: (Math.random() - .5) * 30, v: .2 + Math.random() * .6 }) }
      const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3))
      scene.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: '#ffb54a', size: .05, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })))

      // Hvilke helter har ferdig 3D-figur
      const st = await fetch('/figures/status.json', { cache: 'no-store' }).then(x => x.json()).catch(() => ({}))
      const loader = new GLTFLoader(), tex = new THREE.TextureLoader()
      const slots = heroes.map((h, i) => {
        const a = i * Math.PI * 2 / heroes.length, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
        const g = new THREE.Group(); g.position.copy(dir).multiplyScalar(R); g.rotation.y = a; g.visible = false; scene.add(g)
        const col = new THREE.Color(h.color)
        // Lys i heltens farge bak og under, så silhuetten får en farget kant
        const rim = new THREE.PointLight(col, 10, 6, 2); rim.position.set(0, 1.7, -1.2); g.add(rim)
        const flash = new THREE.PointLight(col, 0, 9, 2); flash.position.set(0, .6, .8); g.add(flash)
        // Lyssøylen han kommer ned i
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, 30, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
        beam.position.copy(g.position).setY(15); scene.add(beam)
        const wave = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
        wave.rotation.x = -Math.PI / 2; wave.position.copy(g.position).setY(.02); scene.add(wave)
        // Plakat til 3D-figuren er klar
        const poster = () => {
          const t = tex.load(h.img); t.colorSpace = THREE.SRGBColorSpace
          const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2), new THREE.MeshBasicMaterial({ color: col })); frame.position.y = 1.1; g.add(frame)
          const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.88), new THREE.MeshBasicMaterial({ map: t })); pic.position.set(0, 1.1, .005); g.add(pic)
          const back = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2), new THREE.MeshStandardMaterial({ color: '#15121f', roughness: .6 })); back.position.set(0, 1.1, -.005); back.rotation.y = Math.PI; g.add(back)
        }
        if (st[h.id]?.state === 'done') loader.load(`/figures/${h.id}.glb?v=${st[h.id].ver || 0}`, gl => { if (!dead) g.add(gl.scene) }, undefined, poster)
        else poster()
        // Gnister ved nedslaget
        const NS = 60, sp = new Float32Array(NS * 3), sv = []
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
        const spm = new THREE.PointsMaterial({ color: col.clone().lerp(new THREE.Color('#ffffff'), .4), size: .09, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
        scene.add(new THREE.Points(sg, spm))
        return { h, a, dir, g, beam, wave, flash, sp, sv, sg, spm, at: START + i * GAP, hit: false }
      })

      const size = () => { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
      size(); const ro = new ResizeObserver(size); ro.observe(cv)

      const last = slots[slots.length - 1].at + 1.4, END = introLength(slots.length)
      const stopSound = assembleSound(slots.map(x => x.at), last + 1.6, END)
      const camPos = new THREE.Vector3(0, .5, 16), look = new THREE.Vector3(0, 1, 0), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3()
      let t0 = performance.now(), prev = t0, raf = 0, shake = 0, shown = -1, titled = false, ended = false
      const frame = now => {
        raf = requestAnimationFrame(frame)
        const t = (now - t0) / 1000, dt = Math.min(.05, (now - prev) / 1000); prev = now
        // Hvem er i fokus nå
        const i = slots.findIndex(x => t < x.at + GAP - .75)
        const fi = i < 0 ? -1 : i
        if (fi !== shown && fi >= 0 && t > slots[fi].at - .15) { shown = fi; setCur(fi) }
        if (t > last && shown !== -2) { shown = -2; setCur(-1) }
        for (const x of slots) {
          const k = t - x.at
          // Søylen lyser opp rett før han kommer, og blekner etterpå
          x.beam.material.opacity = k < -.8 ? 0 : k < 0 ? .3 * (k + .8) / .8 : Math.max(0, .3 - k * .6)
          if (k > -FALL) {
            x.g.visible = true
            const f = Math.min(1, (k + FALL) / FALL)
            x.g.position.y = k < 0 ? 14 * (1 - f * f) : 0
          }
          if (k >= 0 && !x.hit) {
            x.hit = true; shake = .35; x.flash.intensity = 22
            for (let j = 0; j < x.sp.length / 3; j++) { const an = Math.random() * Math.PI * 2, v = 2 + Math.random() * 4; x.sv[j] = [Math.cos(an) * v, 2 + Math.random() * 4, Math.sin(an) * v]; x.sp.set([x.g.position.x, .1, x.g.position.z], j * 3) }
          }
          if (x.hit) {
            x.flash.intensity *= Math.pow(.02, dt)
            const w = Math.min(1, k / .9); x.wave.scale.setScalar(.3 + w * 5); x.wave.material.opacity = .9 * (1 - w)
            x.spm.opacity = Math.max(0, 1 - k / 1.2)
            for (let j = 0; j < x.sv.length; j++) { const v = x.sv[j]; v[1] -= 9.8 * dt; x.sp[j * 3] += v[0] * dt; x.sp[j * 3 + 1] = Math.max(.02, x.sp[j * 3 + 1] + v[1] * dt); x.sp[j * 3 + 2] += v[2] * dt }
            x.sg.attributes.position.needsUpdate = true
          }
        }
        for (let j = 0; j < NE; j++) { const e = es[j]; e.y += e.v * dt; if (e.y > 12) e.y = 0; ep.set([e.x + Math.sin(t * .5 + j) * .3, e.y, e.z], j * 3) }
        eg.attributes.position.needsUpdate = true
        // Kameraet: lavt sveip inn, så foran hver helt når han lander, til slutt en runde rundt hele gjengen
        if (t < START - .6) { wantPos.set(0, .45, 14 - t * 2); wantLook.set(0, .8, 0) }
        else if (t < last) {
          const x = slots[Math.max(0, fi)], k = t - x.at, d = 4.6 - Math.min(.6, Math.max(0, k) * .4)
          wantPos.copy(x.dir).multiplyScalar(R + d).setY(1.2).add(new THREE.Vector3(-x.dir.z, 0, x.dir.x).multiplyScalar(.8))
          wantLook.copy(x.dir).multiplyScalar(R).setY(k < 0 ? 2.4 : 1.05)
        } else {
          const k = t - last, an = slots[slots.length - 1].a + k * .62, rr = 7 + Math.min(4, k * 1.3)
          wantPos.set(Math.sin(an) * rr, 1.1 + Math.min(2.6, k * .7), Math.cos(an) * rr); wantLook.set(0, 1, 0)
          ringMat.opacity = Math.min(1, k / 1.2)
        }
        const damp = 1 - Math.exp(-dt * (t < last ? 5.5 : 2))
        camPos.lerp(wantPos, damp); look.lerp(wantLook, damp)
        shake = Math.max(0, shake - dt)
        cam.position.copy(camPos).add(new THREE.Vector3((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0))
        cam.lookAt(look)
        if (!titled && t > last + 1.6) { titled = true; setTitle(true) }
        if (!ended && t > END - .9) { ended = true; setOut(true) }
        if (t > END) { cancelAnimationFrame(raf); onDone() }
        r.render(scene, cam)
      }
      raf = requestAnimationFrame(frame)
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); stopSound?.(); r.dispose(); pm.dispose() }
    })()
    return () => { dead = true; stop() }
  }, [])
  const h = cur >= 0 ? heroes[cur] : null
  return <div className={'assemble' + (out ? ' out' : '')} role="dialog" aria-label="Intro">
    <canvas ref={ref} />
    {h && <div className="asname" key={h.id} style={{ '--c': h.color }}><b>{nm(s, h.id)}</b>{h.player && <span>{h.player}</span>}<em>{h.power}</em></div>}
    {title && <div className="astitle"><h1>Party Legends</h1><p>Christmas Edition</p></div>}
    <button className="asskip" onClick={onDone}>Hopp over</button>
  </div>
}
