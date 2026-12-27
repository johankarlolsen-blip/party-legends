// All spillogikk. Funksjonene endrer et utkast av tilstanden (s) og kan testes uten React.
import { penalty, penaltyText, MAX } from './penalty.js'
import { makePrep } from './prep.js'
export const MIN = 60000
// Tilfeldighet med frø, så storskjerm og mobiler får samme resultat
let roll = Math.random
export function seeded(seed, f) { let a = seed >>> 0; roll = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; try { return f() } finally { roll = Math.random } }
export const uid = () => roll().toString(36).slice(2, 10) + Math.floor(roll() * 1296).toString(36)
export const rnd = n => Math.floor(roll() * n)
export const pick = a => a[rnd(a.length)]
export const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]] } return b }

import { HEROES, SPECIAL } from './powers.js'
export * from './powers.js'
const DUELS = ['rps', 'highcard', 'highdice', 'redblack', 'higherlower', 'poker', 'cardrace']
export const ACTS = [
  { id: 'rps', name: 'Stein, saks, papir', desc: 'Best av tre', min: 2, max: 2 },
  { id: 'highcard', name: 'Høyeste kort', desc: 'Høyeste kort vinner', min: 2, max: 7 },
  { id: 'highdice', name: 'Høyeste terningkast', desc: 'Høyeste kast vinner', min: 2, max: 7 },
  { id: 'redblack', name: 'Rødt eller svart', desc: 'Gjett fargen på neste kort', min: 2, max: 7 },
  { id: 'higherlower', name: 'Høyere eller lavere', desc: 'Gjett neste kort. Første feil taper', min: 2, max: 7 },
  { id: 'bluff', name: 'Vann/vodka-bløff', desc: 'Avslør hva motstanderen smakte', min: 2, max: 2 },
  { id: 'poker', name: 'Poker Face', desc: 'Første som ler, taper', min: 2, max: 2 },
  { id: 'cardrace', name: 'Kortsnukonkurranse', desc: 'Første som snur fem kort', min: 2, max: 2 },
  { id: 'chug', name: 'Chug Challenge', desc: 'Hvem tømmer glasset raskest?', min: 2, max: 7 },
  { id: 'roulette', name: 'Shot Roulette', desc: 'Høyeste kort får tilbud om en valgfri shot', min: 2, max: 7 },
  { id: 'cheers', name: 'Felles skål', desc: 'Skål med det dere har i glasset', min: 2, max: 7 },
  { id: 'song', name: 'Allsang', desc: 'Trekk en sang og syng sammen', min: 2, max: 7 },
  { id: 'mini', name: 'Miniutfordring', desc: 'En tilfeldig utfordring til én person', min: 1, max: 1 },
]
export const MINIS = [
  'Hold en 20 sekunders takketale for julegaven du aldri fikk.', 'Snakk som en sportskommentator i ett minutt.', 'Vis din beste dans i 15 sekunder.',
  'Gi en ekte kompliment til alle rundt bordet.', 'Fortell en vits. Ler ingen, må du fortelle én til.', 'Gå i sakte film til du har hentet noe til noen.',
  'Etterlign en av de andre til noen gjetter hvem det er.', 'Stå på ett bein til neste person har snakket ferdig.', 'Fortell om ditt flaueste julebordminne.',
  'Syng det neste du skal si.', 'Selg en serviett til gruppen på 20 sekunder.', 'Lag en superheltpositur og hold den i 15 sekunder.',
  'Nevn fem julefilmer på ti sekunder.', 'Hvisk alt du sier de neste to minuttene.', 'Ta en gruppeselfie der alle ser heroiske ut.',
]
export const SONGS = ['Last Christmas', 'All I Want for Christmas Is You', 'Driving Home for Christmas', 'Feliz Navidad', 'På låven sitter nissen', 'Så går vi rundt om en enebærbusk', 'Optimist', 'Sweet Caroline', 'Livet er for kjipt', 'Bohemian Rhapsody']
export const TOASTS = ['For den som kom først.', 'For alle som overlevde desember.', 'For den som ler høyest.', 'For den beste unnskyldningen i år.', 'For neste års julebord.', 'For den som sitter til venstre for deg.', 'For heltene uten kappe.']
const PROGRAM = [['12:00', 'Spillet starter'], ['13:30', 'Aktivitet 1'], ['15:00', 'Aktivitet 2'], ['16:30', 'Aktivitet 3'], ['18:00', 'Middag'], ['20:30', 'Avstemning'], ['21:00', 'Kåring og slutt']]
export const CATS = [{ id: 'king', name: 'The Party King' }, { id: 'mind', name: 'The Mastermind' }, { id: 'hype', name: 'The Ultimate Hype Man' }, { id: 'moment', name: 'The Legendary Moment' }]

