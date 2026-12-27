import { useEffect, useRef } from 'react'

// Filmscene bak storskjermen: gnister som stiger, støv i lufta og to lyskastere som sveiper.
// Three.js lastes først her, så mobilene slipper å hente den.
const glow = (T, stops) => {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  stops.forEach(([o, col]) => r.addColorStop(o, col)); g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t
}
const beam = T => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256
  const g = c.getContext('2d'), x = g.createLinearGradient(0, 0, 64, 0)
  x.addColorStop(0, 'rgba(255,255,255,0)'); x.addColorStop(.5, 'rgba(255,255,255,1)'); x.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = x; g.fillRect(0, 0, 64, 256)
  g.globalCompositeOperation = 'destination-in'; const y = g.createLinearGradient(0, 0, 0, 256)
  y.addColorStop(0, 'rgba(0,0,0,1)'); y.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = y; g.fillRect(0, 0, 64, 256)
  return new T.CanvasTexture(c)
}

export default function Stage() {
  const ref = useRef()
  useEffect(() => {
    let off = false, end = () => {}
    import('three').then(T => {
      if (off || !ref.current) return
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches
      const r = new T.WebGLRenderer({ canvas: ref.current, alpha: true, antialias: false, powerPreference: 'low-power' })
      r.setPixelRatio(Math.min(devicePixelRatio, 1.5))
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.1, 200); cam.position.set(0, 0, 32)

      // Gnister: varme farger, noen kalde
      const N = 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), speed = new Float32Array(N)
      const pal = ['#ffd36b', '#ffb02e', '#ff7a1a', '#e4222f', '#fff1c1', '#6fa8ff'].map(h => new T.Color(h))
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() - .5) * 90; pos[i * 3 + 1] = (Math.random() - .5) * 60; pos[i * 3 + 2] = -40 + Math.random() * 50
        const c = pal[Math.random() < .12 ? 5 : Math.floor(Math.random() * 5)]; col.set([c.r, c.g, c.b], i * 3); speed[i] = .02 + Math.random() * .06
      }
      const gEmb = new T.BufferGeometry(); gEmb.setAttribute('position', new T.BufferAttribute(pos, 3)); gEmb.setAttribute('color', new T.BufferAttribute(col, 3))
      const sprite = glow(T, [[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']])
      const embers = new T.Points(gEmb, new T.PointsMaterial({ size: .9, map: sprite, vertexColors: true, transparent: true, opacity: .85, depthWrite: false, blending: T.AdditiveBlending }))
      scene.add(embers)

      // Støv: store, svake flekker langt bak
      const M = 60, dpos = new Float32Array(M * 3)
      for (let i = 0; i < M; i++) { dpos[i * 3] = (Math.random() - .5) * 120; dpos[i * 3 + 1] = (Math.random() - .5) * 70; dpos[i * 3 + 2] = -60 + Math.random() * 20 }
      const gDust = new T.BufferGeometry(); gDust.setAttribute('position', new T.BufferAttribute(dpos, 3))
      const dust = new T.Points(gDust, new T.PointsMaterial({ size: 14, map: sprite, color: '#3b2a7a', transparent: true, opacity: .35, depthWrite: false, blending: T.AdditiveBlending }))
      scene.add(dust)

      // Lyskastere fra hjørnene nede, som på en premiere
      const bt = beam(T), beams = [['#f5c451', -30, -.42], ['#5d8dff', 30, .42], ['#ff4a5a', 0, 0]].map(([c, x, a], i) => {
        const m = new T.Mesh(new T.PlaneGeometry(i === 2 ? 10 : 16, 120), new T.MeshBasicMaterial({ map: bt, color: c, transparent: true, opacity: i === 2 ? .05 : .11, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }))
        m.geometry.translate(0, 60, 0); m.position.set(x, -38, -30); m.rotation.z = a; m.userData = { a, ph: i * 2.1 }; scene.add(m); return m
      })

      const size = () => { const w = innerWidth, h = innerHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
      size(); addEventListener('resize', size)
      let raf = 0, t0 = performance.now()
      const frame = now => {
        raf = requestAnimationFrame(frame); if (document.hidden || document.querySelector('.assemble,.fight3d,.qrscreen')) return
        const t = (now - t0) / 1000, p = gEmb.attributes.position.array
        for (let i = 0; i < N; i++) { p[i * 3 + 1] += speed[i]; p[i * 3] += Math.sin(t * .6 + i) * .008; if (p[i * 3 + 1] > 32) { p[i * 3 + 1] = -32; p[i * 3] = (Math.random() - .5) * 90 } }
        gEmb.attributes.position.needsUpdate = true
        beams.forEach(b => { b.rotation.z = b.userData.a + Math.sin(t * .25 + b.userData.ph) * .22 })
        dust.rotation.z = t * .01; cam.position.x = Math.sin(t * .08) * 2; cam.lookAt(0, 0, 0)
        r.render(scene, cam)
      }
      if (still) r.render(scene, cam); else raf = requestAnimationFrame(frame)
      end = () => { cancelAnimationFrame(raf); removeEventListener('resize', size); r.dispose(); [gEmb, gDust].forEach(g => g.dispose()); sprite.dispose(); bt.dispose() }
    }).catch(() => { /* uten 3D er bakgrunnen bare mørk */ })
    return () => { off = true; end() }
  }, [])
  return <canvas ref={ref} className="stage" aria-hidden="true" />
}
