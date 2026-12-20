import { Face, Chip, Tag, Btn } from './ui.jsx'
import { hero, nm, names } from './game.js'
import { GEAR, newQuestion } from './prep.js'
import { commit, allowed } from './store.js'

export function Prep({ s, it }) {
  const upd = fn => commit(d => fn(d.arena.find(a => a.id === it.id)))
  return <div className="prep">
    <p className="turn">{it.players.map((p, i) => <span key={p}>{i > 0 && (i === it.players.length - 1 ? ' og ' : ', ')}<Tag s={s} id={p} /></span>)} skal i ilden</p>
    <p className="gear"><b>Gjør klart</b>{GEAR[it.type]}</p>
    <div className="ask"><b>Før start svarer {names(s, it.players.slice(0, 2))}</b><p className="quote" key={it.prep.q}>{it.prep.q}</p><button type="button" onClick={() => upd(a => { a.prep.q = newQuestion(a.prep.q) })}>Nytt spørsmål</button></div>
    {it.players.length === 2 && <div className="bet"><b>Hvem tror publikum på?</b><div className="chips">{it.players.map(p => <Chip key={p} s={s} id={p} on={it.bet === p} onClick={() => upd(a => { a.bet = a.bet === p ? null : p })} />)}</div></div>}
    {it.prep.crew.length > 0 && <ul className="crew">{it.prep.crew.map(c => <li key={c.id} style={{ '--c': hero(s, c.id).color }}><span className="chipface"><Face h={hero(s, c.id)} /></span><span><b>{nm(s, c.id)} er {c.job.toLowerCase()}</b>{c.text}</span></li>)}</ul>}
    {allowed(s, it.players) ? <Btn kind="gold" onClick={() => upd(a => { a.go = true })}>Alle er klare</Btn> : <p className="hint">{names(s, it.players)} starter når de er klare.</p>}
  </div>
}
export function Crowd({ s, it }) {
  const { winner, loser } = it.result; if (it.status !== 'done' || !it.bet || it.players.length !== 2 || !(winner || loser)) return null
  const won = winner || it.players.find(p => p !== loser)
  return <p className="crowd">{won === it.bet ? `Publikum hadde rett! ${nm(s, won)} får en runde applaus.` : `Publikum tok feil. Alle som trodde på ${nm(s, it.bet)}, skåler for ${nm(s, won)}.`}</p>
}
