import { useState } from 'react'
import { useNow, commit, myHero, allowed } from './store.js'
import * as G from './game.js'
import { TWISTS } from './penalty.js'
import { Face, Chip, Tag, Btn, Card, Die, lasts, Glass } from './ui.jsx'
import { Head, Pick, Opt, TabIcon } from './pages.jsx'
import { Cool, Lyrics } from './parts.jsx'
import './power.css'
const { nm, hero, actName } = G

/* ---------- Svakheter ---------- */
// En oppgave kan byttes mot en miniutfordring én gang, og det koster en shot
export const WeakLine = ({ s, w, now }) => <div className="weakline task"><span>{w.text}{w.task && allowed(s, [w.heroId]) && <span className="acts"><button onClick={() => commit(d => G.doneWeak(d, w.id))}>Gjort</button>{!w.swapped && <button onClick={() => commit(d => G.swapWeak(d, w.id))}>{s.kinds.shot ? 'Bytt (koster en shot)' : 'Bytt'}</button>}</span>}</span>{!w.task && <b>{lasts(w, now)}</b>}</div>
export function Weak({ s }) {
  const now = useNow(), l = G.activeWeak(s, now).sort((a, b) => a.until - b.until)
  return <><Head title="Aktive svakheter" />{!l.length && <div className="empty"><TabIcon k="weak" /><p>Ingen er svekket. En svakhet dukker opp her når noen bruker superkraften sin.</p></div>}
    {l.map(w => <div className="weakcard" key={w.id} style={{ '--c': hero(s, w.heroId).color, '--p': w.task ? 1 : Math.min(1, (w.until - now) / ((w.mins || s.settings.weakness) * G.MIN)) }}><span className="chipface"><Face h={hero(s, w.heroId)} /></span><div><Tag s={s} id={w.heroId} /><WeakLine s={s} w={w} now={now} /></div></div>)}</>
}

