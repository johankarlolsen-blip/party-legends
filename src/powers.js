// Heltene, kreftene og svakhetene. Funksjonene endrer et utkast av tilstanden (s).
import { MIN, rnd, pick, shuffle, uid, hero, nm, names, others, actName, act, activeItems, activeWeak, busy, blocked, canTouch, stand, changeType, randomAct, replay, start, stop, log, draw, MINIS } from './game.js'
import { stack, SHOT_PAUSE, TWISTS, MAX } from './penalty.js'

// Hver helt har en stige med svakheter, skilt med pil. Hver gang kraften brukes, kommer neste trinn, og det skal svi mer og mer.
// Etter det siste trinnet blir helten stående der
const SEP = ' → '
// Wild Card og Chaos King spiller om shoten. Wild Card har svakheten i selve spillet, og der vokser risikoen:
// første og andre gang, tredje og fjerde, og fra den femte.
// WILD: terningkastene som slår tilbake på den som brukte kraften (bad), og hvor mange shots det gir (n). glassesAt: så mange glass, alltid ett med vann
const WILD = [{ bad: [1], n: 1 }, { bad: [1, 3], n: 1 }, { bad: [1, 3], n: 2 }]
export const wildAt = step => WILD[Math.min(2, step >> 1)], glassesAt = step => step < 4 ? 3 : 2
// Chaos King: de to første trinnene er en oppgave han alltid må gjøre, og da slipper han shoten hvis personen velger vann. Fra det tredje må han ta den selv
const DUTY = ['Stå i planken i 1 minutt', 'Legg ut en Instagram-historie med bilde av en person i rommet, og hyll personen for den han er']
const dutyText = t => `Tre glass, ett med vann og to med shot. ${t}`
const wildText = k => `${k.n > 1 ? 'To shots' : 'Én shot'} hvis terningen viser ${k.bad.join(' eller ')}, og én shot hvis kortet er J, Q, K eller A`
const glassText = n => `${n > 2 ? 'Tre' : 'To'} glass, ett med vann. Må ta shoten selv hvis personen velger vann`
// Endres kreftene eller svakhetene, økes tallet. Da får lagrede spill de nye (se upgrade)
export const GEN = 4
export const HEROES = [
  { id: 'ki', name: 'The KI-Master', color: '#b36bff', power: 'Mind Control', desc: 'Alle de andre må styrte det de har i glasset.', weakness: ['Ta en shot', 'Les høyt et kjærlighetsdikt til en i rommet, skrevet av en KI', 'Ta en shot og slikk en frivillig langs hele magen', 'Send en KI-skrevet hyllest til svigermor eller svigerfar', 'Legg ut et KI-skrevet kjærlighetsdikt til ektefellen din på Instagram'].join(SEP) },
  { id: 'plan', name: 'The Planmaster', color: '#3d9bff', power: 'Override', desc: 'Stopp utfordringen og send potten videre, endre aktiviteten eller bytt en deltaker. Kan også utfordre to til chug.', weakness: ['Får ikke styre musikken på 1 time, eller til du bruker kraften igjen', 'Gå med sideskille', 'Send til en god venn: «Snart 30. Er du klar?»', 'Send til Jon Olav at denne gjengen er så kul at de må bli med på påskelekene 2027', 'Har musikkforbud ut kvelden'].join(SEP) },
  { id: 'ign', name: 'The Ignition', color: '#ff7a1a', power: 'Chain Reaction', desc: 'Terningen bestemmer hvor mange som havner i kjeden. Den første tar én slurk, den neste to, og så videre. Den siste tar en shot. Viser terningen seks, synger alle en sang sammen i stedet.', weakness: ['Ha på grillvotter', 'Chug en Smirnoff Ice før sangen er ferdig', 'Chug to Smirnoff Ice før sangen er ferdig', 'Ta en shot med grillvotter på', 'Send en tilfeldig melding til en match på Tinder du ikke har snakket med'].join(SEP) },
  { id: 'chaos', name: 'The Chaos King', color: '#35e06f', power: 'Liquid Chaos', desc: 'Ett glass med vann, resten med vodka. Velg en person, som må velge et glass.', weakness: [...DUTY.map(dutyText), ...[2, 3, 4].map(i => glassText(glassesAt(i)))].join(SEP) },
  { id: 'wild', name: 'The Wild Card', color: '#ff4fa8', power: 'Reality Shift', desc: 'Velg én som kaster terning og trekker et kort. Terningen gir en shot, hvis den ikke slår tilbake på deg. Kort fra 2 til 10 gir også en shot.', weakness: [0, 1, 2, 3, 4].map(i => wildText(wildAt(i))).join(SEP) },
  { id: 'esc', name: 'The Escapist', color: '#c9d3e0', power: 'Reverse', desc: 'Del ut en shot til alle de andre, og slipp unna alle tidligere Vipps-krav.', weakness: [25, 50, 100, 150, 200].map(kr => `Legg ut en Instagram-historie og vipps ${kr} kroner til en i rommet`).join(SEP) },
  { id: 'rev', name: 'The Revenant', color: '#ffc933', power: 'Resurrection', desc: 'Velg superkraften til en av de andre, og bruk den selv.', weakness: ['Hold en tale til en i gjengen om hvor stor pris du setter på vedkommende', 'Ta en shot', 'Send «Savner deg» til en venn du ikke har snakket med på over et år', 'Legg ut et gammelt bilde av deg selv som Instagram-historie', 'Ring kjæresten på høyttaler og hold en kjærlighetserklæring'].join(SEP) },
].map(h => ({ ...h, gen: GEN, step: 0 }))
// Andrevalg for to av heltene. Deler ladetid med hovedkraften.
export const EXTRA = {
  plan: { name: 'Chug Challenge', desc: 'Velg to som utfordres til chug.' },
  rev: { name: 'Frikort', desc: 'Slipp unna en utfordring. Er du ikke med i noen nå, gjelder det den neste.' },
}
export const SPECIAL = [
  { id: 'deal', name: 'Utdeling', desc: 'Hver person gjør opp for seg', min: 1, max: 7 }, { id: 'sing', name: 'Duett', desc: 'Syng sammen', min: 1, max: 7 },
  { id: 'glass', name: 'Vann eller vodka', desc: 'Velg et glass', min: 1, max: 1 }, { id: 'luck', name: 'Terning og kort', desc: 'Flaks eller shot', min: 1, max: 1 },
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
export const upgrade = s => { s.heroes.forEach(h => { const { power, desc, weakness } = HEROES.find(x => x.id === h.id); Object.assign(h, { power, desc, weakness, gen: GEN, step: 0 }) }); s.weak = []; s.arena = []; s.pass = {} }

// Grytehansker heter nå grillvotter, også i spill som er i gang
export const mittens = s => { [...s.heroes, ...s.weak].forEach(x => { for (const k of ['weakness', 'text']) if (x[k]) x[k] = x[k].replace(/grytehansker/g, 'grillvotter') }) }

/* ---------- Svakheter ---------- */
// Noen svakheter varer en stund. Resten er oppgaver som står til de er gjort.
const lasts = t => /^(Får ikke|Gå med|Ha |Har |Må ha|Må gå|Kan ikke)/i.test(t)
// Noen varer lenger enn tiden i innstillingene: én time, eller resten av kvelden
const HOUR = /på 1 time/i, NIGHT = /ut kvelden/i
const lasting = (s, t) => NIGHT.test(t) ? 1440 : HOUR.test(t) ? 60 : s.settings.weakness
const list = h => h.weakness.split(/\s*→\s*/).filter(Boolean)
// Trinnet helten står på. Etter det siste blir han stående der, så det aldri blir mildere igjen
const rung = h => Math.min(h.step || 0, Math.max(0, list(h).length - 1))
export const nextWeak = h => list(h)[rung(h)] || ''
export const weakNr = h => { const n = list(h).length; return n > 1 ? `Nr. ${rung(h) + 1} av ${n}` : '' }
// Hele stigen med svakheter: brukt, neste og senere
export const weakList = h => { const at = rung(h); return list(h).map((t, i) => ({ t, state: i < at ? 'used' : i === at ? 'next' : 'later' })) }
export const explain = t => lasts(t) && !HOUR.test(t) && !NIGHT.test(t) ? 'Gjelder til tiden er ute.' : ''
export function addWeak(s, heroId, text, now) {
  const task = !lasts(text), mins = task ? 1440 : lasting(s, text), w = { id: uid(), heroId, text, task, mins, night: !task && NIGHT.test(text), vipps: /vipps/i.test(text), until: now + mins * MIN }
  if (/\ben shot\b/i.test(text)) { const q = takeShot(s, heroId, 1, now); w.shot = q.shot }
  s.weak = activeWeak(s, now); s.weak.push(w); return w
}
export const randomWeak = s => pick(s.heroes.flatMap(list).filter(t => lasts(t) && !HOUR.test(t) && !NIGHT.test(t)).concat(['Får ikke styre musikken', 'Ha på grillvotter', 'Gå med sideskille']))
export const doneWeak = (s, id) => { const w = s.weak.find(x => x.id === id); if (!w) return; s.weak = s.weak.filter(x => x !== w) }
const mini = s => pick(s.minis.length ? s.minis : MINIS)
// Bytt: oppgaven blir til en miniutfordring, og det koster en shot (én til, hvis oppgaven alt hadde en). En oppgave kan bare byttes én gang.
// Er shots slått av, er byttet gratis, som før
export const swapWeak = (s, id) => {
  const w = s.weak.find(x => x.id === id); if (!w || w.swapped) return
  const n = w.shot ? 2 : 1, q = takeShot(s, w.heroId, n)
  Object.assign(w, { text: q.shot ? `Ta ${n > 1 ? 'to shots' : 'en shot'}. ${mini(s)}` : q.t, shot: q.shot, vipps: false, swapped: true })
  log(s, `${nm(s, w.heroId)} byttet svakhet${q.shot ? ` og tar ${n > 1 ? 'to shots' : 'en shot'}` : ''}.`, w.heroId)
}

/* ---------- Shots ---------- */
// Drikkelek: alle shots er med alkohol.
const WORD = ['', 'Én', 'To', 'Tre', 'Fire', 'Fem']
export const capped = () => false
export function takeShot(s, id, n = 1, now = Date.now(), free = false) {
  if (!s.kinds.shot) return { id, t: mini(s), shot: false, drink: false }
  s.lastShot[id] = now
  return { id, t: n > 1 ? `${WORD[n] || n} shots` : 'Én shot', shot: true, drink: true }
}
export function settle(s, it, text) { it.players.forEach(p => { s.count[p] = (s.count[p] || 0) + 1 }); it.status = 'done'; it.result = { text }; log(s, text, it.by) }
export function tick(s, it, id, swap) {
  const e = it.data.list?.find(x => x.id === id); if (!e || e.done) return
  if (swap) { if (e.shot) delete s.lastShot[id]; Object.assign(e, { t: mini(s), shot: false, drink: false }); return }
  e.done = true; if (it.data.list.every(x => x.done)) settle(s, it, it.data.list.length > 1 ? 'Alle har gjort opp for seg.' : `${nm(s, id)} har gjort opp for seg.`)
}
// Glassene: n glass (to eller tre), der glasset water har vann og resten vodka
export const glasses = it => { const d = it.data, n = d.n || 2; return { n, water: d.water ?? 1 - (d.vodka || 0) } }
export function chooseGlass(s, it, g) {
  const d = it.data; if (d.pick != null) return
  const hit = g !== glasses(it).water, p = it.players[0]; d.pick = g
  if (!hit && d.safe) { d.list = []; d.text = `${nm(s, p)} valgte vann.`; settle(s, it, `${nm(s, p)} valgte vann og slipper unna.`); return }
  d.list = [takeShot(s, hit ? p : it.by, 1)]
  d.text = hit ? `${nm(s, p)} valgte shoten!` : `${nm(s, p)} valgte vann. ${nm(s, it.by)} må ta shoten selv.`; log(s, d.text, it.by)
}
// Terning og kort: risikoen som gjaldt da kraften ble brukt
export const luckRisk = it => it.data.risk || WILD[2]
export const rollLuck = (s, it) => { it.data.die ||= 1 + rnd(6) }
export function drawLuck(s, it) {
  const d = it.data; if (!d.die || d.card) return
  const k = luckRisk(it)
  d.card = draw(s)[0]; const bad = k.bad.includes(d.die), low = d.card.r <= 10, a = (bad ? 0 : 1) + (low ? 1 : 0), b = (bad ? k.n : 0) + (low ? 0 : 1)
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
  } else if (chug) { begin('chug', t); r.text = `${names(s, it.players)} utfordres til chug.` }
  else if (it && role === 'plan') {
    if (o.mode === 'swap') { it.players = it.players.map(p => p === o.out ? o.in : p); replay(s, it); r.text = `${nm(s, o.in)} tar over for ${nm(s, o.out)}.` }
    else if (o.mode === 'change') { const type = o.type || randomAct(s, it.type); changeType(s, it, type); r.text = `Aktiviteten endres til ${actName(s, type)}.` }
    else { s.pot = Math.min(MAX, it.level + 1); stop(s, it, `${nm(s, id)} stoppet ${actName(s, it.type)}. Straffepotten går videre til neste utfordring.`); r.text = it.result.text }
  } else if (it) r.text = `${TWISTS[role]}.`
  else if (role === 'ki') { begin('deal', everyone); it.data.list = it.players.map(p => ({ id: p, t: 'Styrt det du har i glasset', drink: true })); r.text = 'Alle de andre må styrte det de har i glasset.' }
  else if (role === 'esc') {
    begin('deal', everyone); it.data.list = it.players.map(p => takeShot(s, p, 1, now)); r.text = 'Alle de andre får en shot.'
    const free = s.weak.filter(w => w.heroId === id && w.vipps); if (free.length) { s.weak = s.weak.filter(w => !free.includes(w)); r.text += ' Tidligere Vipps-krav er slettet.' }
  } else if (role === 'ign') {
    // Kjedereaksjon: terningen bestemmer hvor mange som havner i kjeden. Hver tar én slurk mer enn den før, og den siste tar en shot.
    // Bare en sekser gir sang, og da synger alle sammen
    r.dice = 1 + rnd(6)
    if (r.dice === 6) { begin('sing', shuffle(everyone)); newDuet(s, it); r.text = `Full kjedereaksjon! ${names(s, it.players)} må synge «${it.data.song[0]}»${it.players.length > 1 ? ' sammen' : ''}.` }
    else {
      begin('deal', shuffle(everyone).slice(0, r.dice)); const n = it.players.length, last = it.players[n - 1]
      it.data.list = it.players.map((p, i) => i === n - 1 ? takeShot(s, p, 1, now) : { id: p, t: i ? `${WORD[i + 1]} slurker` : 'Én slurk', drink: true })
      const end = it.data.list[n - 1].shot ? 'tar en shot' : 'får en miniutfordring'
      r.text = n > 1 ? `${names(s, it.players)} står i kjeden. Én slurk mer for hver, og ${nm(s, last)} ${end}.` : `${nm(s, last)} står alene i kjeden og ${end}.`
    }
  }
  else if (role === 'chaos') { // Revenant låner kraften uten Chaos Kings egne oppgaver, så han begynner rett på glassene
    const at = (h.step || 0) + (id === 'chaos' ? 0 : DUTY.length)
    begin('glass', t); it.data.n = glassesAt(at); it.data.safe = at < DUTY.length; it.data.water = rnd(it.data.n); r.text = `${nm(s, it.players[0])} må velge et glass.` }
  else if (role === 'wild') { begin('luck', t); it.data.risk = wildAt(h.step || 0); r.text = `${nm(s, it.players[0])} må kaste terningen og trekke et kort.` }
  // Var den som aktiverte med fra før, tar noen andre plassen
  if (old) old.banned.push(id)
  if (old && it?.status === 'active' && it.players.includes(id)) {
    if (it.players.length > act(it.type).min) it.players = it.players.filter(p => p !== id)
    else { const sub = stand(s, it); it.players = it.players.map(p => p === id ? sub : p); r.text += ` ${nm(s, sub)} tar plassen til ${nm(s, id)}.` }
    replay(s, it)
  }
  h.cooldownUntil = now + s.settings.cooldown * MIN
  const nr = weakNr(h), text = nextWeak(h)
  // De to som spiller om shoten, har risikoen på trinnet de står på i selve spillet. Chaos King har i tillegg en oppgave på de første trinnene
  const game = id === 'chaos' || id === 'wild', duty = game ? (id === 'chaos' && DUTY[h.step || 0]) || '' : text
  if (game && !old) { r.weakness = text; r.nr = nr }
  if (duty) {
    // Neste svakhet på stigen tar over, og heltens forrige forsvinner.
    // Et Vipps-krav står for seg selv, så resten av oppgaven kan krysses av uten at kravet blir borte
    s.weak = s.weak.filter(w => w.heroId !== id || !(w.own || w.task))
    const ws = duty.split(/ og (?=vipps\b)/i).map((t, i) => { const w = addWeak(s, id, i ? t[0].toUpperCase() + t.slice(1) : t, now); w.own = true; w.nr = nr; return w })
    r.weakness ||= duty; r.mins = ws[0].task || HOUR.test(duty) || NIGHT.test(duty) ? 0 : ws[0].mins; r.nr = nr
  }
  h.step = (h.step || 0) + 1
  if (old && it?.status === 'active' && !dodge) stack(s, it, role)
  if (it) { if (old) { it.usedBy.push(id); it.notes.push(r.text) } r.itemId = it.id }
  log(s, `${nm(s, id)}${took || ' brukte'}${took ? ' med' : ''} ${r.title}. ${r.text}`, id, now)
  return r
}
