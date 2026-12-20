// Heltene, kreftene og svakhetene. Funksjonene endrer et utkast av tilstanden (s).
import { MIN, rnd, pick, shuffle, uid, hero, nm, names, others, actName, act, activeItems, activeWeak, busy, blocked, canTouch, stand, changeType, randomAct, replay, start, stop, log, draw, MINIS } from './game.js'
import { stack, SHOT_PAUSE, TWISTS, MAX } from './penalty.js'

// Flere svakheter skilles med pil, og brukes i rekkefølge
const SEP = ' → '
export const HEROES = [
  { id: 'ki', name: 'The KI-Master', color: '#b36bff', power: 'Mind Control', desc: 'Alle de andre må styrte det de har i glasset.', weakness: 'Ta en shot og slikk en frivillig langs hele magen' },
  { id: 'plan', name: 'The Planmaster', color: '#3d9bff', power: 'Override', desc: 'Stopp utfordringen og send potten videre, endre aktiviteten eller bytt en deltaker. Kan også utfordre to til chug.', weakness: ['Får ikke styre musikken', 'Legg ut en selfie på Instagram med et klart juletema', 'Send til Jon Olav at denne gjengen er så kul at de må bli med på påskelekene 2027', 'Gå med sideskille', 'Send til en god venn: «Snart 30. Er du klar?»'].join(SEP) },
  { id: 'ign', name: 'The Ignition', color: '#ff7a1a', power: 'Chain Reaction', desc: 'Terningen bestemmer hvor mange og hvem som må synge en sang sammen.', weakness: ['Ha på grillvotter', 'Send en tilfeldig melding til en match på Tinder du ikke har snakket med', 'Ta en shot', 'Send en søt melding til den du sist lå med', 'Be ut den du sist var på date med, på en ny date'].join(SEP) },
  { id: 'chaos', name: 'The Chaos King', color: '#35e06f', power: 'Liquid Chaos', desc: 'Ett glass med vann og ett med vodka. Velg en person, som må velge et glass.', weakness: 'Må ta shoten selv hvis personen velger vann' },
  { id: 'wild', name: 'The Wild Card', color: '#ff4fa8', power: 'Reality Shift', desc: 'Velg én som kaster terning og trekker et kort. Terning 2, 4, 5 og 6 gir en shot. Kort fra 2 til 10 gir også en shot.', weakness: 'To shots hvis terningen viser 1 eller 3, og én shot hvis kortet er J, Q, K eller A' },
  { id: 'esc', name: 'The Escapist', color: '#c9d3e0', power: 'Reverse', desc: 'Del ut en shot til alle de andre, og slipp unna alle tidligere Vipps-krav.', weakness: 'Legg ut en Instagram-historie og vipps 25 kroner til en i rommet' },
  { id: 'rev', name: 'The Revenant', color: '#ffc933', power: 'Resurrection', desc: 'Velg superkraften til en av de andre, og bruk den selv.', weakness: 'Hold en tale til en i gjengen om hvor stor pris du setter på vedkommende' },
].map(h => ({ ...h, gen: 2, step: 0 }))
// Andrevalg for to av heltene. Deler ladetid med hovedkraften.
export const EXTRA = {
  plan: { name: 'Chug Challenge', desc: 'Velg to som utfordres til chug, uten alkohol.' },
  rev: { name: 'Frikort', desc: 'Slipp unna en utfordring. Er du ikke med i noen nå, gjelder det den neste.' },
}
export const SPECIAL = [
  { id: 'deal', name: 'Utdeling', desc: 'Hver person gjør opp for seg', min: 1, max: 7 }, { id: 'sing', name: 'Duett', desc: 'Syng sammen', min: 1, max: 7 },
  { id: 'glass', name: 'To glass', desc: 'Vann eller vodka', min: 1, max: 1 }, { id: 'luck', name: 'Terning og kort', desc: 'Flaks eller shot', min: 1, max: 1 },
]
export const DUETS = [
  ['Islands in the Stream', 'Dolly Parton og Kenny Rogers', '6dnco8haegnJYtylV26cBq'], ['Don’t Go Breaking My Heart', 'Elton John og Kiki Dee', '5pKJtX4wBeby9qIfFhyOJj'],
  ['Shallow', 'Lady Gaga og Bradley Cooper', '6QfS2wq5sSC1xAJCQsTSlj'], ['You’re the One That I Want', 'John Travolta og Olivia Newton-John', '0B9x2BRHqj3Qer7biM3pU3'],
  ['Summer Nights', 'John Travolta og Olivia Newton-John', '2AVkArcfALVk2X8sfPRzya'], ['We Go Together', 'John Travolta og Olivia Newton-John', '5CyZPkmTBmq61SunRDysna'],
  ['Somebody That I Used to Know', 'Gotye og Kimbra', '1qDrWA6lyx8cLECdZE7TV7'], ['Ain’t No Mountain High Enough', 'Marvin Gaye og Tammi Terrell', '28wGX1hoLCRbBZbEqITvE3'],
  ['Lay All Your Love on Me', 'Dominic Cooper og Amanda Seyfried', '74wySERHHxB8Ul9A0CNBla'], ['Come What May', 'Nicole Kidman og Ewan McGregor', '1fYm09PP9E06oukOTlNFmw'],
  ['Don’t You Want Me', 'The Human League', '3L7RtEcu1Hw3OXrpnthngx'], ['Good Time', 'Owl City og Carly Rae Jepsen', '1kPpge9JDLpcj15qgrPbYX'],
  ['Love Shack', 'The B-52’s', '4W4wYHtsrgDiivRASVOINL'], ['Need You Now', 'Lady A', '7GAaTpSoTWUTbP2Yxlt4Hd'], ['Rain On Me', 'Lady Gaga og Ariana Grande', '24ySl2hOPGCDcxBxFIqWBu'],
]
// Lagrede spill med gamle regler får de nye kreftene. Navn, bilder og ladetid beholdes.
export const upgrade = s => { s.heroes.forEach(h => { const { power, desc, weakness } = HEROES.find(x => x.id === h.id); Object.assign(h, { power, desc, weakness, gen: 2, step: 0 }) }); s.weak = []; s.arena = []; s.pass = {} }