export const SUITS = { H: '♥', D: '♦', C: '♣', S: '♠' }
export const SUIT_INFO = {
  H: { name: 'Hjerter', text: 'Sosial aktivitet eller skål', acts: ['cheers', 'song', 'mini', 'roulette'] },
  D: { name: 'Ruter', text: 'Kort- eller terningduell', acts: ['highcard', 'highdice', 'redblack', 'higherlower', 'cardrace'] },
  C: { name: 'Kløver', text: 'Bløff eller stein, saks, papir', acts: ['bluff', 'rps', 'poker'] },
  S: { name: 'Spar', text: 'Tilfeldig svakhet eller ny aktivitet', acts: [] },
}
export const isRed = c => c.s === 'H' || c.s === 'D'
export const rankName = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r] || String(r))
export const newDeck = () => shuffle(['H', 'D', 'C', 'S'].flatMap(s => Array.from({ length: 13 }, (_, i) => ({ s, r: i + 2 }))))

export const initial = () => ({
  v: 1, heroes: HEROES.map(h => ({ ...h, player: '', img: `/heroes/${h.id}.jpg`, cooldownUntil: 0 })), weak: [], arena: [], feed: [],
  deck: newDeck(), drawn: [], settings: { cooldown: 60, weakness: 15 },
  acts: Object.fromEntries(ACTS.map(a => [a.id, { on: true, name: a.name }])), minis: MINIS,
  program: PROGRAM.map(([time, title]) => ({ id: uid(), time, title })),
  votes: { n: 0, tally: {}, open: false }, moments: [],
  kinds: { sips: true, shot: true, chug: true, duet: true, favor: true, mini: true }, pot: 0, lastShot: {}, lastPenalty: null, pass: {}, count: {}, hour: true, claims: {},
})
// Ny kveld, men behold redigerte navn, bilder, program og innstillinger
export const resetGame = s => { const i = initial(); s.heroes.forEach(h => { h.cooldownUntil = 0; h.step = 0 }); for (const k of ['weak', 'arena', 'feed', 'deck', 'drawn', 'votes', 'moments', 'pot', 'lastShot', 'lastPenalty', 'pass', 'count']) s[k] = i[k] }

export const hero = (s, id) => s.heroes.find(h => h.id === id)
export const nm = (s, id) => hero(s, id)?.name.replace(/^The /, '') || ''
export const names = (s, ids) => ids.map(i => nm(s, i)).join(', ').replace(/, ([^,]*)$/, ' og $1')
export const act = id => ACTS.find(a => a.id === id) || SPECIAL.find(a => a.id === id)
export const actName = (s, id) => s.acts[id]?.name || act(id).name
export const ready = (h, now) => h.cooldownUntil <= now
export const activeWeak = (s, now) => s.weak.filter(w => w.until > now)
export const activeItems = s => s.arena.filter(a => a.status === 'active')
export const others = (s, ids) => s.heroes.map(h => h.id).filter(i => !ids.includes(i))
// De som har vært minst med, kommer først
export const fair = (s, not) => shuffle(others(s, not)).sort((a, b) => (s.count[a] || 0) - (s.count[b] || 0))
// Innbytter: ikke noen som har aktivert en kraft her eller sluppet unna
export const stand = (s, it) => fair(s, [...it.players, ...it.banned, ...it.safe])[0] || fair(s, it.players)[0]
export const log = (s, text, heroId, now = Date.now()) => { s.feed.unshift({ id: uid(), t: now, text, heroId }); s.feed.length = Math.min(s.feed.length, 300) }

