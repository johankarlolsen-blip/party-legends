import { useEffect, useRef, useState } from 'react'
import { hero, nm, names, actName } from './game.js'
import { heroModel, shadows, pacer, warmUp, pixels, scrap } from './hero3d.js'
import { createFx, floor } from './fx3d.js'
import { fightSound } from './sound.js'
import './fight3d.css'

// 3D-kamp på storskjermen etter battle-sliden: den som utfordrer lader opp og skyter med kraften sin,
// motstanderne skyter tilbake, og til slutt møtes skuddene på midten i et stort smell. Hvem som vinner,
// avgjøres av aktiviteten etterpå, så scenen ender uavgjort.
export const FIGHT_S = 13.6
const T_A = 1.7, T_B = 5.4, T_C = 9.92, FLY = .55
// Hver helt har to egne angrep: shoot og super (det store til slutt). lead: sekunder fra bevegelsen starter til skuddet går,
// t: hvor i bevegelsen den starter, foot: skuddet kommer fra foten, lift: så høyt svever han mens han lader opp,
// high: så høyt når han i bevegelsen (kameraet gir plass), thud: han slår i gulvet idet skuddet går
export const MOVE = {
  ki: { shoot: { lead: .25, lift: .45, pre: 'idle', o: { fade: .25, holdAt: .1, end: .4, hold: .7 } }, super: { lead: 1.08, lift: .9, o: { t: .8, speed: 1.3 } } },
  plan: { shoot: { lead: .68 }, super: { lead: 1.18, o: { t: .1 } } },
  ign: { shoot: { lead: .43, foot: true }, super: { lead: .67 } },
  chaos: { shoot: { lead: .56, foot: true }, super: { lead: .72, thud: true } },
  wild: { shoot: { lead: .67 }, super: { lead: .52 } },
  esc: { shoot: { lead: .66 }, super: { lead: 1.42, high: 3.9, o: { t: .3 } } },
  rev: { shoot: { lead: .52 }, super: { lead: 1.08, lift: 1, o: { t: .8, speed: 1.3 } } },
}
// Hver helt tar imot treffet på sin måte. vx/vy/g: farten bakover, opp og tyngden. spin: saltoer, yaw: piruetter, away: snur ryggen til,
// slide: hvor fort han bremser, drop: så langt under gulvet bevegelsen i lufta har føttene (han lander først når de er nede),
// air: bevegelsen i lufta, land: bevegelsen når han lander på beina, up: når han reiser seg (get eller rise), run: når han løper tilbake
const FALL = {
  ki: { vx: 1.9, vy: 3.6, g: 5.2, spin: 1, yaw: 1, air: { loop: true }, land: { t: .2, speed: 1.3 } },   // svever, skrur seg rundt og fanger seg selv
  plan: { vx: 3.2, vy: 4.1, g: 11, spin: 1, bounce: true, air: { t: .1, speed: 1.6 }, up: 1.05, get: { t: .2, speed: 1.8 }, run: 1.8 },   // salto, på ryggen
  ign: { vx: 3.8, vy: 2.6, g: 11, slide: .12, away: true, air: { t: .1, speed: 1.35 }, run: 1.12 },   // ruller bortover gulvet
  chaos: { vx: 5, vy: 0, g: 11, slide: .02, skid: true, air: { fade: .12 }, up: .8, rise: { t: .85, end: 1.45, fade: .2 }, run: 1.4 },   // nekter å falle: sklir på kne, slår nevene i gulvet og reiser seg
  wild: { vx: 2.8, vy: 4.6, g: 10, yaw: 2, drop: .44, dizzy: true, air: { speed: 1.45 }, land: { t: .25, speed: 2, fade: .2 }, run: 1.75 },   // snurrer og blir svimmel
  esc: { vx: 2.8, vy: 3.8, g: 11, spin: .5, air: { speed: .8 }, land: { t: .1, speed: 1.6 }, gone: [.5, 1.05], run: 2.2 },   // blir borte i røyk og kommer tilbake
  rev: { vx: 2.6, vy: 3, g: 11, air: { t: .3, speed: 2 }, up: .95, rise: { t: 1.55, speed: 1.7, end: 3.05 }, burst: .5, run: 1.8 },   // rett i bakken, gjenoppstår i ild
}
// RUN: når han løper tilbake hvis helten ikke har sitt eget tall. LUNGE: så langt han kaster seg fram idet han skyter.
// TWIST: så mye vaktstillingen er vridd til siden (radianer). CLASH: i det store smellet kastes de kortere og kommer seg fortere på beina
const RUN = 1.93, LUNGE = .45, TWIST = .5, CLASH = { k: .35, q: 1.25 }, TAU = Math.PI * 2
// TV: halve synsfeltet til kameraet (36 grader). WIDE: så mye plass hver helt får til hver side i bildet (armer, kappe og vinger)
const TV = Math.tan(Math.PI / 10), WIDE = .75
// Når fallyden skal treffe (nedslaget, eller idet Escapist blir borte) og når han løper tilbake, i sekunder etter treffet
const when = (id, q = 1) => { const f = FALL[id] || FALL.plan, v = f.vy / q; return { hit: f.gone ? f.gone[0] / q : (v + Math.sqrt(v * v + 2 * f.g * (f.drop || 0))) / f.g, run: f.gone ? 0 : (f.run || RUN) / q } }
// Alt lydsporet trenger for å følge bildet: når skuddene går, hvor tett de kommer, og hvordan hver helt faller.
// gap: flere motstandere treffes tett etter hverandre, og alle rekker tilbake på plass før de skyter selv
export const soundPlan = (from, to) => ({ a: T_A, b: T_B, c: T_C, fly: FLY, gap: Math.min(.12, .5 / Math.max(1, to.length - 1)), from, to, len: FIGHT_S, when, q: CLASH.q })

