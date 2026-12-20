import { useEffect, useState } from 'react'
import { commit, myHero } from './store.js'
import { draw, finish, nm, names, isRed, rnd, pick, MINIS, SONGS, TOASTS, rankName, SUITS } from './game.js'
import { Card, Die, Btn, Tag } from './ui.jsx'

const upd = (id, fn) => commit(s => { const it = s.arena.find(a => a.id === id); if (it?.status === 'active') fn(it, s) })
const Seats = ({ s, it, children }) => <div className={'seats n' + Math.min(it.players.length, 4)}>{it.players.map((p, i) => <div className="seat" key={p}><Tag s={s} id={p} />{children(p, i)}</div>)}</div>
// Med egne mobiler svarer hver helt for seg selv. Helter uten mobil styres av hvem som helst.
const can = (s, id) => { const me = myHero(s); return !me || me === id || !s.claims[id] }
const Turn = ({ s, id, children }) => { const me = myHero(s); return me && me !== id && s.claims[id] ? <p className="turn">Venter på <Tag s={s} id={id} /></p> : <p className="turn">{me === id ? 'Din tur' : s.claims?.[id] ? <>Tur: <Tag s={s} id={id} /></> : <>Gi mobilen til <Tag s={s} id={id} /></>}{children}</p> }

/* ---------- Stein, saks, papir ---------- */
const HANDS = [['✊', 'Stein'], ['✌️', 'Saks'], ['✋', 'Papir']]
function Rps({ s, it }) {
  const d = it.data, score = d.score || [0, 0], live = it.status === 'active', turn = d.a == null ? 0 : 1
  const choose = n => upd(it.id, (it, s) => {
    const d = it.data; d.score ||= [0, 0]
    if (d.a == null) { d.a = n; d.last = null; return }
    const a = d.a, w = a === n ? -1 : (n - a + 3) % 3 === 1 ? 0 : 1
    d.last = [a, n, w]; d.a = null; if (w >= 0) d.score[w]++
    if (w >= 0 && d.score[w] === 2) finish(s, it, { winner: it.players[w], loser: it.players[1 - w], text: `${nm(s, it.players[w])} vant stein, saks, papir ${d.score[w]}–${d.score[1 - w]}.` })
  })
  return <>
    <div className="versus">{it.players.map((p, i) => <div key={p}><Tag s={s} id={p} /><div className={'hand' + (d.last ? ' show' + (d.last[2] === i ? ' win' : '') : '')}>{d.last ? HANDS[d.last[i]][0] : '❔'}</div><div className="bigscore">{score[i]}</div></div>)}</div>
    {d.last && live && <p className="turn">{d.last[2] < 0 ? 'Likt! Ta runden om igjen.' : <><Tag s={s} id={it.players[d.last[2]]} /> tok runden.</>}</p>}
    {live && <><Turn s={s} id={it.players[turn]}>{turn ? '. Velg uten å kikke.' : '. Velg i skjul.'}</Turn>{can(s, it.players[turn]) && <div className="row3">{HANDS.map(([e, n], i) => <button key={n} className="pickbtn" onClick={() => choose(i)}><span>{e}</span>{n}</button>)}</div>}</>}
  </>
}

