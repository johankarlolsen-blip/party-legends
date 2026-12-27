// Felles for 3D-scenene: henter en helts ferdige 3D-figur med bevegelser, eller lager en plakat i heltens farge til figuren er klar.
// Hentes på nytt hver gang, så nye figurer dukker opp uten at storskjermen må lastes inn på nytt
export const figureStatus = () => fetch('/figures/status.json', { cache: 'no-store' }).then(x => x.json()).catch(() => ({}))

// Venter til figurene er lastet (men aldri lenger enn max sekunder), og tegner alt én gang, så scenen ikke hakker når den starter
export async function warmUp(fx, scene, models, max = 15) {
  await Promise.race([Promise.all(models.map(async m => (await m).userData.ready)), new Promise(f => setTimeout(f, max * 1000))])
  const off = []; scene.traverse(o => { if (!o.visible) { off.push(o); o.visible = true } })
  fx.warm(); off.forEach(o => { o.visible = false })
  // Skjermkortet bygger ferdig i bakgrunnen etterpå. Vent til skjermen går jevnt igjen, ellers fryser scenen rett etter start
  await Promise.race([new Promise(f => setTimeout(f, 3000)), new Promise(f => {
    let prev = performance.now(), ok = 0
    const tick = () => { const n = performance.now(); ok = n - prev < 30 ? ok + 1 : 0; prev = n; ok > 8 ? f() : requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })])
}

// Jevn takt på alle skjermer: tegner hvert, annethvert eller tredjehvert skjermbilde, så avstanden mellom bildene alltid er lik (120 i sekundet på 240 og 360 Hz).
// Klarer ikke maskinen farten, går den ned et hakk og blir der, for jevnt er finere enn fort. Aldri under 60 i sekundet
export function pacer(min = 6.9) {
  let last = 0, per = 0, prev = -1e9, n = 0, late = 0
  return now => {
    const d = now - last; last = now
    if (d > 1 && d < 40) per = per ? per + (Math.min(d, per * 1.5) - per) * .05 : d
    const step = per * Math.ceil(min / per - .1), gap = now - prev
    if (gap < step - per / 2) return false
    prev = now; n++; if (gap > step * 1.4) late++
    if (n === 90) { if (late > 18 && step + per < 17) min = step + per * .5; n = late = 0 }
    return true
  }
}

// Gir en gruppe med føttene i origo. Figuren ser mot +Z. Plakaten står på samme sted, 2 m høy.
// Bevegelser i figurfila: idle, guard, land, cheer (intro), shoot, super, fall, getup, run (kamp).
//   g.userData.play(navn, { loop, next, fade, nextFade, speed, at, t, end }): bytter mykt til bevegelsen, og går videre til next når den er ferdig
//     at er startpunktet som andel av bevegelsen, t er det samme i sekunder, end er sekundet der den går videre til next før den er ferdig,
//     hold strekker biten fra holdAt til end så den varer så mange sekunder (en stilling som holdes)
//   g.userData.ready: løftet innfris når figuren eller plakaten er på plass
//   g.userData.update(dt): må kalles hvert bilde
// Begge er trygge å kalle før figuren er lastet, og på plakater (da skjer ingenting).
export async function heroModel(T, h, { loader, tex, dead = () => false } = {}) {
  const st = await figureStatus(), g = new T.Group(), col = new T.Color(h.color)
  let mixer = null, clips = {}, cur = null, last = ['idle', {}]
  const play = (name, o = {}) => {
    last = [name, o]
    const clip = clips[name]; if (!mixer || !clip) return
    const { loop = false, next = 'guard', fade = .18, nextFade = .3, speed = 1, at = 0, t, end = 0, hold = 0, holdAt = 0 } = o, a = mixer.clipAction(clip)
    if (loop && cur === a) return
    a.reset(); a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, loop ? Infinity : 1); a.clampWhenFinished = true; a.timeScale = speed; a.time = t ?? at * clip.duration
    a.userEnd = end; a.userHold = hold; a.userHoldAt = holdAt; a.userGo = () => play(next, { loop: true, fade: nextFade })
    a.userNext = loop ? null : next; a.userFade = nextFade
    if (cur && cur !== a) { a.crossFadeFrom(cur, fade, false) }
    a.play(); cur = a
  }
  // Hånda som peker lengst mot målet, i verden. Uten skjelett: et punkt foran brystet
  const hands = [], feet = []
  g.userData.hand = (to, out, foot) => {
    let best = -Infinity; const v = new T.Vector3(), dir = new T.Vector3().subVectors(to, g.getWorldPosition(new T.Vector3())).setY(0).normalize()
    const from = foot ? feet : hands
    if (!from.length) return g.getWorldPosition(out).addScaledVector(dir, .5).setY(1.25)
    for (const b of from) { b.getWorldPosition(v); const k = v.dot(dir) + v.y * .3; if (k > best) { best = k; out.copy(v) } }
    return out.addScaledVector(dir, .12)
  }
  // Ryggen midt mellom skuldrene, retningen mot venstre skulder, og retningen opp langs ryggraden. false uten skjelett
  const bone = {}, va = new T.Vector3()
  g.userData.back = (p, right, up) => {
    if (!bone.upperarm_l || !bone.upperarm_r || !bone.pelvis) return false
    bone.upperarm_l.getWorldPosition(p); bone.upperarm_r.getWorldPosition(va); right.subVectors(p, va).normalize(); p.add(va).multiplyScalar(.5)
    bone.pelvis.getWorldPosition(va); up.subVectors(p, va).normalize(); return true
  }
  let ok; g.userData.ready = new Promise(r => { ok = r })
  g.userData.play = play; g.userData.update = dt => { mixer?.update(dt); if (cur?.userHold && cur.time >= cur.userHoldAt) { cur.timeScale = (cur.userEnd - cur.userHoldAt) / cur.userHold; cur.userHold = 0 }
    if (cur?.userEnd && cur.time >= cur.userEnd) { cur.userEnd = 0; cur.userGo() } }
  const poster = () => {
    const t = tex.load(h.img); t.colorSpace = T.SRGBColorSpace
    const frame = new T.Mesh(new T.PlaneGeometry(1.5, 2), new T.MeshBasicMaterial({ color: col })); frame.position.y = 1.1; g.add(frame)
    const pic = new T.Mesh(new T.PlaneGeometry(1.38, 1.88), new T.MeshBasicMaterial({ map: t })); pic.position.set(0, 1.1, .005); g.add(pic)
    const back = new T.Mesh(new T.PlaneGeometry(1.5, 2), new T.MeshStandardMaterial({ color: '#15121f', roughness: .6 })); back.position.set(0, 1.1, -.005); back.rotation.y = Math.PI; g.add(back)
    g.userData.poster = true; ok()
  }
  if (st[h.id]?.state === 'done') loader.load(`/figures/${h.id}.glb?v=${st[h.id].ver || 0}`, gl => {
    if (dead()) { ok(); return }
    // Figuren beveger seg utenfor boksen den ble laget i, så den må ikke sorteres bort når boksen er utenfor bildet
    gl.scene.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; if (/^hand_[lr]$/.test(o.name)) hands.push(o); if (/^foot_[lr]$/.test(o.name)) feet.push(o); if (/^(upperarm_[lr]|pelvis)$/.test(o.name)) bone[o.name] = o })
    g.add(gl.scene)
    if (gl.animations.length) {
      clips = Object.fromEntries(gl.animations.map(a => [a.name, a])); mixer = new T.AnimationMixer(gl.scene)
      mixer.addEventListener('finished', e => { if (e.action === cur && e.action.userNext) play(e.action.userNext, { loop: true, fade: e.action.userFade }) })
      play(...last); mixer.update(0)
    }
    ok()
  }, undefined, poster)
  else poster()
  return g
}