/* ---------- Aktiver superkraft ---------- */
export function Power({ s, go, fire, nav, own }) {
  const me = myHero(s), now = useNow(), id = nav.heroId, h = hero(s, id), X = G.EXTRA[id], run = G.activeItems(s)[0], rest = G.others(s, [id])
  const it = G.touchable(s, id)[0], mine = !!it?.players.includes(id), [alt, setAlt] = useState(id === 'plan' && !run), [copy, setCopy] = useState('')
  const dodge = id === 'rev' && alt, role = id === 'rev' ? copy : id, chug = role === 'plan' && !dodge && (id === 'plan' ? alt : !it), item = chug || (dodge && !mine) ? null : it
  const override = role === 'plan' && !!item && !dodge, builds = !!item && !!role && !override && !dodge
  const cd = h.cooldownUntil - now, lock = run?.go ? `${actName(s, run.type)} er i gang og kan ikke endres. Vent til den er ferdig.` : G.busy(s)
  const why = G.blocked(s, id, now) || (me && me !== id ? `Bare mobilen til ${nm(s, id)} kan bruke denne kraften.` : '') || (run && !item && !dodge ? lock : '') || (id === 'plan' && !alt && !item ? 'Trenger en utfordring som ikke har startet ennå.' : '')
  const need = chug ? 2 : !item && !dodge && (role === 'chaos' || role === 'wild') ? 1 : 0
  const [picks, setT] = useState(() => G.fair(s, [id]).slice(0, 2)), t = need ? picks.slice(-need) : []
  const [mode, setMode] = useState('stop'), [type, setType] = useState(''), [out, setOut] = useState(''), [inn, setInn] = useState(''), [err, setErr] = useState('')
  const free = item ? G.others(s, [...item.players, ...item.banned, id]) : [], ps = item?.players || [], o2 = ps.includes(out) ? out : ps[0], i2 = free.includes(inn) ? inn : free[0]
  const toggle = p => t.includes(p) || setT(x => [...x.filter(y => y !== p), p].slice(-2))
  const use = () => setErr(fire(id, { targets: t, itemId: item?.id, mode, type, out: o2, in: i2, alt, copy }))
  return <div style={{ '--c': h.color }}>
    <Head title={h.name} back={own ? null : nav.itemId ? 'arena' : me && me !== id ? 'board' : 'home'} go={go} />
    <section className="powerhero"><div className="bigart"><Face h={h} /></div><h2>{alt ? X.name : h.power}</h2><p>{alt ? X.desc : builds ? `${actName(s, item.type)} venter på start. Kraften øker straffepotten.` : h.desc}</p></section>
    {G.activeWeak(s, now).filter(w => w.heroId === id).map(w => <WeakLine key={w.id} s={s} w={w} now={now} />)}
    {G.weakList(h).length > 1 && <ol className="wlist" aria-label="Svakhetene i rekkefølge">{G.weakList(h).map((w, i) => <li key={i} className={w.state}><b>{w.t}</b><em>{w.state === 'used' ? 'Brukt' : w.state === 'next' ? 'Neste' : ''}</em></li>)}</ol>}
    {X && cd <= 0 && (!me || me === id) && <div className="seg">{[[false, h.power], [true, X.name]].map(([k, n]) => <button key={n} className={alt === k ? 'on' : ''} aria-pressed={alt === k} onClick={() => { setAlt(k); setErr('') }}>{n}</button>)}</div>}
    {why ? <div className="blocked">{cd > 0 && <div className="ringhero"><Cool s={s} h={h} now={now} big /></div>}<p className="why">{why}</p>{cd > 0 || (me && me !== id) || G.owes(s, id, now) ? null : <Btn onClick={() => go(run ? 'arena' : 'bank')}>{run ? 'Gå til arenaen' : 'Start en aktivitet'}</Btn>}</div> : <>
      {id === 'rev' && !alt && <Pick label="Hvilken superkraft?">{rest.map(p => <Chip key={p} s={s} id={p} sub={hero(s, p).power} on={copy === p} onClick={() => { setCopy(p); setErr('') }} />)}</Pick>}
      {id === 'rev' && !alt && copy && !item && <p className="hint">{chug ? G.EXTRA.plan.desc : hero(s, copy).desc}</p>}
      {need > 0 && <Pick label={chug ? 'Hvem skal chugge?' : role === 'chaos' ? 'Hvem skal velge glass?' : 'Hvem skal kaste og trekke?'}>{rest.map(p => <Chip key={p} s={s} id={p} on={t.includes(p)} onClick={() => toggle(p)} />)}</Pick>}
      {override && <><div className="seg">{[['stop', 'Stopp'], ['change', 'Endre'], ['swap', 'Bytt person']].map(([k, n]) => <button key={k} className={mode === k ? 'on' : ''} disabled={k === 'swap' && !free.length} onClick={() => setMode(k)}>{n}</button>)}</div>
        {mode === 'change' && <label className="field">Ny aktivitet<select value={type} onChange={e => setType(e.target.value)}><option value="">Tilfeldig</option>{G.ACTS.filter(a => s.acts[a.id].on && a.id !== item.type).map(a => <option key={a.id} value={a.id}>{actName(s, a.id)}</option>)}</select></label>}
        {mode === 'swap' && <><Pick label="Ut">{ps.map(p => <Chip key={p} s={s} id={p} on={o2 === p} onClick={() => setOut(p)} />)}</Pick><Pick label="Inn">{free.map(p => <Chip key={p} s={s} id={p} on={i2 === p} onClick={() => setInn(p)} />)}</Pick></>}</>}
      {err && <p className="warn">{err}</p>}
      {(builds || override) && <p className="hint">Straffepott: {TWISTS[role]}.</p>}
      <button className="activate" disabled={id === 'rev' && !alt && !copy} onClick={use}>Aktiver {alt ? X.name : h.power}</button>
      <p className="hint">Gir {s.settings.cooldown} min lading. Neste svakhet{G.weakNr(h) && ` (${G.weakNr(h).toLowerCase()})`}: {G.nextWeak(h)}.</p></>}
  </div>
}