/* ---------- Høyeste kort / terning ---------- */
function Highest({ s, it, dice }) {
  const d = it.data, v = d.v || {}, live = it.status === 'active'
  const go = p => upd(it.id, (it, s) => {
    const d = it.data; if (d.tie) { d.v = {}; d.tie = false; d.round = (d.round || 0) + 1 }
    d.v ||= {}; if (d.v[p]) return
    d.v[p] = dice ? 1 + rnd(6) : draw(s)[0]
    if (Object.keys(d.v).length < it.players.length) return
    const val = q => dice ? d.v[q] : d.v[q].r, sorted = [...it.players].sort((a, b) => val(b) - val(a)), n = sorted.length
    if (it.stake ? val(sorted[n - 1]) === val(sorted[n - 2]) : val(sorted[0]) === val(sorted[1])) { d.tie = true; return }
    const show = q => dice ? val(q) : rankName(d.v[q].r) + SUITS[d.v[q].s]
    finish(s, it, { winner: sorted[0], loser: sorted[n - 1], text: it.stake ? `${nm(s, sorted[n - 1])} trakk lavest (${show(sorted[n - 1])}).` : `${nm(s, sorted[0])} vant med ${show(sorted[0])}.` })
  })
  return <>
    <Seats s={s} it={it}>{p => <>{dice ? <Die value={v[p]} roll={d.round} /> : <Card card={v[p]} up={!!v[p]} small={it.players.length > 2} />}{live && (!v[p] || d.tie) && <Btn disabled={!can(s, p)} onClick={() => go(p)}>{dice ? 'Kast' : 'Trekk'}</Btn>}</>}</Seats>
    {d.tie && <p className="turn">Likt! Alle {dice ? 'kaster' : 'trekker'} på nytt.</p>}
  </>
}

/* ---------- Rødt eller svart ---------- */
function RedBlack({ s, it }) {
  const d = it.data, g = d.g || {}, live = it.status === 'active', all = it.players.every(p => g[p])
  const guess = (p, c) => upd(it.id, it => { if (it.data.card) { it.data = { g: {} } } (it.data.g ||= {})[p] = c })
  const flip = () => upd(it.id, (it, s) => {
    const c = draw(s)[0], col = isRed(c) ? 'r' : 'b'; it.data.card = c
    const win = it.players.filter(p => it.data.g[p] === col), lose = it.players.filter(p => it.data.g[p] !== col)
    if (win.length && lose.length) finish(s, it, { winner: win[0], loser: pick(lose), text: `${col === 'r' ? 'Rødt' : 'Svart'}! ${names(s, win)} gjettet riktig.` })
  })
  return <>
    <div className="center"><Card card={d.card} up={!!d.card} /></div>
    {d.card && live && <p className="turn">{isRed(d.card) ? 'Rødt' : 'Svart'}! Alle svarte likt. Gjett en gang til.</p>}
    {it.players.map(p => <div className="guess" key={p}><Tag s={s} id={p} /><button disabled={!live || !can(s, p)} className={'red' + (g[p] === 'r' ? ' on' : '')} onClick={() => guess(p, 'r')}>Rødt</button><button disabled={!live || !can(s, p)} className={'black' + (g[p] === 'b' ? ' on' : '')} onClick={() => guess(p, 'b')}>Svart</button></div>)}
    {live && <Btn kind="gold" disabled={!all || !!d.card} onClick={flip}>Snu kortet</Btn>}
  </>
}

/* ---------- Høyere eller lavere ---------- */
function HigherLower({ s, it }) {
  const d = it.data, live = it.status === 'active'
  useEffect(() => { if (live && !d.cards) upd(it.id, (it, s) => { if (!it.data.cards) it.data = { cards: draw(s), turn: 0 } }) }, [it.id, live, d.cards])
  const cards = d.cards || [], p = it.players[(d.turn || 0) % it.players.length]
  const go = up => upd(it.id, (it, s) => {
    const d = it.data, a = d.cards.at(-1), b = draw(s)[0], who = it.players[d.turn % it.players.length]; d.cards.push(b)
    if (a.r === b.r || (b.r > a.r) === up) { d.turn++; return }
    finish(s, it, { loser: who, text: `${nm(s, who)} bommet etter ${d.cards.length - 2} riktige på rad.` })
  })
  return <>
    <div className="trail">{cards.slice(-4).map((c, i) => <Card key={cards.length - Math.min(4, cards.length) + i} card={c} small={i < Math.min(4, cards.length) - 1} />)}</div>
    {live && <><p className="turn"><Tag s={s} id={p} />, er neste kort høyere eller lavere?</p><div className="row2"><Btn kind="gold" disabled={!can(s, p)} onClick={() => go(true)}>▲ Høyere</Btn><Btn kind="gold" disabled={!can(s, p)} onClick={() => go(false)}>▼ Lavere</Btn></div><p className="hint">Likt kort teller som riktig. Ess er høyest.</p></>}
  </>
}

