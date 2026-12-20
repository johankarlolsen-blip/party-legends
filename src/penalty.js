// Straffepotten: hver superkraft på samme utfordring øker nivået og legger til sin egen vri.
import { pick, shuffle, nm, names, others, MINIS, MIN, isDuel } from './game.js'
export const MAX = 5
export const LEVELS = ['', 'Noen slurker', 'Duett eller tjeneste', 'Shot eller chug', 'Dobbel straff', 'Legendary']
export const KINDS = [['sips', 'Slurker'], ['shot', 'Shot'], ['chug', 'Chug (alkoholfri)'], ['duet', 'Duett'], ['favor', 'Tjeneste'], ['mini', 'Miniutfordring']]
export const TWISTS = {
  ki: 'Miniutfordring i tillegg', plan: 'Potten øker', ign: 'Straffen deles med én til', chaos: 'To ekstra slurker',
  wild: 'Potten hopper ett eller to nivåer', esc: 'Duett i tillegg', rev: 'Låner en annens kraft',
}
const DUETS = ['Islands in the Stream', 'Summer Nights', 'Shallow', 'Fairytale of New York', 'I Got You Babe', 'Don’t Go Breaking My Heart', 'Under Pressure', 'Endless Love', 'Last Christmas']
const FAVORS = ['Hent påfyll til alle rundt bordet.', 'Hold en skåltale for personen til høyre.', 'Vær kelner for gruppen i ti minutter.', 'Hent et glass vann til alle.', 'Gi skuldermassasje til en frivillig i ett minutt.', 'Vær gruppens hypeman i ti minutter.', 'Start bølgen og få hele bordet med.']
const BASE = {
  1: [['sips2'], ['sips3'], ['mini']], 2: [['sips4'], ['duet'], ['favor']], 3: [['shot'], ['chug'], ['duet', 'sips3']],
  4: [['shot', 'duet'], ['chug', 'mini'], ['sips4', 'duet', 'favor']], 5: [['shot', 'duet', 'mini'], ['chug', 'duet', 'favor']],
}
const kind = p => p.replace(/\d/, '')
export const SHOT_PAUSE = 60

// Kalles når helten id bruker kraften sin på utfordringen
export function stack(s, it, id) {
  it.level = Math.min(MAX, it.level + (id === 'wild' ? pick([1, 2]) : 1)); it.combo.push(id)
  if (id === 'ki') it.extra.push('mini')
  if (id === 'chaos') it.extra.push('sips2')
  if (id === 'ign') it.share = true
  if (id === 'esc') it.extra.push('duet')
}
// Den som aktiverte en kraft her, skal ikke dras inn i straffen
const spare = (s, it, who) => { const l = others(s, [...who, ...it.banned, ...it.safe]); return l.length ? l : others(s, who) }
function write(s, it, p, who) {
  const k = kind(p), n = +p.slice(-1)
  if (k === 'sips') return `${n} slurker`
  if (k === 'shot') return n === 0 ? 'Én alkoholfri shot' : 'Én shot'
  if (k === 'chug') return 'Chug et lite glass uten alkohol'
  if (k === 'duet') return `Duett med ${nm(s, pick(spare(s, it, who)))}: «${pick(DUETS)}»`
  return k === 'favor' ? pick(FAVORS) : pick(s.minis.length ? s.minis : MINIS)
}
export function penalty(s, it, loser, winner, now = Date.now()) {
  const pays = it.stake ? loser || (winner && it.players.length === 2 && !['roulette', 'chug'].includes(it.type) ? it.players.find(p => p !== winner) : null) : winner || loser
  const first = pays || (it.level > 1 ? pick(it.players) : null); if (!first) return null
  const who = [first]; if (it.share) who.push(pick(it.players.filter(p => p !== first).concat(it.players.length < 2 ? spare(s, it, who) : [])))
  const shotOk = who.every(p => now - (s.lastShot[p] || 0) >= SHOT_PAUSE * MIN), ok = p => s.kinds[kind(p)] && (kind(p) !== 'shot' || shotOk)
  // Taperen av en duell får alltid en shot. Har vedkommende tatt en den siste timen, er den alkoholfri.
  let parts = it.prize === 'shot' || isDuel(it) ? [!s.kinds.shot ? 'duet' : shotOk ? 'shot' : 'shot0', ...(it.level > 3 ? ['duet'] : []), ...(it.level > 4 ? ['mini'] : [])] : pick(BASE[it.level].filter(l => l.every(ok)).concat()) || shuffle(BASE[it.level])[0].filter(ok)
  let sips = 0; const out = [], has = k => out.some(x => kind(x) === k)
  for (const p of [...parts, ...it.extra.filter(ok)]) {
    const k = kind(p)
    if (k === 'sips') { sips += +p.slice(-1); continue }
    if (has(k) || (k === 'shot' && has('chug')) || (k === 'chug' && has('shot'))) continue
    out.push(p)
  }
  if (sips) out.unshift('sips' + Math.min(5, sips))
  if (!out.length) out.push('mini')
  if (out.includes('shot')) who.forEach(p => { s.lastShot[p] = now })
  s.lastPenalty = out.map(p => p === 'shot0' ? 'shot' : p)
  return { who, level: it.level, parts: out.map(p => ({ k: kind(p), t: write(s, it, p, who) })), state: 'open' }
}
// Bytt til noe uten drikke
export function swapPenalty(s, it) {
  const p = it.result.penalty, k = pick(['duet', 'favor', 'mini'].filter(x => s.kinds[x])) || 'mini'
  if (p.parts.some(x => x.t === 'Én shot')) p.who.forEach(w => { delete s.lastShot[w] })
  p.parts = [{ k, t: write(s, it, k, p.who) }]
}
export const penaltyText = (s, p) => `${names(s, p.who)} fikk straffen: ${p.parts.map(x => x.t.replace(/\.$/, '')).join(' + ')}.`