// Grytehansker heter nå grillvotter, også i spill som er i gang
export const mittens = s => { [...s.heroes, ...s.weak].forEach(x => { for (const k of ['weakness', 'text']) if (x[k]) x[k] = x[k].replace(/grytehansker/g, 'grillvotter') }) }

/* ---------- Svakheter ---------- */
// Noen svakheter varer en stund. Resten er oppgaver som står til de er gjort.
const lasts = t => /^(Får ikke|Gå med|Ha |Har |Må ha|Må gå|Kan ikke)/i.test(t)
const list = h => h.weakness.split(/\s*→\s*/).filter(Boolean)
export const nextWeak = h => list(h)[(h.step || 0) % (list(h).length || 1)] || ''
export const weakNr = h => { const n = list(h).length; return n > 1 ? `Nr. ${(h.step || 0) % n + 1} av ${n}` : '' }
export const explain = t => lasts(t) ? 'Gjelder til tiden er ute.' : ''
export function addWeak(s, heroId, text, now) {
  const task = !lasts(text), w = { id: uid(), heroId, text, task, vipps: /vipps/i.test(text), until: now + (task ? 1440 : s.settings.weakness) * MIN }
  if (/\ben shot\b/i.test(text)) { const q = takeShot(s, heroId, 1, now); w.shot = q.shot; if (!q.shot) w.text = text.replace(/\ben shot\b/i, 'en alkoholfri shot') }
  s.weak = activeWeak(s, now); s.weak.push(w); return w
}
export const randomWeak = s => pick(s.heroes.flatMap(list).filter(lasts).concat(['Ha på grillvotter', 'Gå med sideskille']))
export const doneWeak = (s, id) => { const w = s.weak.find(x => x.id === id); if (!w) return; s.weak = s.weak.filter(x => x !== w); log(s, `${nm(s, w.heroId)} er ferdig med svakheten sin.`, w.heroId) }
const mini = s => pick(s.minis.length ? s.minis : MINIS)
export const swapWeak = (s, id) => { const w = s.weak.find(x => x.id === id); if (!w) return; if (w.shot) delete s.lastShot[w.heroId]; Object.assign(w, { text: mini(s), shot: false, vipps: false }); log(s, `${nm(s, w.heroId)} byttet svakhet.`, w.heroId) }