/* ---------- Vann/vodka-bløff ---------- */
const Glass = ({ on, hot }) => <svg className={'glass' + (on ? ' on' : '') + (hot ? ' hot' : '')} viewBox="0 0 60 80" aria-hidden="true"><path className="liq" d="M12 30H48L44 70H16Z" /><path d="M8 8H52L45 74H15Z" /></svg>
function Bluff({ s, it }) {
  const d = it.data, [g, t] = it.players, live = it.status === 'active', B = d.alc ? 'Vodka' : 'Den andre drikken'
  const set = o => upd(it.id, it => Object.assign(it.data, o))
  const guess = x => upd(it.id, (it, s) => { it.data.guess = x; const ok = x === it.data.drank; finish(s, it, { winner: ok ? g : t, loser: ok ? t : g, text: ok ? `${nm(s, g)} avslørte bløffen til ${nm(s, t)}.` : `${nm(s, t)} lurte ${nm(s, g)}.` }) })
  return <>
    <div className="glasses"><div><Glass on={!live && d.drank === 'a'} /><b>Vann</b></div><div><Glass hot on={!live && d.drank === 'b'} /><b>{B}</b></div></div>
    {live && !d.drank && <>
      <div className="seg"><button className={!d.alc ? 'on' : ''} onClick={() => set({ alc: false })}>Alkoholfritt</button><button className={d.alc ? 'on' : ''} onClick={() => set({ alc: true })}>Med vodka</button></div>
      <p className="hint">{d.alc ? 'Bare for den som selv ønsker det, og aldri for den som skal kjøre.' : 'Bruk for eksempel vann og tonic, eller vann og klar brus.'}</p>
      <Turn s={s} id={t}>. Smak på ett av glassene, og trykk i skjul på det du tok.</Turn>
      {can(s, t) && <div className="row2"><Btn onClick={() => set({ drank: 'a' })}>Vann</Btn><Btn onClick={() => set({ drank: 'b' })}>{B}</Btn></div>}</>}
    {live && d.drank && <><Turn s={s} id={g}>. Still spørsmål, les ansiktet og avgjør. Hva smakte {nm(s, t)}?</Turn>{can(s, g) && <div className="row2"><Btn kind="gold" onClick={() => guess('a')}>Vann</Btn><Btn kind="gold" onClick={() => guess('b')}>{B}</Btn></div>}</>}
  </>
}