// ready kalles når det første bildet er tegnet og tonet inn (da kan battle-sliden under tas bort), done når kampen er over
export default function Fight3D({ s, id, done, ready }) {
  const it = s.arena.find(a => a.id === id), ref = useRef(), fin = useRef(done), rdy = useRef(ready); fin.current = done; rdy.current = ready
  const [phase, setPhase] = useState(0), [on, setOn] = useState(false)
  const by = it && hero(s, it.by), ps = it ? it.players.map(p => hero(s, p)) : []
  const left = it?.power ? by : ps[0], right = it?.power ? ps : ps.slice(1, 2)
  useEffect(() => {
    if (!it || !left || !right.length || matchMedia('(prefers-reduced-motion: reduce)').matches) { fin.current(); return }
    // Alt som må ryddes når scenen lukkes, uansett hvor langt den er kommet
    let dead = false; const bin = [], stop = () => bin.splice(0).reverse().forEach(f => f())
    ;(async () => {
      const T = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js')
      const cv = ref.current; if (dead || !cv) return
      let r
      // Bildet tegnes via effektene (fx3d.js), som glatter kantene selv, så lerretet trenger ikke gjøre det en gang til
      try { r = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }) } catch { fin.current(); return }
      // Skjermkortet får minnet tilbake med en gang, ikke først når nettleseren rydder
      bin.push(() => { r.dispose(); r.forceContextLoss() })
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = T.SRGBColorSpace
      // Gulvet er bare lys og skjuler ingenting, så det som havner under det (en fot i et fall, Revenant som reiser seg fra bakken) skjæres bort
      r.localClippingEnabled = true; const under = new T.Plane(new T.Vector3(0, 1, 0), 0)
      const scene = new T.Scene(); scene.background = new T.Color('#06050b'); scene.fog = new T.FogExp2('#06050b', .03); bin.push(() => scrap(scene))
      const pm = new T.PMREMGenerator(r); bin.push(() => pm.dispose()); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .6
      scene.add(new T.HemisphereLight('#cfc8ff', '#2a1e3a', .65))
      const key = new T.DirectionalLight('#fff0d8', 1.8); key.position.set(0, 9, 7); scene.add(key); shadows(T, r, scene, key, { w: 26, d: 16 })
      const cam = new T.PerspectiveCamera(36, 1, .1, 200)
      const ground = floor(T); ground.material.color.set('#2b2644'); ground.material.blending = T.AdditiveBlending; ground.material.transparent = true; ground.renderOrder = -1; scene.add(ground)
      // Glød i heltens farge på veggen bak ham, så scenen ikke er svart og silhuetten synes. Tones ut i svart, så det ikke blir kanter
      const gc = document.createElement('canvas'); gc.width = gc.height = 256
      const gg = gc.getContext('2d'), gr = gg.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 8; i++) { const v = Math.round(255 * Math.cos(i / 8 * Math.PI / 2) ** 2); gr.addColorStop(i / 8, `rgb(${v},${v},${v})`) }
      gg.fillStyle = gr; gg.fillRect(0, 0, 256, 256)
      const glowTex = new T.CanvasTexture(gc), glow = (c, x, w, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, w * .7), new T.MeshBasicMaterial({ map: glowTex, color: new T.Color(c).multiplyScalar(k), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); m.position.set(x, 1, -14); m.renderOrder = -1; scene.add(m) }
      const fx = await createFx(T, { r, scene, cam }), loader = new GLTFLoader(), tex = new T.TextureLoader()
      bin.push(() => fx.dispose())
      if (dead) { stop(); return }

      // Plassering: utfordreren til venstre, motstanderne til høyre, vendt mot hverandre på skrå. i: plassen i rekka (hver står i sin egen takt)
      const side = async (h, x, z, face, i) => {
        const g = await heroModel(T, h, { loader, tex, dead: () => dead, floor: under, phase: i * .37 % 1 })
        fx.follow(h.id, g); g.position.set(x, 0, z); g.rotation.order = 'YXZ'; g.rotation.y = face; scene.add(g); g.userData.play('guard', { loop: true })
        const col = fx.colour(h.id), rim = new T.PointLight(col, x < 0 ? 5 : 4.5 / right.length ** 2, 6, 2); rim.position.set(x - Math.sign(x) * 1.2, 1.8, z - 1); scene.add(rim)
        // Lyset fra et treff: står der smellet er og når bare ham som blir truffet, så ingen blir hvite av det
        const flash = new T.PointLight(col, 0, 3, 2); flash.position.set(x - Math.sign(x) * .7, 1.3, z + .3); scene.add(flash)
        return { h, g, x, z, home: x, face, flash, hand: new T.Vector3(), col, f: FALL[h.id] || FALL.plan, off: 0, vx: 0, y: 0, vy: 0, lift: 0, lunge: 0, turn: 0, yaw: 0, roll: 0, at: -9, q: 1, stage: 0, gone: 0, soon: false, tall: 1, high: 2.1 }
      }
      glow(fx.colour(left.id), -8, 34, .1); glow(fx.colour(right[0].id), 8, 34, .1); glow('#5a4a9a', 0, 80, .14)
      const A = await side(left, -2.1, 0, Math.PI / 2 * .62, 0)
      // Flere motstandere står på en skrå rekke bakover, så alle synes forfra og ingen står bak en annen
      const n = right.length, gx = Math.min(.8, 3.2 / Math.max(1, n - 1)), gz = Math.min(1.5, 5.2 / Math.max(1, n - 1))
      const B = await Promise.all(right.map((h, i) => side(h, 2 + i * gx, (i - (n - 1) / 2) * gz, -Math.PI / 2 * .62, i + 1)))
      if (dead) { stop(); return }
      const all = [A, ...B], duel = n === 1
      // Der helten står akkurat nå (uten saltoen, som går rundt midjen)
      const px = w => w.home + w.off - Math.sign(w.home) * w.lunge

      // Skudd: hvert skudd flyr fra den ene til den andre, med glød og hale
      const acts = [], shots = []
      const fire = (from, to, t0, big = 1, meet = false) => {
        const clip = meet ? 'super' : 'shoot', m = (MOVE[from.h.id] || MOVE.plan)[clip]
        if (m.pre) acts.push({ who: from, at: t0 - 1.1, clip: m.pre, pre: true, o: { loop: true, fade: .3 } })
        // De andre lader opp (power) det siste sekundet før angrepet, så det synes at noe er på vei
        else if (from.g.userData.length('power')) acts.push({ who: from, at: t0 - m.lead - .9, clip: 'power', pre: true, o: { loop: true, fade: .25 } })
        acts.push({ who: from, at: t0 - m.lead, clip, o: { fade: .18, ...m.o } })
        shots.push({ from, to, b: new T.Vector3(0, 1.3, from.z / 4), t0, big, meet, m, hit: false })
      }
      // Kastes bakover. k: hvor langt, q: hvor mye fortere enn vanlig alt går fram til han står igjen
      const launch = (w, now, k, q = 1) => {
        if (now - w.at < 2.4) return
        const f = w.f, s = Math.sign(w.home)
        Object.assign(w, { at: now, q, vx: s * f.vx * k, vy: f.vy / q, y: Math.max(w.y, w.lift) + .01, off: w.off - s * w.lunge, lunge: 0, lift: 0, turn: 0, yaw: 0, roll: 0, stage: 1, gone: 0, calm: false })
        w.g.userData.play('fall', { fade: q > 1 ? .12 : .06, next: null, ...f.air, speed: (f.air.speed || 1) * q })
      }
      // Tilbake i vaktstilling, hvis han ikke alt er i gang med et angrep
      const settle = (w, now) => { if (!acts.some(x => x.done && x.who === w && x.at <= now && now - x.at < 1)) w.g.userData.play('guard', { loop: true, fade: .25 }) }
      const free = (w, now) => { w.stage = 0; w.calm = false; settle(w, now) }
      const glint = (w, v) => { w.flash.position.set(px(w) - Math.sign(w.home) * .7, w.y + w.lift + 1.3, w.z + .3); w.flash.intensity = Math.max(w.flash.intensity, v) }

      // Store skjermer tegnes ikke skarpere enn skjermkortet klarer jevnt
      const size = () => { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; r.setPixelRatio(pixels(w, h)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fx.size(w, h) }
      size(); const ro = new ResizeObserver(size); ro.observe(cv); bin.push(() => ro.disconnect())
      await warmUp(fx, scene, all.map(w => w.g), 15, () => dead)
      if (dead) { stop(); return }
      const plan = soundPlan(A.h.id, B.map(b => b.h.id)), gap = plan.gap
      const quiet = fightSound(plan); bin.push(() => quiet?.())

      // Skyter utfordreren på flere, deles kraften: tynnere stråler, så de ikke flyter sammen til en hvit vegg
      B.forEach((b, i) => fire(A, b, T_A + gap * i, n ** -.35))
      B.forEach((b, i) => fire(b, A, T_B + gap * i, .8))
      fire(A, B[0], T_C, 2, true); B.forEach(b => fire(b, A, T_C, 2 / Math.sqrt(n), true))
      // Før første skudd erter de som blir utfordret (taunt), hver på sitt vis, helt til skuddet treffer dem
      B.forEach((b, i) => { if (b.g.userData.length('taunt')) acts.push({ who: b, at: .2 + i * .12, clip: 'taunt', o: { fade: .3, nextFade: .3 } }) })

      // Én ting om gangen: samme bevegelse settes bare i gang én gang, også når utfordreren skyter på mange etter hverandre
      acts.sort((a, b) => a.at - b.at).forEach((x, i) => { x.done = acts.slice(0, i).some(y => !y.done && y.who === x.who && y.clip === x.clip && x.at - y.at < 1) })
      const camPos = new T.Vector3(), look = new T.Vector3(), wp = new T.Vector3(), wl = new T.Vector3(), fired = new Set()
      const P = new T.Vector3(), HIP = new T.Vector3(), Q1 = new T.Vector3(), Q2 = new T.Vector3()
      // Kameraet ser fra retningen (ux, uz) i høyden y mot høyden cy. Det stiller seg midt foran dem i lista og går akkurat så langt ut
      // at alle er med i bildet, også de som står nærmest og derfor fyller mest. m: hvor mye av bredden de får fylle
      const fit = (ux, uz, list, cy, y, m = .9) => {
        const l = Math.hypot(ux, uz), k = m * TV * cam.aspect; ux /= l; uz /= l
        let ox = 0, oz = 0, hi = -1e9, lo = -1e9, d = 0
        for (const w of list) { ox += px(w) / list.length; oz += w.z / list.length }
        // e: hvor mye nærmere kameraet punktet er enn midten, q: hvor langt til høyre i bildet, h: føttene (kroppen når to meter opp, også i en salto)
        const room = (w, X) => {
          const x = X - ox, z = w.z - oz, e = x * ux + z * uz, q = x * uz - z * ux, h = w.y + w.lift
          hi = Math.max(hi, e * k + q); lo = Math.max(lo, e * k - q); d = Math.max(d, e + Math.max(h + w.high - cy, cy - h) / (.86 * TV))
        }
        for (const w of list) {
          room(w, px(w))
          // Den som er kastet, faller bakover og tar mer plass den veien. Den som snart løper tilbake, får plass til veien hjem, så kameraet er der før ham
          if (w.stage) room(w, px(w) + Math.sign(w.home) * .8)
          if (w.soon) room(w, w.home)
        }
        const c = (hi - lo) / 2; d = Math.max(d, (hi + lo + 2 * WIDE) / (2 * k))
        wl.set(ox + uz * c, cy, oz - ux * c); wp.set(wl.x + ux * d, y, wl.z + uz * d)
      }
      // Kamera: bredt, over skulderen på den som skyter, tett på den som flyr, så motsatt vei, lavt forfra i sammenstøtet, og ut til slutt
      const hA = T_A + FLY, hB = T_B + FLY, hC = T_C + FLY
      const aim = t => {
        const ax = px(A), bx = B.reduce((v, b) => v + px(b), 0) / n, by = B.reduce((v, b) => v + b.y, 0) / n, k = t - hC - .9
        let fixed = true
        // Etter det store smellet går kameraet så langt ut at alle er med mens de kastes bakover, og inn igjen når de kommer tilbake
        if (t > hC) { fixed = false; if (k < 0) fit(0, 1, all, 1.25, .75, duel ? .8 : .9); else fit(Math.sin(k * .3) * .2, 1, all, duel ? .85 : .55, 1.35 + k * .1, duel ? .8 : .9) }
        // Den som blir truffet følges så lenge han er i lufta eller på vei tilbake, ikke lenger
        else if (t >= hB && t < T_C - 1.4 && (A.stage || t < hB + .5)) { wp.set(ax + 1.6, .8 + A.y * .4, 4.5 + A.y * .8); wl.set(ax + .3, .95 + A.y * .95, 0) }
        else if (duel) {
          const tall = all.some(w => w.high > 2.1)
          if (t < T_A - .9) { wp.set(0, 1.35, 6 - t * .5); wl.set(0, 1.05, 0) }
          else if (t < hA) { wp.set(-3.5, 1.45, 4.1); wl.set(-.3, 1.15, 0) }
          else if (t < T_B - .8 && (B[0].stage || t < hA + .5)) { wp.set(bx - 1.6, .8 + by * .4, 4.5 + by * .8); wl.set(bx - .3, .95 + by * .95, 0) }
          else if (t < hB) { wp.set(3.5 + (bx - 2) * .6, 1.45, 4); wl.set(.3 + (bx - 2) * .8, 1.1, 0) }
          // En som hopper høyt i det store angrepet, får plass over hodet
          else { wp.set(0, .75, tall ? 6.7 : 6.1); wl.set(0, tall ? 1.85 : 1.5, 0) }
        }
        // Flere motstandere: alltid fra den siden der rekka står på tvers, så ingen dekker en annen
        else {
          fixed = false
          // Fra åpningsbildet svinger kameraet i en bue rundt til skrått bak den som skyter. Avstanden passes til hele veien, så ingen havner utenfor underveis
          const sw = Math.min(1, Math.max(0, (t - T_A + .9) / .7)), e = sw * sw * (3 - 2 * sw), an = e * .807
          if (t < hA) { fit(-Math.sin(an), Math.cos(an), all, 1.05 + .1 * e, 1.35 + .1 * e); wp.z -= Math.min(t, T_A - .9) * .5 * (1 - e) }
          else if (t < T_B - .8 && (B.some(w => w.stage) || t < hA + .5)) fit(-.28, .96, B, .95 + by * .95, .8 + by * .4)
          else if (t < hB) fit(-.5, .87, B, 1.1, 1.45)
          else fit(0, 1, all, 1.5, .75)
        }
        if (fixed) wp.z *= Math.max(1, 1.6 / cam.aspect)   // smal skjerm: de faste kameraene må lenger unna, så begge er med
      }
      // Scenen åpner litt bak og over det første bildet og glir inn, i stedet for å svinge inn fra et tilfeldig sted
      aim(0); camPos.copy(wp).add(P.set(0, .25, 1.5)); look.copy(wl)
      let t0 = performance.now(), prev = t0, raf = 0, shake = 0, punch = 0, kick = 0, boom = false, ph = 0, shown = false
      const due = pacer(), frame = now => {
        raf = requestAnimationFrame(frame)
        if (!due(now)) return
        const t = (now - t0) / 1000, real = (now - prev) / 1000, dt = Math.min(.05, real); prev = now
        if (t > FIGHT_S) { cancelAnimationFrame(raf); fin.current(); return }
        for (const x of acts) if (!x.done && t >= x.at) {
          // En som ennå er på vei tilbake etter et treff, venter med å gjøre seg klar til han står (og lar det være hvis skuddet alt skal gå)
          if (x.pre && x.who.stage) { if (t > x.at + .9) x.done = true; continue }
          x.done = true; x.who.g.userData.play(x.clip, x.o)
        }
        for (const w of all) w.g.userData.update(real)
        fx.begin(dt, t)
        // Hver helt: fallet etter et treff, veien tilbake, og hvor han står og vender i dette bildet
        for (const w of all) {
          const s = Math.sign(w.home), u = (t - w.at) * w.q, f = w.f, run = f.run || RUN, ud = w.g.userData
          if (w.stage === 1) {
            w.vy -= f.g * dt; w.y += w.vy * dt; w.off += w.vx * dt
            // k: hvor langt i svevet han er kommet. Saltoen og piruetten er ferdige idet han lander
            const k = Math.min(1, u * f.g / (2 * f.vy || 1)); if (f.spin && !w.gone) w.turn = f.spin * TAU * k; if (f.yaw) w.yaw = f.yaw * TAU * k
            if (f.gone && !w.gone && u > f.gone[0]) { w.gone = 1; w.stage = 5; w.hide = t + .05; fx.poof(w.h.id, P.set(px(w), w.y + .1, w.z)) }
            else if (w.y <= -(f.drop || 0) && w.vy <= 0) {
              const hard = w.vy < -2
              w.y = -(f.drop || 0); w.turn = 0; if (!f.away) w.yaw = 0
              if (hard) { shake = Math.max(shake, f.land ? .15 : .35); fx.thud(P.set(px(w), 0, w.z), f.land ? .5 : 1) }
              if (f.land) { w.stage = 2; w.vx *= .3; w.down = t; ud.play('getup', { fade: .1, ...f.land, speed: (f.land.speed || 1) * w.q }) }
              else if (f.bounce && hard) { w.vy = 1.3; w.vx *= .5 } else { w.vy = 0; w.stage = 2 }
            }
          }
          // Føttene i luftbevegelsen står et stykke over bakken. Han lander derfor litt under, og løftes opp igjen mens bevegelsen går over i den neste
          if (w.stage !== 1 && w.y < 0) w.y = Math.min(0, w.y + (f.drop || 1) / (f.land?.fade || .1) * dt)
          if (w.stage === 5) {
            // Røyken rekker å dekke ham før han blir borte
            if (t > w.hide) w.g.visible = false
            if (u > f.gone[1]) { w.stage = 1; w.g.visible = true; w.off = w.vx = w.vy = w.turn = 0; w.y = .9; ud.play('getup', { fade: 0, speed: .25, next: null }); fx.poof(w.h.id, P.set(w.home, .9, w.z)) }
          }
          if (f.away && w.stage) w.yaw = u < run ? Math.PI * Math.min(1, u / .12) : Math.PI * (1 + Math.min(1, (u - run) / .15))
          // Svimmel: vakler fra side til side etter landingen, mindre og mindre
          if (f.dizzy && w.stage > 1 && w.stage < 5) { const v = (t - w.down) * w.q, e = Math.exp(-v * 1.6); w.roll = Math.sin(v * 7) * .13 * e; w.yaw = Math.sin(v * 4.4) * .3 * e }
          if (w.stage === 2) {
            w.vx *= Math.pow(f.slide || .004, dt); w.off += w.vx * dt; if (f.skid && Math.abs(w.vx) > .5) fx.skid(P.set(px(w), 0, w.z), dt)
            if (f.up && u > f.up) {
              w.stage = 3; P.set(px(w), 0, w.z)
              if (!f.rise) ud.play('getup', { fade: .2, ...f.get, speed: (f.get?.speed || 1) * w.q })
              else {
                // Revenant gjenoppstår i ild (mindre enn i introen, så han ikke blir borte i lyset). De andre slår i gulvet og reiser seg
                if (f.burst) fx.land(w.h.id, P, f.burst); else { fx.boost(w.h.id, 1.2); fx.thud(P, .6) }
                ud.play('land', { fade: .12, ...f.rise, speed: (f.rise.speed || 1) * w.q })
              }
            }
          }
          if ((w.stage === 3 || (w.stage === 2 && !f.up)) && u > run) {
            const far = Math.abs(w.off)
            if (far < .2) free(w, t)
            // Løper hjem: lenger vei tar lengre tid, og beina går i takt med farten
            else { w.stage = 4; w.from = w.off; w.t4 = u; w.dur = Math.min(.6, Math.max(.3, far / 4.5)); ud.play('run', { loop: true, fade: .2, speed: Math.min(1.5, Math.max(.8, far / w.dur / 4)) * w.q }) }
          }
          if (w.stage === 4) {
            const k = Math.min(1, (u - w.t4) / w.dur); w.off = w.from * (1 - k * k * (3 - 2 * k))
            // Bremser inn i vaktstillingen, så han ikke løper på stedet det siste stykket
            if (k > .72 && !w.calm) { w.calm = true; settle(w, t) }
            if (k === 1) { w.stage = 0; w.calm = false }
          }
          w.soon = w.stage > 1 && w.stage < 5 && u > run - .5
          // Står han, vender han seg helt tilbake mot motstanderen (nærmeste hele omdreining) og retter seg opp
          if (!w.stage) { const e = 1 - Math.pow(.001, dt); w.yaw += (Math.round(w.yaw / TAU) * TAU - w.yaw) * e; w.roll -= w.roll * e }
          // Svever mens han lader. Idet skuddet går, kaster han seg fram og blir stående der: han sklir ikke tilbake
          const mine = w.stage ? null : shots.find(x => x.from === w && t > x.t0 - 1.1 && t < x.t0 + .35)
          w.lift += ((mine?.m.lift || 0) - w.lift) * (1 - Math.exp(-dt * 6)); w.high = mine?.m.high || 2.1
          if (!w.stage && shots.some(x => x.from === w && !x.meet && x.t0 > w.at && t > x.t0 - .25)) w.lunge += (LUNGE - w.lunge) * (1 - Math.exp(-dt * 14))
          // Saltoen går rundt midjen, ikke føttene. Vaktstillingen er vridd til siden, og det rettes opp, så begge står like mye vendt mot hverandre
          const y = w.y + w.lift, sn = Math.sin(w.turn), cs = Math.cos(w.turn), an = w.face + w.yaw
          w.g.rotation.set(-w.turn, an - TWIST * ud.weight('guard'), w.roll); w.g.position.set(px(w) + sn * Math.sin(an), y + (1 - cs), w.z + sn * Math.cos(an))
          w.flash.intensity *= Math.pow(.03, dt)
        }
        // Skuddene: kraften samler seg i hånda, flyr og smeller
        fired.clear()
        for (const x of shots) {
          const k = (t - x.t0) / FLY, to = x.to
          if (k < -.7 / FLY || (k > 1 && x.hit)) continue
          // Skuddet følger den det er siktet på, også når han alt er kastet bakover av et annet, og smeller i brystet på ham
          if (!x.meet && k <= 1) x.b.set(px(to) - Math.sign(to.home) * .35, to.y + to.lift + 1.15, to.z)
          if (k < .12) x.from.g.userData.hand(x.b, x.from.hand, x.m.foot)
          // Flere som lader mot én: hver glød er mindre, så de ikke dekker hverandre
          if (k < 0) { if (!fired.has(x.from)) { fired.add(x.from); fx.charge(x.from.h.id, x.from.hand, 1 + k * FLY / .7, !x.meet ? 1 : x.from === A ? 1.5 : 1.5 / Math.sqrt(n)) } continue }
          if (x.m.thud && !x.thud) { x.thud = true; shake = Math.max(shake, .25); fx.thud(P.set(px(x.from), 0, x.from.z), 1.2) }
          if (k <= 1) { fx.shot(x.from.h.id, x.from.hand, x.b, k, x.big); continue }
          x.hit = true
          if (x.meet) { if (!boom) { boom = true; shake = .8; kick = 1; fx.clash(all.map(w => w.h.id), x.b); for (const w of all) { glint(w, 8); launch(w, t, CLASH.k, CLASH.q) } } }
          else {
            // Flere treff tett på hverandre: hvert smell er mindre, så bildet ikke blir hvitt, og bare det første i salven rykker i kameraet
            const lead = x.t0 === T_A || x.t0 === T_B, m = 1 / Math.sqrt(n)
            shake = Math.max(shake, lead ? .5 : .2); kick = Math.max(kick, lead ? 1 : .3)
            fx.hit(x.from.h.id, x.b, 1.25 * m); glint(to, 7 * m); launch(to, t, 1 + .06 * Math.max(0, B.indexOf(to)))
          }
        }
        // Kraften rundt hver helt følger kroppen: midt på overkroppen, og lav når han ligger
        for (const w of all) if (w.g.visible) {
          let low = 1
          if (w.g.userData.back(P, Q1, Q2, HIP)) { low = w.y + w.lift > .15 || w.turn ? 1 : Math.min(1, Math.max(.3, P.y / 1.3)); P.set((P.x + HIP.x) / 2, Math.max(0, HIP.y - .89 * low), (P.z + HIP.z) / 2) }
          else P.copy(w.g.position)
          w.tall += (low - w.tall) * (1 - Math.exp(-dt * 10))
          fx.aura(w.h.id, P, w.face, t > T_C - .9 && t < hC ? 1.8 : 1, w.tall)
        }
        aim(t)
        // Treffet: kameraet rykker inn over et par bilder og slipper sakte ut igjen
        kick *= Math.pow(.03, dt); punch += (kick - punch) * (1 - Math.exp(-dt * 45)); cam.fov = 36 - punch * 6; cam.updateProjectionMatrix()
        const d = 1 - Math.exp(-dt * (all.some(w => w.stage === 1) ? 9 : 4.5)); camPos.lerp(wp, d); look.lerp(wl, d)
        shake = Math.max(0, shake - dt * .9)
        cam.position.set(camPos.x + (Math.random() - .5) * shake, camPos.y + (Math.random() - .5) * shake, camPos.z); cam.lookAt(look)
        const want = t < T_A + 1 ? 1 : t > T_C + 1.9 ? 2 : 0; if (want !== ph) { ph = want; setPhase(want) }
        fx.end(); fx.render()
        // Lerretet tones inn når det første bildet er tegnet, og så kan battle-sliden under tas bort
        if (!shown) { shown = true; setOn(true); const tm = setTimeout(() => rdy.current?.(), 300); bin.push(() => clearTimeout(tm)) }
      }
      raf = requestAnimationFrame(frame); bin.push(() => cancelAnimationFrame(raf))
    })().catch(e => { console.error(e); if (!dead) fin.current() })   // går noe galt, hoppes kampen over i stedet for at skjermen blir stående svart
    return () => { dead = true; stop() }
  }, [])
  // Blir kampen borte underveis (spillet nullstilles, eller noen avbryter den), lukkes scenen med en gang
  const gone = !it, was = useRef(gone)
  useEffect(() => { if (gone && !was.current) fin.current(); was.current = gone }, [gone])
  if (!it || !left) return null
  return <div className={'fight3d' + (on ? ' on' : '')} role="dialog" aria-label={`Kamp: ${actName(s, it.type)}`}>
    <canvas ref={ref} />
    {phase === 1 && <p className="fkick" style={{ '--c': left.color }}>{it.power ? `${nm(s, left.id)} bruker ${it.power}` : right[0] ? `${nm(s, left.id)} mot ${nm(s, right[0].id)}` : ''}</p>}
    {phase === 2 && <div className="ftitle"><h2>{actName(s, it.type)}</h2><p>{it.power ? `${names(s, it.players)} er valgt` : 'Hvem vinner? Spill på mobilen deres.'}</p></div>}
    <button className="fskip" onClick={() => fin.current()}>Hopp over</button>
  </div>
}
