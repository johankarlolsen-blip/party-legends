import { Face, Tag, Btn, clock, Chip, Glass } from './ui.jsx'
import { hero, nm, names, log, isDuel } from './game.js'
import { LEVELS, MAX, TWISTS, swapPenalty } from './penalty.js'
import { commit, myHero, allowed } from './store.js'

// Spillklokke: mørk skive som krymper rundt mens kraften lades
export function Cool({ s, h, now, big }) {
  const left = h.cooldownUntil - now; if (left <= 0) return null
  const p = Math.min(1, left / (s.settings.cooldown * 60000))
  return <span className={'cool' + (big ? ' big' : '')} style={{ '--q': p }}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" /><circle className="arc" cx="50" cy="50" r="45" pathLength="100" strokeDasharray={`${(1 - p) * 100} 100`} /></svg><b>{clock(left)}</b></span>
}
export function Pot({ s, it }) {
  return <section className={'pot l' + it.level}><div className="pothead"><b>Straffepott</b><strong>{(it.prize === 'shot' || isDuel(it)) && s.kinds.shot && it.level < 4 ? 'Taperen tar en shot' : LEVELS[it.level]}</strong></div>
    <div className="meter" role="img" aria-label={`Nivå ${it.level} av ${MAX}`}>{Array.from({ length: MAX }, (_, i) => <span key={i} className={i < it.level ? 'on' : ''} />)}</div>
    {it.combo.length > 0 && <ol className="combo">{it.combo.map((id, i) => <li key={i} style={{ '--c': hero(s, id).color }}><span className="chipface"><Face h={hero(s, id)} /></span><span><b>{hero(s, id).power}</b>{TWISTS[id]}</span></li>)}</ol>}</section>
}
const ICONS = { sips: '🍺', shot: '🥃', chug: '🥤', duet: '🎤', favor: '🤝', mini: '★' }
export function Penalty({ s, it }) {
  const p = it.result.penalty; if (!p) return null
  const upd = fn => commit(d => fn(d, d.arena.find(a => a.id === it.id))), drink = p.parts.some(x => ['sips', 'shot', 'chug'].includes(x.k))
  return <div className={'penalty ' + p.state}><h3>{p.who.map((w, i) => <span key={w}>{i > 0 && ' og '}<Tag s={s} id={w} /></span>)}</h3>
    <ul>{p.parts.map((x, i) => <li key={i + x.t} style={{ animationDelay: .25 + i * .25 + 's' }}><span>{['sips', 'shot', 'chug'].includes(x.k) ? <Glass on hot={x.k !== 'chug'} /> : ICONS[x.k]}</span><b>{x.t}</b></li>)}</ul>
    {p.state === 'open' && !allowed(s, p.who) ? <p className="hint">Venter på at {names(s, p.who)} gjør opp for seg.</p> : p.state === 'open' ? <><div className="row2"><Btn onClick={() => upd((d, a) => { swapPenalty(d, a); log(d, `${names(d, p.who)} byttet straff.`, p.who[0]) })}>{drink ? 'Bytt til uten drikke' : 'Bytt straff'}</Btn><Btn kind="gold" onClick={() => upd((d, a) => { a.result.penalty.state = 'paid'; log(d, `${names(d, p.who)} gjorde opp for seg.`, p.who[0]) })}>Utført</Btn></div>
      {drink && <p className="hint">Velg drikke selv. Alkoholfritt teller like mye, og bytte er alltid lov.</p>}</> : <p className="paid">Gjort opp</p>}</div>
}
export function Helpers({ s, it, now, blocked, go }) {
  const me = myHero(s)
  return <div className="chips">{s.heroes.filter(h => !it.usedBy.includes(h.id) && (!me || h.id === me)).map(h => { const cd = h.cooldownUntil > now; return <span key={h.id} className={'chipwrap' + (cd ? ' cd' : '')}><Chip s={s} id={h.id} sub={cd ? ' ' : h.power} disabled={!!blocked(s, h.id, now)} onClick={() => go('power', { heroId: h.id, itemId: it.id })} />{cd && <Cool s={s} h={h} now={now} />}</span> })}</div>
}

// Uten Spotify på storskjermen: en mobil spiller sangen, og samme trykk setter teksten i gang på TV-en
export function Lyrics({ s, it }) {
  const song = [it.data.song].flat()[0]
  if (!myHero(s) && !s.claims?.admin) return null
  return <Btn kind="wide" onClick={() => commit(d => { const a = d.arena.find(x => x.id === it.id); if (a?.status === 'active') a.data.lyr = { song, n: (a.data.lyr?.n || 0) + 1 } })}>{it.data.lyr?.song === song ? 'Start teksten på nytt' : 'Start teksten på TV-en'}</Btn>
}
