import { useEffect, useRef, useState } from 'react'

// Ekte 3D-VS: ekstrudert metall med fas, speilinger fra et studiomiljø, motlys i heltenes farger
// og et lys som sveiper over overflaten. Slår ned etter `delay` ms og svever rolig etterpå.

// Kantete kursiv V og S, tegnet som flater (ingen font trengs)
const V = [[0, 10], [2.3, 10], [3.6, 3.4], [4.9, 10], [7.2, 10], [4.8, 0], [2.4, 0]]
const S = [[6, 10], [1.2, 10], [0, 8.8], [0, 5.1], [1.2, 3.9], [3.8, 3.9], [3.8, 2.2], [0, 2.2], [0, 0], [4.8, 0], [6, 1.2], [6, 4.9], [4.8, 6.1], [2.2, 6.1], [2.2, 7.8], [6, 7.8]]

export default function VS3D({ a = '#ff3946', b = '#3d7bff', delay = 0, className = '' }) {
  const ref = useRef(), [flat, setFlat] = useState(false)
  useEffect(() => {
    let dead = false, stop = () => {}
    const t0 = performance.now()
    ;(async () => {
      const THREE = await import('three')
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
      const cv = ref.current
      if (dead || !cv) return
      let r
      try { r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' }) } catch { setFlat(true); return }
      r.setPixelRatio(Math.min(devicePixelRatio, 2))
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15
      const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r)
      // Studio med lyslister: gir skarpe refleksbånd som glir over metallet når bokstavene snur seg
      const room = new RoomEnvironment(), strip = (w, h, x, y, z, ry, rz, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(0, ry, rz); room.add(m) }
      strip(30, 1.2, 0, 9, 6, 0, 0, '#ffffff', 14); strip(1.4, 22, -12, 0, 8, .6, 0, '#fff1d6', 10); strip(1, 18, 12, 2, 6, -.6, .3, '#ffd9a0', 9); strip(24, .8, 0, -7, 9, 0, -.1, '#ffffff', 6)
      const env = pm.fromScene(room, .02).texture; scene.environment = env
      const cam = new THREE.PerspectiveCamera(28, 1, .1, 200); cam.position.set(0, 0, 44)

      const shape = (pts, dx) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => { const X = x + dx + y * .26; i ? s.lineTo(X, y) : s.moveTo(X, y) }); s.closePath(); return s }
      const geo = new THREE.ExtrudeGeometry([shape(V, 0), shape(S, 7.7)], { depth: 2.2, bevelEnabled: true, bevelThickness: .45, bevelSize: .26, bevelSegments: 5, curveSegments: 1 })
      geo.center()
      const face = new THREE.MeshPhysicalMaterial({ color: '#ffc95e', metalness: 1, roughness: .2, clearcoat: 1, clearcoatRoughness: .08 })
      const side = new THREE.MeshPhysicalMaterial({ color: '#9b1426', metalness: .9, roughness: .3, clearcoat: .6, emissive: '#3a0008', emissiveIntensity: .4 })
      const mesh = new THREE.Mesh(geo, [face, side]); scene.add(mesh)

      const key = new THREE.DirectionalLight('#fff4e0', 2.2); key.position.set(-6, 10, 14); scene.add(key)
      const ra = new THREE.PointLight(a, 900, 60, 2); ra.position.set(-14, 2, -4); scene.add(ra)
      const rb = new THREE.PointLight(b, 900, 60, 2); rb.position.set(14, -2, -4); scene.add(rb)
      const sweep = new THREE.PointLight('#ffffff', 0, 40, 2); scene.add(sweep)

      const size = () => { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; r.setSize(w, h, false); cam.aspect = w / h; cam.position.z = 50 * Math.max(1, 1.25 / cam.aspect); cam.updateProjectionMatrix() }
      size(); const ro = new ResizeObserver(size); ro.observe(cv)

      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      const ease = k => 1 - Math.pow(1 - k, 3)
      let raf = 0
      const frame = now => {
        // VS-en på arenasiden tegnes ikke mens introen eller en kamp dekker den (den i battle-sliden ligger utenfor main og går som før)
        if (cv.closest('main') && document.querySelector('.assemble,.fight3d')) { raf = requestAnimationFrame(frame); return }
        const t = (now - t0) / 1000 - delay / 1000, hit = t - .32
        if (t < 0) { mesh.visible = false } else {
          mesh.visible = true
          // Slaget: kommer fra kameraet, snurrer inn og stopper hardt
          const k = Math.min(t / .32, 1), e = ease(k)
          mesh.position.z = 30 * (1 - e)
          mesh.rotation.z = -.5 * (1 - e)
          mesh.rotation.x = -.9 * (1 - e) + Math.sin(t * .7) * .07
          mesh.rotation.y = 1.4 * (1 - e) + (k === 1 ? Math.sin((t - .32) * 1.1) * .34 : 0)
          // Rystelse rett etter treffet
          const sh = hit > 0 ? Math.max(0, .5 - hit) * 1.6 : 0
          cam.position.x = (Math.random() - .5) * sh; cam.position.y = (Math.random() - .5) * sh
          // Lyssveip over metallet annenhvert sekund, og et kraftig blink i treffet
          const c = (t % 2.4) / 2.4
          sweep.position.set(-26 + c * 52, 6 - c * 8, 9); sweep.intensity = 2400 * Math.sin(Math.min(c * 1.4, 1) * Math.PI)
          face.emissive.set('#ffb340'); face.emissiveIntensity = hit > 0 ? Math.max(0, .9 - hit * 2.2) : 0
          const p = 1 + Math.sin(t * 3) * .15; ra.intensity = 900 * p; rb.intensity = 900 * (2 - p)
        }
        r.render(scene, cam)
        if (!still || t < 1) raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
      const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(frame) }
      document.addEventListener('visibilitychange', vis)
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); geo.dispose(); face.dispose(); side.dispose(); env.dispose(); pm.dispose(); r.dispose(); r.forceContextLoss() }
    })()
    return () => { dead = true; stop() }
  }, [a, b, delay])
  // Skjermer uten 3D får bokstavene som vanlig tekst
  if (flat) return <b className="vsflat">VS</b>
  return <canvas ref={ref} className={'vs3d ' + className} aria-hidden="true" />
}
