// Felles for 3D-scenene: henter en helts ferdige 3D-figur med bevegelser, eller lager en plakat i heltens farge til figuren er klar.
// Hentes på nytt for hver scene, så nye figurer dukker opp uten at storskjermen må lastes inn på nytt.
// Svikter nettet et øyeblikk, brukes det forrige svaret, så heltene ikke blir til plakater midt i festen
let stat = null, statAt = -1e9, statOk = null
export const figureStatus = () => {
  if (stat && performance.now() - statAt < 4000) return stat
  statAt = performance.now()
  return stat = fetch('/figures/status.json', { cache: 'no-store', signal: AbortSignal.timeout?.(4000) }).then(x => x.json()).then(x => statOk = x).catch(() => statOk || {})
}
// Figurfilene hentes én gang og ligger i minnet, så hver kamp starter uten å vente på nettet. Kommer det en ny utgave av en figur, byttes den ut
const files = new Map()
const figureFile = (id, ver = 0) => {
  if (files.get(id)?.ver !== ver) {
    const f = { ver, data: fetch(`/figures/${id}.glb?v=${ver}`).then(x => { if (!x.ok) throw new Error(`figures/${id}.glb: ${x.status}`); return x.arrayBuffer() }) }
    files.set(id, f); f.data.catch(() => { if (files.get(id) === f) files.delete(id) })
  }
  return files.get(id).data
}
// Henter figurene på forhånd (battle-sliden kaller denne, så kampen er klar når sliden er ferdig)
export const preload = async ids => { const st = await figureStatus(); await Promise.all(ids.map(id => st[id]?.state === 'done' && figureFile(id, st[id].ver).catch(() => {}))) }

// Venter til figurene er lastet (men aldri lenger enn max sekunder), og tegner alt én gang, så scenen ikke hakker når den starter
export async function warmUp(fx, scene, models, max = 15, dead = () => false) {
  await Promise.race([Promise.all(models.map(async m => (await m).userData.ready)), new Promise(f => setTimeout(f, max * 1000))])
  if (dead()) return
  const off = []; scene.traverse(o => { if (!o.visible) { off.push(o); o.visible = true } })
  // Det tunge gjøres klart i bakgrunnen og litt etter litt (programmer og bilder), så selve første bildet under blir kort.
  // Går noe av det galt, gjør første bildet hele jobben, som før
  try { await Promise.all([fx.compile?.(), fx.upload?.(dead)]) } catch { /* første bildet tar det */ }
  if (dead()) { off.forEach(o => { o.visible = false }); return }
  fx.warm(); off.forEach(o => { o.visible = false })
  // Skjermkortet bygger ferdig i bakgrunnen etterpå. Vent til skjermen går jevnt igjen, ellers fryser scenen rett etter start.
  // Jevnt = ni bilder på rad i skjermens egen takt (den korteste avstanden som er sett), så det virker på 30 Hz også
  let over = false
  await Promise.race([new Promise(f => setTimeout(f, 3000)), new Promise(f => {
    let prev = performance.now(), ok = 0, best = 50
    const tick = () => { if (over) return; const n = performance.now(), d = n - prev; prev = n; if (d > 3) best = Math.min(best, d); ok = d < Math.max(30, best * 1.5) ? ok + 1 : 0; ok > 8 ? f() : requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })])
  over = true
}

// Skygger på gulvet, så heltene står støtt og ikke ser ut til å sveve. light: lyset som kaster dem. w/d: bredden og dybden (sett fra lyset) på området
// heltene rører seg i, i meter: jo mindre, jo skarpere skygge. Gulvet i scenene er for det meste bare lys (additivt) og kan ikke bli mørkere selv,
// så skyggen legges på en egen gjennomsiktig flate rett over det. dark: hvor mørk den er. Gir flata
export const shadows = (T, r, scene, light, { w = 14, d = 10, dark = .5 } = {}) => {
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
  light.castShadow = true; const s = light.shadow, c = s.camera
  c.left = -w / 2; c.right = w / 2; c.top = d / 2; c.bottom = -d / 2; c.near = .5; c.far = 45; c.updateProjectionMatrix()
  s.mapSize.set(2048, 2048); s.radius = 3.5; s.bias = -.0004; s.normalBias = .03
  const m = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ color: '#030208', opacity: dark, depthWrite: false }))
  m.rotation.x = -Math.PI / 2; m.position.y = .006; m.receiveShadow = true; m.renderOrder = -.5; scene.add(m); return m
}

