import { useEffect, useState } from 'react'
import { hero, names } from './game.js'
import { Hero } from './heroes.jsx'
import './fight.css'

// Hvem slåss mot hvem, og hvem går i bakken når det er avgjort
function teams(s, it) {
  const p = it.players, d = it.data, done = it.status === 'done', owes = (d.list || []).map(e => e.id)
  if (['deal', 'glass', 'luck', 'sing'].includes(it.type)) return { l: [it.by], r: p.filter(x => x !== it.by), ko: it.type === 'sing' ? [] : it.type === 'deal' ? (done ? owes : []) : owes, done: done || (it.type !== 'deal' && owes.length > 0) }
  if (['cheers', 'song'].includes(it.type)) return null
  if (p.length < 2) return it.by !== p[0] ? { l: [it.by], r: p, ko: [], done } : null
  const n = Math.ceil(p.length / 2), r = it.result || {}, ko = r.loser ? [r.loser] : r.winner && p.length === 2 ? p.filter(x => x !== r.winner) : []
  return { l: p.slice(0, n), r: p.slice(n), ko, done }
}
const Side = ({ s, ids, side, ko = [], done }) => <div className={`camp ${side}${done ? ' done' : ''}${ids.length > 2 ? ' many' : ''}`} style={{ '--c': hero(s, ids[0]).color, '--n': ids.length }}>
  <div className="move">{ids.map(i => <div key={i} className={'fighter' + (done ? ko.includes(i) ? ' ko' : ' win' : '')}><Hero h={hero(s, i)} /></div>)}</div>{!done && <><span className="bolt" /><span className="burst" /></>}</div>
export function Fight({ s, it }) {
  const t = teams(s, it); if (!t || !t.l.length || !t.r.length || it.status === 'stopped') return null
  return <div className="fight" aria-hidden="true"><Side s={s} ids={t.l} side="l" ko={t.ko} done={t.done} /><Side s={s} ids={t.r} side="r" ko={t.ko} done={t.done} /></div>
}
// Storskjermen: heltene braker sammen når en ny aktivitet starter
export function Versus({ s, it, title, close }) {
  const t = teams(s, it)
  useEffect(() => { const x = setTimeout(close, t ? 3400 : 0); return () => clearTimeout(x) }, [])
  if (!t) return null
  return <div className="versusfx" onClick={close} style={{ '--a': hero(s, t.l[0]).color, '--b': hero(s, t.r[0]).color }}><div className="half a" /><div className="half b" />
    <Side s={s} ids={t.l} side="l" /><Side s={s} ids={t.r} side="r" /><b className="vs">VS</b><p className="na">{names(s, t.l)}</p><p className="nb">{names(s, t.r)}</p><h2>{title}</h2></div>
}
// To helter som sparrer på hver side av QR-koden. Paret byttes jevnlig.
export function Duelists({ s }) {
  const [n, set] = useState(0), ids = s.heroes.map(h => h.id), a = ids[n % 7], b = ids[(n + 1 + Math.floor(n / 7) % 6) % 7]
  useEffect(() => { const t = setInterval(() => set(x => x + 1), 8000); return () => clearInterval(t) }, [])
  return <><Side key={'a' + a + n} s={s} ids={[a]} side="l" /><Side key={'b' + b + n} s={s} ids={[b]} side="r" /></>
}