export function draw(s, n = 1) {
  const out = []
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) { s.deck = newDeck().filter(c => !out.some(o => o.s === c.s && o.r === c.r)); s.drawn = [...out] }
    const c = s.deck.pop(); out.push(c); s.drawn.push(c)
  }
  return out
}
export const reshuffle = s => { s.deck = newDeck(); s.drawn = [] }
const enabled = (s, list, not) => { const l = list.filter(i => s.acts[i].on && i !== not); return l.length ? l : list.filter(i => i !== not) }
export const randomAct = (s, not) => pick(enabled(s, ACTS.map(a => a.id), not))
const newMini = s => pick(s.minis.length ? s.minis : MINIS)
export const replay = (s, it) => setup(s, it)
function setup(s, it) { it.data = {}; if (it.type === 'mini') it.data.text = newMini(s); if (it.type === 'song') it.data.song = pick(SONGS); if (it.type === 'cheers') it.data.toast = pick(TOASTS); makePrep(s, it) }

export function start(s, type, players, by, extra = {}) {
  const it = { id: uid(), type, players: [...players], by: by || players[0], power: null, stake: true, level: Math.min(MAX, Math.max(1, s.pot)), combo: [], extra: [], share: false, usedBy: [], notes: [], banned: [], safe: [], status: 'active', t: Date.now(), ...extra }
  s.pot = 0
  for (const p of players) if (s.pass[p]) {
    delete s.pass[p]; it.safe.push(p)
    if (it.players.length > act(type).min) it.players = it.players.filter(y => y !== p)
    else { const sub = stand(s, it); it.players = it.players.map(y => y === p ? sub : y) }
    it.notes.push(`${nm(s, p)} brukte frikortet sitt og slipper.`)
  }
  setup(s, it); s.arena.unshift(it); s.arena = s.arena.filter((a, i) => a.status === 'active' || i < 12)
  return it
}
export function changeType(s, it, type) {
  const a = act(type); it.type = type
  if (it.players.length > a.max) it.players = it.players.slice(0, a.max)
  while (it.players.length < a.min) it.players.push(stand(s, it))
  setup(s, it)
}
export function finish(s, it, { winner, loser, text }) {
  if (it.type === 'highdice') text = text.replace('trakk', 'kastet')
  const p = penalty(s, it, loser, winner)
  it.players.forEach(y => { s.count[y] = (s.count[y] || 0) + 1 })
  it.status = 'done'; it.result = { winner, loser, text, penalty: p }
  log(s, text + (p ? ' ' + penaltyText(s, p) : ''), winner || loser || it.by)
}
export function stop(s, it, text) { it.status = 'stopped'; it.result = { text }; log(s, text, it.by) }
// Én aktivitet om gangen. Når alle er klare, er den låst til den er ferdig.
export const canTouch = (it, id) => it && it.status === 'active' && !it.go && !it.usedBy.includes(id)
export const busy = s => { const it = activeItems(s)[0]; return it ? `${actName(s, it.type)} pågår. Vent til den er ferdig.` : '' }
// To mot to-aktiviteter med en taper. Har de ingen egen straff, tar taperen en shot.
export const isDuel = it => it.players.length === 2 && it.stake && [...DUELS, 'bluff'].includes(it.type)
export const touchable = (s, id) => activeItems(s).filter(it => canTouch(it, id))
// En oppgave fra forrige gang kraften ble brukt, som ennå ikke er gjort eller byttet. Vipps-krav teller ikke: dem slipper Escapist unna ved å bruke kraften igjen
export const owes = (s, id, now) => s.weak.some(w => w.heroId === id && w.own && w.task && !w.vipps && w.until > now)
// Hvorfor kraften ikke kan brukes nå (tom streng = klar)
export function blocked(s, id, now) {
  if (!ready(hero(s, id), now)) return 'Superkraften lades.'
  if (owes(s, id, now)) return 'Gjør svakheten din først.'
  return ''
}

export function castVote(s, v) {
  for (const c of CATS) if (v[c.id]) { const t = (s.votes.tally[c.id] ||= {}); t[v[c.id]] = (t[v[c.id]] || 0) + 1 }
  s.votes.n++
}