/* ---------- Tidtaking ---------- */
function useTick(on) { const [n, set] = useState(Date.now()); useEffect(() => { if (!on) return; const t = setInterval(() => set(Date.now()), 50); return () => clearInterval(t) }, [on]); return n }
const sec = ms => (Math.max(0, ms) / 1000).toFixed(1).replace('.', ',')
function Poker({ s, it }) {
  const d = it.data, live = it.status === 'active', n = useTick(live && !!d.t0)
  const lost = i => upd(it.id, (it, s) => { const w = it.players[1 - i], l = it.players[i]; it.data.end = Date.now(); finish(s, it, { winner: w, loser: l, text: `${nm(s, l)} lo etter ${sec(it.data.end - it.data.t0)} sekunder.` }) })
  return <><div className="stare"><span className="eye" /><span className="eye" /></div><div className="timer">{d.t0 ? sec((d.end || Math.max(n, d.t0)) - d.t0) : '0,0'}</div>
    {live && (!d.t0 ? <><p className="turn">Se hverandre i øynene. Den første som ler, taper. Alle andre har lov til å forstyrre.</p><Btn kind="gold" onClick={() => upd(it.id, it => { it.data.t0 = Date.now() })}>Start blikket</Btn></> : <div className="row2">{it.players.map((p, i) => <Btn key={p} onClick={() => lost(i)}>{nm(s, p)} lo</Btn>)}</div>)}</>
}
function Chug({ s, it }) {
  const d = it.data, live = it.status === 'active', n = useTick(live && !!d.t0), done = d.done || {}, wait = d.t0 ? d.t0 - n : 0
  const stopp = p => upd(it.id, (it, s) => { const d = it.data; (d.done ||= {})[p] = Date.now() - d.t0; if (Object.keys(d.done).length === it.players.length) { const w = [...it.players].sort((a, b) => d.done[a] - d.done[b])[0]; finish(s, it, { winner: w, text: `${nm(s, w)} tømte glasset på ${sec(d.done[w])} sekunder, helt alkoholfritt.` }) } })
  return <><div className="noalc">0,0 %</div><p className="hint">Bare brus, vann eller saft, og bare et lite glass. Ta det i ditt eget tempo, og stopp når du vil.</p>
    <div className="timer">{!d.t0 ? '0,0' : wait > 0 ? Math.ceil(wait / 1000) : live ? sec(n - d.t0) : sec(Math.max(...Object.values(done)))}</div>
    {live && !d.t0 && <Btn kind="gold" onClick={() => upd(it.id, it => { it.data.t0 = Date.now() + 3000 })}>Tell ned fra 3</Btn>}
    {d.t0 && <Seats s={s} it={it}>{p => done[p] != null ? <strong className="time">{sec(done[p])} s</strong> : <Btn disabled={wait > 0 || !can(s, p)} onClick={() => stopp(p)}>Ferdig</Btn>}</Seats>}</>
}

/* ---------- Kortsnu ---------- */
function CardRace({ s, it }) {
  const live = it.status === 'active', d = it.data, n = useTick(live && !!d.t0 && d.t0 > Date.now() - 200), [f, setF] = useState([0, 0])
  const wait = d.t0 ? d.t0 - Math.max(n, 0) : 1, flips = live ? f : d.flips || f
  useEffect(() => { if (d.t0) setF([0, 0]) }, [d.t0])
  const tap = i => { if (!live || !d.t0 || Date.now() < d.t0 || !can(s, it.players[i])) return; const k = [...f]; k[i]++; setF(k); if (k[i] === 5) upd(it.id, (it, s) => { it.data.flips = k; finish(s, it, { winner: it.players[i], loser: it.players[1 - i], text: `${nm(s, it.players[i])} snudde fem kort først.` }) }) }
  return <>
    <div className="race">{it.players.map((p, i) => <button key={p} className="lane" onPointerDown={() => tap(i)} disabled={!live || !d.t0}><Tag s={s} id={p} /><span className="stack">{[0, 1, 2, 3, 4].map(k => <Card key={k} small card={d.cards?.[i * 5 + k]} up={k < flips[i]} />)}</span></button>)}</div>
    {live && !d.t0 && <><p className="turn">{it.players.every(p => s.claims?.[p]) ? 'Trykk så fort du kan på kortene dine, på din egen mobil.' : 'Legg mobilen mellom dere. Trykk på din egen side for å snu kortene.'}</p><Btn kind="gold" onClick={() => upd(it.id, (it, s) => { it.data = { t0: Date.now() + 3000, cards: draw(s, 10) } })}>Klar, ferdig</Btn></>}
    {live && d.t0 && <div className="timer">{wait > 0 ? Math.ceil(wait / 1000) : 'Snu!'}</div>}
  </>
}