/* ---------- Shots ---------- */
// Høyst én shot med alkohol per person i timen. Resten er alkoholfrie.
const WORD = ['', 'Én', 'To', 'Tre']
export const capped = (s, id, now = Date.now()) => now - (s.lastShot[id] || 0) < SHOT_PAUSE * MIN
export function takeShot(s, id, n = 1, now = Date.now(), free = false) {
  if (!s.kinds.shot) return { id, t: mini(s), shot: false, drink: false }
  const a = free || capped(s, id, now) ? 0 : 1, b = n - a; if (a) s.lastShot[id] = now
  const z = b ? `${WORD[b]} ${b > 1 ? 'alkoholfrie shots' : 'alkoholfri shot'}` : ''
  return { id, t: a ? 'Én shot' + (z && ' og ' + z.toLowerCase()) : z, shot: !!a, drink: true }
}
export function settle(s, it, text) { it.players.forEach(p => { s.count[p] = (s.count[p] || 0) + 1 }); it.status = 'done'; it.result = { text }; log(s, text, it.by) }
export function tick(s, it, id, swap) {
  const e = it.data.list?.find(x => x.id === id); if (!e || e.done) return
  if (swap) { if (e.shot) delete s.lastShot[id]; Object.assign(e, { t: mini(s), shot: false, drink: false }); return }
  e.done = true; if (it.data.list.every(x => x.done)) settle(s, it, it.data.list.length > 1 ? 'Alle har gjort opp for seg.' : `${nm(s, id)} har gjort opp for seg.`)
}
export function chooseGlass(s, it, g) {
  const d = it.data; if (d.pick != null) return
  const hit = g === d.vodka, p = it.players[0]; d.pick = g; d.list = [takeShot(s, hit ? p : it.by, 1, Date.now(), d.free)]
  d.text = hit ? `${nm(s, p)} valgte shoten!` : `${nm(s, p)} valgte vann. ${nm(s, it.by)} må ta shoten selv.`; log(s, d.text, it.by)
}
export const rollLuck = (s, it) => { it.data.die ||= 1 + rnd(6) }
export function drawLuck(s, it) {
  const d = it.data; if (!d.die || d.card) return
  d.card = draw(s)[0]; const bad = d.die === 1 || d.die === 3, low = d.card.r <= 10, a = (bad ? 0 : 1) + (low ? 1 : 0), b = (bad ? 2 : 0) + (low ? 0 : 1)
  d.list = [...(a ? [takeShot(s, it.players[0], a)] : []), ...(b ? [takeShot(s, it.by, b)] : [])]
}
export const newDuet = (s, it) => { it.data.song = pick(DUETS.filter(x => x[2] !== it.data.song?.[2])) }

/* ---------- Aktivering ---------- */
/* Den som aktiverer, får lading og svakhet, men er ikke med i aktiviteten.
   o: {targets, itemId, mode, type, out, in, alt, copy} */