// Jevn takt på alle skjermer: tegner hvert, annethvert eller tredjehvert skjermbilde, så avstanden mellom bildene alltid er lik (120 i sekundet på 240 og 360 Hz).
// Så skarpt scenen tegnes: aldri mer enn 1,75 ganger skjermens punkter, og aldri flere enn 3,7 millioner i alt.
// En 4K-skjerm tegnes da som 2560 x 1440 og skaleres opp, i stedet for at skjermkortet må fylle fire ganger så mange punkter
export const pixels = (w, h) => Math.min(devicePixelRatio, 1.75, Math.sqrt(3.7e6 / (w * h)))

// Rydder alt i scenen: former, materialer og bilder. Bildene i figurfilene må lukkes for hånd, ellers blir de liggende i minnet til nettleseren rydder
export const scrap = scene => scene.traverse(o => {
  o.geometry?.dispose()
  for (const m of [].concat(o.material || [])) { for (const k in m) { const v = m[k]; if (v?.isTexture) { v.source?.data?.close?.(); v.dispose() } } m.dispose() }
})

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
// Bevegelser i figurfila: idle, guard, land, cheer (intro), shoot, super, fall, getup, run (kamp),
//   og wave, taunt, dance, special (hver helt sin egen), block, hit, power, victory, dodge (QR-skjermen og kampen).
//   g.userData.play(navn, { loop, next, fade, nextFade, speed, at, t, end }): bytter mykt til bevegelsen, og går videre til next når den er ferdig
//     at er startpunktet som andel av bevegelsen, t er det samme i sekunder, end er sekundet der den går videre til next før den er ferdig,
//     hold strekker biten fra holdAt til end så den varer så mange sekunder (en stilling som holdes)
//   g.userData.weight(navn): hvor mye av stillingen akkurat nå som kommer fra den bevegelsen (0 til 1)
//   g.userData.length(navn): hvor mange sekunder bevegelsen varer, 0 hvis figuren ikke har den (eldre figurfiler og plakater)
//   g.userData.ready: løftet innfris når figuren eller plakaten er på plass
//   g.userData.update(dt): må kalles hvert bilde
// Alle er trygge å kalle før figuren er lastet, og på plakater (da skjer ingenting).
// phase (0 til 1): hvor i takten bevegelser som går i ring starter, så flere helter ved siden av hverandre ikke beveger seg helt likt
export async function heroModel(T, h, { loader, tex, dead = () => false, floor = null, phase = 0 } = {}) {
  const st = await figureStatus(), g = new T.Group(), col = new T.Color(h.color)
  let mixer = null, clips = {}, cur = null, last = ['idle', {}]
  // Bevegelsene som er med i blandingen akkurat nå: w er styrken, v er hvor fort den endres. Summen er alltid 1,
  // og hver bevegelse tones fra den styrken den faktisk har, også når en ny starter midt i en overgang
  const mix = new Map()
  const play = (name, o = {}) => {
    last = [name, o]
    const clip = clips[name]; if (!mixer || !clip) return
    const { loop = false, next = 'guard', fade = .18, nextFade = .3, speed = 1, at = loop ? phase : 0, t, end = 0, hold = 0, holdAt = 0 } = o, a = mixer.clipAction(clip)
    if (loop && cur === a) return
    let sum = 0
    for (const [x, m] of mix) if (x !== a) { if (fade > 0) { sum += m.w; m.v = -m.w / fade } else { x.stop(); mix.delete(x) } }
    // En bevegelse i ring som fortsatt er på vei ut, fortsetter der den er i stedet for å begynne forfra
    const w = Math.max(mix.get(a)?.w || 0, 1 - sum), now = loop && mix.has(a) ? a.time : t ?? at * clip.duration
    a.reset(); a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, loop ? Infinity : 1); a.clampWhenFinished = true; a.timeScale = speed; a.time = now
    a.userEnd = end; a.userHold = hold; a.userHoldAt = holdAt; a.userGo = () => play(next, { loop: true, fade: nextFade })
    a.userNext = loop ? null : next; a.userFade = nextFade
    a.weight = w; mix.set(a, { w, v: fade > 0 ? (1 - w) / fade : 0 })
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
  // Ryggen midt mellom skuldrene, retningen mot venstre skulder, og retningen opp langs ryggraden (hip får hofta, hvis den er med). false uten skjelett
  const bone = {}, va = new T.Vector3()
  g.userData.back = (p, right, up, hip) => {
    if (!bone.upperarm_l || !bone.upperarm_r || !bone.pelvis) return false
    bone.upperarm_l.getWorldPosition(p); bone.upperarm_r.getWorldPosition(va); right.subVectors(p, va).normalize(); p.add(va).multiplyScalar(.5)
    bone.pelvis.getWorldPosition(va); up.subVectors(p, va).normalize(); hip?.copy(va); return true
  }
  let ok; g.userData.ready = new Promise(r => { ok = r })
  g.userData.weight = name => mixer && clips[name] ? mix.get(mixer.clipAction(clips[name]))?.w || 0 : 0
  g.userData.length = name => clips[name]?.duration || 0
  g.userData.play = play; g.userData.update = dt => {
    for (const [x, m] of mix) { m.w = Math.min(1, Math.max(0, m.w + m.v * dt)); x.weight = m.w; if (m.w <= 0 && x !== cur) { x.stop(); mix.delete(x) } }
    mixer?.update(dt); if (cur?.userHold && cur.time >= cur.userHoldAt) { cur.timeScale = (cur.userEnd - cur.userHoldAt) / cur.userHold; cur.userHold = 0 }
    if (cur?.userEnd && cur.time >= cur.userEnd) { cur.userEnd = 0; cur.userGo() } }
  const poster = () => {
    const t = tex.load(h.img); t.colorSpace = T.SRGBColorSpace
    const frame = new T.Mesh(new T.PlaneGeometry(1.5, 2), new T.MeshBasicMaterial({ color: col })); frame.position.y = 1.1; g.add(frame)
    const pic = new T.Mesh(new T.PlaneGeometry(1.38, 1.88), new T.MeshBasicMaterial({ map: t })); pic.position.set(0, 1.1, .005); g.add(pic)
    const back = new T.Mesh(new T.PlaneGeometry(1.5, 2), new T.MeshStandardMaterial({ color: '#15121f', roughness: .6 })); back.position.set(0, 1.1, -.005); back.rotation.y = Math.PI; g.add(back)
    g.userData.poster = true; ok()
  }
  const built = gl => {
    if (dead()) { ok(); return }
    // Figuren beveger seg utenfor boksen den ble laget i, så den må ikke sorteres bort når boksen er utenfor bildet
    gl.scene.traverse(o => {
      if (o.isSkinnedMesh) o.frustumCulled = false; if (/^hand_[lr]$/.test(o.name)) hands.push(o); if (/^foot_[lr]$/.test(o.name)) feet.push(o); if (/^(upperarm_[lr]|pelvis)$/.test(o.name)) bone[o.name] = o
      const m = o.material; if (!m) return
      o.castShadow = true   // virker bare i scener som har slått på skygger (shadows under)
      if (m.map) m.map.anisotropy = 4   // drakta holder seg skarp også der flaten ligger skrått mot kameraet
      // Den mørke flaten under armene får samme glans som de mørke feltene i drakta, så den ikke står som et svart hull
      if (m.name === 'Armhule') { m.specularIntensity = 1; m.roughness = .55 }
      // floor: det som havner under gulvet tegnes ikke (gulvet i kampen er bare lys og skjuler ingenting)
      if (floor) m.clippingPlanes = [floor]
    })
    g.add(gl.scene)
    if (gl.animations.length) {
      clips = Object.fromEntries(gl.animations.map(a => [a.name, a])); mixer = new T.AnimationMixer(gl.scene)
      mixer.addEventListener('finished', e => { if (e.action === cur && e.action.userNext) play(e.action.userNext, { loop: true, fade: e.action.userFade }) })
      play(...last); mixer.update(0)
    }
    ok()
  }
  if (st[h.id]?.state === 'done') figureFile(h.id, st[h.id].ver).then(b => { if (dead()) ok(); else loader.parse(b, '', built, poster) }, poster)
  else poster()
  return g
}