/* ---------- Shot Roulette ---------- */
function Roulette({ s, it }) {
  const d = it.data, live = it.status === 'active'
  const spin = () => upd(it.id, (it, s) => { let c, top; do { c = draw(s, it.players.length); const m = Math.max(...c.map(x => x.r)); top = c.filter(x => x.r === m) } while (top.length > 1); it.data = { cards: c, who: it.players[c.indexOf(top[0])] } })
  const end = x => upd(it.id, (it, s) => finish(s, it, { winner: it.data.who, text: `${nm(s, it.data.who)} ${x}.` }))
  return <><div className="wheel">{it.players.map((p, i) => { const a = i / it.players.length * 2 * Math.PI - Math.PI / 2; return <div key={p} className={'spoke' + (d.who === p ? ' hit' : '')} style={{ left: 50 + 37 * Math.cos(a) + '%', top: 50 + 37 * Math.sin(a) + '%' }}><Card small card={d.cards?.[i]} up={!!d.cards} delay={i * 220} /><Tag s={s} id={p} /></div> })}<Glass on={!!d.who} hot /></div>
    {live && !d.who && <><p className="hint">Høyeste kort får tilbudet. Drikken er valgfri, og takk nei er alltid greit.</p><Btn kind="gold" onClick={spin}>Del ut kort</Btn></>}
    {live && d.who && <div className="after"><p className="turn"><Tag s={s} id={d.who} /> får tilbudet. Hva blir det?</p>{can(s, d.who) && <div className="row3"><Btn onClick={() => end('valgte en alkoholfri shot')}>Alkoholfri</Btn><Btn onClick={() => end('takket ja til en shot')}>Shot</Btn><Btn onClick={() => end('takket nei, helt greit')}>Takk, nei</Btn></div>}</div>}</>
}

/* ---------- Skål, allsang, miniutfordring ---------- */
function Cheers({ s, it }) {
  const live = it.status === 'active'
  return <><div className={'clink' + (live ? '' : ' done')}><Glass on hot /><Glass on hot /></div><p className="quote">{it.data.toast}</p><p className="turn">{names(s, it.players)} hever glassene. Alt i glasset teller.</p>
    {live && <div className="row2"><Btn onClick={() => upd(it.id, it => { it.data.toast = pick(TOASTS.filter(t => t !== it.data.toast)) })}>Ny skål</Btn><Btn kind="gold" onClick={() => upd(it.id, (it, s) => finish(s, it, { text: `${names(s, it.players)} skålte.` }))}>Skål!</Btn></div>}</>
}
function Song({ s, it }) {
  const live = it.status === 'active'
  return <><div className={'eq' + (live ? '' : ' off')}>{Array.from({ length: 13 }, (_, i) => <span key={i} style={{ animationDelay: -i * 137 + 'ms' }} />)}</div><p className="quote">{it.data.song}</p><p className="turn"><Tag s={s} id={it.players[0]} /> starter, og de andre henger seg på.</p>
    {live && <><label className="field">Eller velg en egen sang<input value={it.data.own || ''} placeholder="Skriv en tittel" onChange={e => { const v = e.target.value; upd(it.id, it => { it.data.own = v; if (v.trim()) it.data.song = v }) }} /></label><div className="row2"><Btn onClick={() => upd(it.id, it => { it.data.song = pick(SONGS.filter(t => t !== it.data.song)); it.data.own = '' })}>Trekk ny sang</Btn><Btn kind="gold" onClick={() => upd(it.id, (it, s) => finish(s, it, { text: `Gjengen sang «${it.data.song}».` }))}>Vi sang den</Btn></div></>}</>
}
function Mini({ s, it }) {
  const live = it.status === 'active', p = it.players[0]
  return <><p className="turn">Til <Tag s={s} id={p} /></p><p className="quote mission" key={it.data.text}>{it.data.text}</p>
    {live && <div className="row2"><Btn onClick={() => upd(it.id, (it, s) => { const l = (s.minis.length ? s.minis : MINIS); it.data.text = pick(l.length > 1 ? l.filter(t => t !== it.data.text) : l) })}>Ny utfordring</Btn><Btn kind="gold" onClick={() => upd(it.id, (it, s) => finish(s, it, { winner: p, text: `${nm(s, p)} fullførte en miniutfordring.` }))}>Fullført</Btn></div>}</>
}
export const VIEWS = { rps: Rps, highcard: Highest, highdice: p => <Highest {...p} dice />, redblack: RedBlack, higherlower: HigherLower, bluff: Bluff, poker: Poker, cardrace: CardRace, chug: Chug, roulette: Roulette, cheers: Cheers, song: Song, mini: Mini }