export function activate(s, id, o = {}, now = Date.now()) {
  const no = text => ({ ok: false, text }), why = blocked(s, id, now); if (why) return no(why)
  const h = hero(s, id), dodge = id === 'rev' && !!o.alt, role = id === 'rev' ? o.copy : id
  if (id === 'rev' && !dodge && (!role || role === 'rev' || !hero(s, role))) return no('Velg en superkraft.')
  const chug = role === 'plan' && !dodge && (id === 'plan' ? !!o.alt : !o.itemId), t = (o.targets || []).filter(x => x !== id)
  let it = chug ? null : s.arena.find(a => a.id === o.itemId)
  if (it?.status === 'active' && it.go) return no(`${actName(s, it.type)} er i gang og kan ikke endres.`)
  if (o.itemId && !chug && !canTouch(it, id)) return no(`${nm(s, id)} har allerede grepet inn her, eller utfordringen er over.`)
  if (role === 'plan' && !dodge && !chug && !it) return no('Velg en utfordring først.')
  if (!it && !dodge) { const wait = busy(s); if (wait) return no(wait) }
  const need = chug ? 2 : !it && !dodge && (role === 'chaos' || role === 'wild') ? 1 : 0
  if (need && t.length !== need) return no(need === 2 ? 'Velg to personer.' : 'Velg en person.')
  if (it && role === 'plan' && o.mode === 'swap' && (!it.players.includes(o.out) || !o.in || o.in === id || it.players.includes(o.in))) return no('Velg hvem som skal ut og inn.')
  const r = { ok: true, text: '', itemId: null, title: dodge ? EXTRA.rev.name : chug ? EXTRA.plan.name : hero(s, role).power }, old = it
  const took = it ? ` ${role === 'plan' || dodge ? 'grep inn i' : 'bygde på'} ${actName(s, it.type)}` : ''
  const begin = (type, players) => { const pot = s.pot; it = start(s, type, players, id, { power: r.title, banned: [id] }); if (type !== 'chug') { s.pot = pot; it.go = true; it.prep = null } return it }
  const everyone = others(s, [id])
  if (dodge) {
    if (it?.players.includes(id)) {
      it.safe.push(id); r.text = `${nm(s, id)} slipper unna ${actName(s, it.type)}.`
      if (it.players.length > act(it.type).min) it.players = it.players.filter(p => p !== id)
      else { const sub = stand(s, it); it.players = it.players.map(p => p === id ? sub : p); r.text += ` ${nm(s, sub)} tar over.` }
      replay(s, it)
    } else { it = null; s.pass[id] = true; r.text = `${nm(s, id)} slipper neste utfordring.` }
  } else if (chug) { begin('chug', t); r.text = `${names(s, it.players)} utfordres til chug, helt uten alkohol.` }
  else if (it && role === 'plan') {
    if (o.mode === 'swap') { it.players = it.players.map(p => p === o.out ? o.in : p); replay(s, it); r.text = `${nm(s, o.in)} tar over for ${nm(s, o.out)}.` }
    else if (o.mode === 'change') { const type = o.type || randomAct(s, it.type); changeType(s, it, type); r.text = `Aktiviteten endres til ${actName(s, type)}.` }
    else { s.pot = Math.min(MAX, it.level + 1); stop(s, it, `${nm(s, id)} stoppet ${actName(s, it.type)}. Straffepotten går videre til neste utfordring.`); r.text = it.result.text }
  } else if (it) r.text = `${TWISTS[role]}.`
  else if (role === 'ki') { begin('deal', everyone); it.data.list = it.players.map(p => ({ id: p, t: 'Styrt det du har i glasset', drink: true })); r.text = 'Alle de andre må styrte det de har i glasset.' }
  else if (role === 'esc') {
    begin('deal', everyone); it.data.list = it.players.map(p => takeShot(s, p, 1, now)); r.text = 'Alle de andre får en shot.'
    const free = s.weak.filter(w => w.heroId === id && w.vipps); if (free.length) { s.weak = s.weak.filter(w => !free.includes(w)); r.text += ' Tidligere Vipps-krav er slettet.' }
  } else if (role === 'ign') { r.dice = 1 + rnd(6); begin('sing', shuffle(everyone).slice(0, r.dice)); newDuet(s, it); r.text = `${names(s, it.players)} må synge «${it.data.song[0]}»${it.players.length > 1 ? ' sammen' : ''}.` }
  else if (role === 'chaos') { begin('glass', t); it.data.vodka = rnd(2); it.data.free = capped(s, it.players[0], now) || capped(s, id, now); r.text = `${nm(s, it.players[0])} må velge et glass.` }
  else if (role === 'wild') { begin('luck', t); r.text = `${nm(s, it.players[0])} må kaste terningen og trekke et kort.` }
  // Var den som aktiverte med fra før, tar noen andre plassen
  if (old) old.banned.push(id)
  if (old && it?.status === 'active' && it.players.includes(id)) {
    if (it.players.length > act(it.type).min) it.players = it.players.filter(p => p !== id)
    else { const sub = stand(s, it); it.players = it.players.map(p => p === id ? sub : p); r.text += ` ${nm(s, sub)} tar plassen til ${nm(s, id)}.` }
    replay(s, it)
  }
  h.cooldownUntil = now + s.settings.cooldown * MIN
  if (id === 'chaos' || id === 'wild') r.weakness = old ? '' : h.weakness
  else {
    // Neste svakhet i rekken tar over, og heltens forrige forsvinner
    s.weak = s.weak.filter(w => w.heroId !== id || !(w.own || w.task))
    const nr = weakNr(h), w = addWeak(s, id, nextWeak(h), now); w.own = true; w.nr = nr; h.step = (h.step || 0) + 1; r.weakness = w.text; r.timed = !w.task; r.nr = nr
  }
  if (old && it?.status === 'active' && !dodge) stack(s, it, role)
  if (it) { if (old) { it.usedBy.push(id); it.notes.push(r.text) } r.itemId = it.id }
  log(s, `${nm(s, id)}${took || ' brukte'}${took ? ' med' : ''} ${r.title}. ${r.text}`, id, now)
  return r
}