/* ---------- Aktivitetene som hører til kreftene ---------- */
const upd = (id, fn) => commit(s => { const it = s.arena.find(a => a.id === id); if (it?.status === 'active') fn(s, it) })
// Hver person krysser av for seg selv.
function Deal({ s, it }) {
  const live = it.status === 'active', l = it.data.list || []
  return <><ul className="deal-list">{l.map(e => <li key={e.id} className={e.done ? 'ok' : ''} style={{ '--c': hero(s, e.id).color }}><div><Tag s={s} id={e.id} /><b>{e.t}</b></div>{e.done ? <em>Gjort</em> : live && (allowed(s, [e.id]) ? <span className="acts">{!e.drink && <button onClick={() => upd(it.id, (s, it) => G.tick(s, it, e.id, true))}>Bytt</button>}<button className="go" onClick={() => upd(it.id, (s, it) => G.tick(s, it, e.id))}>Utført</button></span> : <em className="wait">Venter</em>)}</li>)}</ul></>
}
function Sing({ s, it }) {
  const live = it.status === 'active', [t, who, id] = it.data.song || [], me = myHero(s)
  if (!id) return null
  return <><p className="turn">{it.players.map((p, i) => <span key={p}>{i > 0 && (i === it.players.length - 1 ? ' og ' : ', ')}<Tag s={s} id={p} /></span>)} synger</p><p className="quote mission" key={id}>{t}</p><p className="hint">{who}</p>
    {live && !me && <iframe className="spot" key={'f' + id} title={`Spill ${t} på Spotify`} src={`https://open.spotify.com/embed/track/${id}?theme=0`} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />}
    {live && <Lyrics s={s} it={it} />}{live && <><a className="btn spotlink" href={`https://open.spotify.com/track/${id}`} target="_blank" rel="noreferrer">Åpne i Spotify</a><div className="row2"><Btn onClick={() => upd(it.id, G.newDuet)}>Ny sang</Btn><Btn kind="gold" onClick={() => upd(it.id, (s, it) => G.settle(s, it, `${G.names(s, it.players)} sang «${it.data.song[0]}».`))}>Vi sang den</Btn></div></>}</>
}
// To eller tre glass, ett med vann og resten med vodka. De fire første gangene kraften brukes, er det tre
const SIDES = { 2: ['Venstre', 'Høyre'], 3: ['Venstre', 'Midten', 'Høyre'] }
function Glasses({ s, it }) {
  const d = it.data, p = it.players[0], me = myHero(s), boss = me ? me === it.by : false, [peek, setPeek] = useState(false), done = d.pick != null
  const { n, water } = G.glasses(it), side = SIDES[n], hot = side.filter((_, g) => g !== water)
  return <><div className={'glasses' + (n > 2 ? ' three' : '')}>{side.map((name, g) => <div key={g} className={done && d.pick === g ? 'chosen' : ''}><Glass on={done} hot={done && g !== water} /><b>{done ? (g !== water ? 'Vodka' : 'Vann') : name}</b></div>)}</div>
    {done ? <><p className="turn">{d.text}</p><Deal s={s} it={it} /></> : <>
      {(boss || (!me && !s.claims[it.by])) && <div className="secret"><p>Bare for <Tag s={s} id={it.by} /></p>{peek ? <><b>{hot[0]}{hot[1] && ` og ${hot[1].toLowerCase()}`}: vodka. {side[water]}: vann.</b><button onClick={() => setPeek(false)}>Skjul</button></> : <button onClick={() => setPeek(true)}>Se hva som skal i glassene</button>}</div>}
      {me && !boss && me !== p && <p className="hint"><Tag s={s} id={it.by} /> fyller glassene i skjul.</p>}
      <p className="turn">{me === p ? 'Velg et glass.' : <><Tag s={s} id={p} /> velger et glass.</>}</p>
      {allowed(s, [p]) && <div className={n > 2 ? 'row3' : 'row2'}>{side.map((name, g) => <Btn key={g} kind="gold" onClick={() => upd(it.id, (s, it) => G.chooseGlass(s, it, g))}>{name}</Btn>)}</div>}</>}</>
}
// Terningkastene som gir den utfordrede en shot. Resten slår tilbake på den som brukte kraften, og de blir flere jo oftere kraften er brukt
function Luck({ s, it }) {
  const d = it.data, p = it.players[0], ok = allowed(s, [p]), k = G.luckRisk(it), good = [1, 2, 3, 4, 5, 6].filter(x => !k.bad.includes(x))
  return <><div className="lucky"><Die value={d.die} /><Card card={d.card} up={!!d.card} /></div>
    {d.list ? <Deal s={s} it={it} /> : <><p className="turn">{myHero(s) === p ? 'Din tur. ' : <><Tag s={s} id={p} />: </>}{d.die ? 'Trekk et kort.' : 'Kast terningen.'}</p>{ok && <Btn kind="gold" onClick={() => upd(it.id, d.die ? G.drawLuck : G.rollLuck)}>{d.die ? 'Trekk kort' : 'Kast'}</Btn>}
      <p className="hint">Terning {good.slice(0, -1).join(', ')} og {good.at(-1)} gir en shot, og kort fra 2 til 10 gir en til. Ellers må <Tag s={s} id={it.by} /> drikke.</p></>}</>
}
export const PVIEWS = { deal: Deal, sing: Sing, glass: Glasses, luck: Luck }
