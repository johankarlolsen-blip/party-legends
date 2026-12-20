import { useEffect, useState } from 'react'
import { Hero } from './heroes.jsx'
import { SUITS, rankName, isRed, hero, nm } from './game.js'

export const Face = ({ h }) => h.img ? <img className="face" src={h.img} alt="" /> : <Hero h={h} bust />
export const Chip = ({ s, id, on, onClick, sub, disabled }) => { const h = hero(s, id); return <button type="button" className={'chip' + (on ? ' on' : '')} style={{ '--c': h.color }} onClick={onClick} disabled={disabled} aria-pressed={!!on}><span className="chipface"><Face h={h} /></span><span><b>{nm(s, id)}</b>{(sub || h.player) && <small>{sub || h.player}</small>}</span></button> }
export const Tag = ({ s, id }) => <b className="tag" style={{ color: hero(s, id).color }}>{nm(s, id)}</b>
export const Btn = ({ kind = '', ...p }) => <button type="button" className={'btn ' + kind} {...p} />
export const clock = ms => { const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, q = n => String(n).padStart(2, '0'); return h ? `${h}:${q(m)}:${q(t % 60)}` : `${q(m)}:${q(t % 60)}` }
export const hhmm = t => new Date(t).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })

export function Card({ card, up = true, small, delay = 0 }) {
  return <div className={'card' + (up && card ? ' up' : '') + (small ? ' small' : '')} style={{ '--d': delay + 'ms' }} role="img" aria-label={up && card ? SUITS[card.s] + rankName(card.r) : 'Kort med baksiden opp'}>
    <div className="cardin"><div className="back" /><div className={'front' + (card && isRed(card) ? ' red' : '')}>{card && <><i>{rankName(card.r)}<br />{SUITS[card.s]}</i><strong>{SUITS[card.s]}</strong><i className="flip">{rankName(card.r)}<br />{SUITS[card.s]}</i></>}</div></div>
  </div>
}
// Kortet starter med baksiden opp og snur seg når det vises
export function Deal(p) { const [up, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), 60); return () => clearTimeout(t) }, []); return <div className="deal" style={{ '--d': (p.delay || 0) + 'ms' }}><Card {...p} up={up} /></div> }

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }
const ROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] }
export function Die({ value, roll = 0 }) {
  const [st, set] = useState({ v: 1, t: 0 })
  useEffect(() => { if (!value) return; const t = setTimeout(() => set(p => ({ v: value, t: p.t + 1 })), 40); return () => clearTimeout(t) }, [value, roll])
  const [x, y] = ROT[st.v], k = st.t * 360
  return <div className={'die' + (value ? '' : ' idle')} role="img" aria-label={value ? `Terningen viser ${value}` : 'Terning'}><div className="cube" style={{ transform: `rotateX(${x + k}deg) rotateY(${y + k}deg)` }}>
    {[1, 2, 3, 4, 5, 6].map(n => <div key={n} className={'side s' + n}>{Array.from({ length: 9 }, (_, i) => <span key={i} className={PIPS[n].includes(i + 1) ? 'pip' : ''} />)}</div>)}</div></div>
}
