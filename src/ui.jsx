import { useEffect, useState, useId } from 'react'
import { SUITS, rankName, isRed, hero, nm } from './game.js'

const E = {
  ki: <><path d="M6 32Q32 8 58 32Q32 56 6 32Z" /><circle cx="32" cy="32" r="9" /><path d="M32 8V2M14 14L10 9M50 14l4-5M32 56v6M14 50l-4 5M50 50l4 5" /></>,
  plan: <><path d="M32 4 56 18V46L32 60 8 46V18Z" /><path d="M32 4V32L56 46M32 32 8 46" /><circle cx="32" cy="32" r="5" /></>,
  ign: <path d="M34 3C38 16 52 22 52 40A20 20 0 0 1 12 40C12 30 18 26 20 17 25 21 27 25 27 30 33 24 35 14 34 3ZM32 58C24 52 26 44 32 38 38 44 40 52 32 58Z" />,
  chaos: <><path d="M6 18 20 30 32 10 44 30 58 18 52 46H12Z" /><path d="M20 46V56M32 46V62M44 46V54" /></>,
  wild: <><path d="M10 16 30 8 44 46 24 54Z" /><path d="M34 12 54 16 46 56 36 54" /><path d="M26 24 33 30 29 39 22 33Z" /></>,
  esc: <><path d="M52 22A23 23 0 1 0 55 36" /><path d="M54 6V23H37" /><path d="M24 32H42M24 32 31 25M24 32 31 39" /></>,
  rev: <><path d="M32 60V22M32 22 22 12 32 3 42 12Z" /><path d="M32 38C22 38 8 32 4 14 14 22 24 22 32 30 40 22 50 22 60 14 56 32 42 38 32 38Z" /><path d="M20 50Q32 42 44 50" /></>,
}
export const Emblem = ({ id }) => <svg className="emblem" viewBox="0 0 64 64" aria-hidden="true">{E[id]}</svg>
export const Face = ({ h }) => h.img ? <img className="face" src={h.img} alt="" /> : <Emblem id={h.id} />
export const Chip = ({ s, id, on, onClick, sub, disabled }) => { const h = hero(s, id); return <button type="button" className={'chip' + (on ? ' on' : '')} style={{ '--c': h.color }} onClick={onClick} disabled={disabled} aria-pressed={!!on}><span className="chipface"><Face h={h} /></span><span><b>{nm(s, id)}</b>{(sub || h.player) && <small>{sub || h.player}</small>}</span></button> }
export const Tag = ({ s, id }) => <b className="tag" style={{ color: hero(s, id).color }}>{nm(s, id)}</b>
export const Btn = ({ kind = '', ...p }) => <button type="button" className={'btn ' + kind} {...p} />
// Hvor lenge en svakhet varer: nedtelling, eller resten av kvelden
export const lasts = (w, now) => w.night ? 'Ut kvelden' : clock(w.until - now)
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

// Krystallglass med tykk bunn, lysrefleks og væske med menisk. hot = den sterke drikken (gyllen), ellers vann.
export function Glass({ on, hot }) {
  const id = useId().replace(/:/g, '')
  return <svg className={'glass' + (on ? ' on' : '') + (hot ? ' hot' : '')} viewBox="0 0 80 110" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'b'} x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".34" /><stop offset=".18" stopColor="#fff" stopOpacity=".06" /><stop offset=".7" stopColor="#fff" stopOpacity=".03" /><stop offset=".92" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#fff" stopOpacity=".4" /></linearGradient>
      <linearGradient id={id + 'l'} x1="0" y1="0" x2="0" y2="1">{hot ? <><stop offset="0" stopColor="#ffe9a6" /><stop offset=".35" stopColor="#f0a428" /><stop offset="1" stopColor="#8a4a06" /></> : <><stop offset="0" stopColor="#e6f6ff" stopOpacity=".85" /><stop offset=".4" stopColor="#7cc4ff" stopOpacity=".55" /><stop offset="1" stopColor="#2a6fc4" stopOpacity=".7" /></>}</linearGradient>
      <linearGradient id={id + 'f'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity=".12" /></linearGradient>
      <clipPath id={id + 'c'}><path d="M13 9H67L61 90H19Z" /></clipPath>
    </defs>
    <ellipse cx="40" cy="106" rx="26" ry="3.5" fill="#000" opacity=".55" />
    <g clipPath={`url(#${id}c)`}>
      <rect className="lq" x="0" y="38" width="80" height="60" fill={`url(#${id}l)`} />
      <ellipse cx="40" cy="38" rx="27" ry="2.4" fill="#fff" opacity=".55" />
      {hot && <g fill="#fff6d6" opacity=".7"><circle cx="31" cy="76" r="1.3" /><circle cx="47" cy="64" r="1" /><circle cx="40" cy="84" r="1.6" /><circle cx="52" cy="80" r="1" /></g>}
    </g>
    <path d="M9 5H71L63.5 97Q62.8 104 56 104H24Q17.2 104 16.5 97Z" fill={`url(#${id}b)`} stroke="#ffffffb0" strokeWidth="1.4" />
    <path d="M18 90H62L61.3 98Q60.8 101.5 56 101.5H24Q19.2 101.5 18.7 98Z" fill={`url(#${id}f)`} />
    <path d="M14 10L19.5 84" stroke="#fff" strokeOpacity=".75" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M64 12L61.5 46" stroke="#fff" strokeOpacity=".35" strokeWidth="1.6" strokeLinecap="round" />
    <ellipse cx="40" cy="5" rx="31" ry="2.6" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="1.2" />
  </svg>
}
