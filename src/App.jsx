import { Fragment, useEffect, useRef, useState } from 'react'
import { useGame, useNow, useNet, commit, saveFailed, myHero, isAdmin, allowed } from './store.js'
import * as G from './game.js'
import { Face, Tag, Btn, Deal, Die } from './ui.jsx'
import { TabIcon, Head, Bank, Deck, More, Feed, Program, Vote, Settings, shrink } from './pages.jsx'
import Home from './home.jsx'
import Full from './full.jsx'
import QrScreen from './qrscreen.jsx'
import { Join, Profile, Offline, AdminMenu, Lobby, StartAll, JoinCorner } from './lobby.jsx'
import { Prep, Crowd } from './prep.jsx'
import { VIEWS } from './activities.jsx'
import { Pot, Penalty, Helpers } from './parts.jsx'
import { Power, Weak, PVIEWS } from './power.jsx'
import Back from './back.jsx'
import Stage from './stage.jsx'
import Versus from './versus.jsx'
import Fight3D from './fight3d.jsx'
import VS3D from './vs3d.jsx'
import { armSound, useSoundReady, weakSound } from './sound.js'
import Karaoke from './karaoke.jsx'
import { useSpotify, login, finishLogin, startPlayer, wake } from './spotify.js'
import './extra.css'
import './theme.css'
import './poster.css'
import './depth.css'
import './props.css'
const { hero, act, actName } = G

export default function App() {
  const s = useGame(), net = useNet(), guest = net.mode === 'guest', display = net.mode === 'host', me = myHero(s), admin = isAdmin(s), [nav, setNav] = useState({ page: 'home' }), [fx, setFx] = useState(null)
  useEffect(() => { if (!guest && s.heroes[0].gen !== G.GEN) commit(G.upgrade); else if (!guest && s.heroes.some(h => /grytehansker/.test(h.weakness))) commit(G.mittens) }, [guest, s.heroes[0].gen])
  const go = (page, o = {}) => { setNav({ page, ...o }); window.scrollTo(0, 0) }
  // Storskjermen: når en battle starter fra en mobil, vises battle-sliden og så arenaen
  const seen = useRef(null), [vs, setVs] = useState(null), [fight, setFight] = useState(null)
  // Storskjermen: lyd når en ny svakhet slår inn
  const sing = display ? G.activeItems(s).find(a => (a.type === 'sing' || a.type === 'song') && a.data?.song && a.go !== false) : null
  const seenWeak = useRef(null)
  useEffect(() => {
    if (!display) return
    const ids = s.weak.map(w => w.id)
    if (seenWeak.current && ids.some(id => !seenWeak.current.has(id))) weakSound()
    seenWeak.current = new Set(ids)
  }, [display, s.weak])
  useEffect(() => {
    const on = G.activeItems(s)
    if (!seen.current) { seen.current = new Set(on.map(a => a.id)); return }
    const fresh = on.find(a => !seen.current.has(a.id)); on.forEach(a => seen.current.add(a.id))
    // En ny battle tar over skjermen: en kamp som ennå går, avsluttes, så den ikke blir liggende oppå den nye sliden
    if (fresh && net.mode === 'host' && !fx && !(nav.page === 'arena' && nav.itemId === fresh.id)) { setVs(fresh.id); setFight(null) }
  }, [s.arena])
  // Storskjermen styrer seg selv: arenaen når noe pågår, heltene ellers
  useEffect(() => {
    if (!display || vs || fight) return
    const a = G.activeItems(s)[0]
    if (a && !(nav.page === 'arena' && nav.itemId === a.id)) go('arena', { itemId: a.id })
    else if (!a && (nav.page !== 'arena' ? nav.page !== 'home' : !s.arena.some(x => x.id === nav.itemId))) go('home')
  }, [display, vs, fight, s.arena, nav.page, nav.itemId])
  const fire = (id, o) => { const r = commit(d => G.activate(d, id, o)); if (!r.ok) return r.text; setFx({ id, ...r }); go(r.itemId ? 'arena' : 'home', { itemId: r.itemId }); return '' }
  const P = { home: guest && !admin ? Mine : Home, board: Home, power: Power, arena: Arena, bank: Bank, deck: Deck, weak: Weak, more: More, feed: Feed, program: Program, settings: Settings, vote: Vote }[nav.page]
  const live = G.activeItems(s).length, tab = { power: 'home', bank: 'arena', feed: 'more', program: 'more', settings: 'more', vote: 'more' }[nav.page] || nav.page
  if (guest && (!net.ready || (!me && !admin))) return <><main className="p-join"><Join s={s} /></main><Offline /></>
  const tabs = guest && !admin ? [['home', 'Min helt'], ['arena', 'Arena'], ['deck', 'Kort'], ['board', 'Alle'], ['more', 'Mer']] : [['home', 'Helter'], ['arena', 'Arena'], ['deck', 'Kort'], ['weak', 'Svakheter'], ['more', 'Mer']]
  return <>
    <main inert={display} className={'p-' + (nav.page === 'board' ? 'home' : me && nav.page === 'home' ? 'mine' : nav.page) + (display ? ' display' : '')} key={nav.page + (nav.heroId || '') + (nav.itemId || '')}>{guest && <StartAll s={s} />}{saveFailed && <p className="warn">Mobilen lar ikke appen lagre. Slå av privat nettlesing, så overlever spillet at siden lukkes.</p>}<P s={s} go={go} fire={fire} nav={nav} />{admin && nav.page === 'more' && <AdminMenu go={go} />}{!guest && nav.page === 'more' && <Lobby s={s} />}</main>
    {display ? <><Stage /><div className="displayfull"><SpotifyLink /><SoundHint /><button className="fullbtn resetbtn" onClick={() => confirm('Nullstille spillet? Krefter, svakheter, arena, kort og poeng starter på nytt. Navn, bilder, program og hvem som spiller hvem beholdes.') && (commit(G.resetGame), go('home'))}>Nullstill</button><Full /></div><JoinCorner s={s} /></> : <nav className="tabs">{tabs.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><TabIcon k={k === 'board' ? 'weak' : k} />{t}{k === 'arena' && live > 0 && <em>{live}</em>}</button>)}</nav>}
    {fx && <Blast s={s} fx={fx} close={() => setFx(null)} />}
    <Offline />
    <Defs /><div className="grade" aria-hidden="true" />{display && <QrScreen s={s} busy={!!vs || !!fight || !!sing} />}
    {sing && <Karaoke s={s} it={sing} hold={!!vs || !!fight} hidden={!!vs || !!fight || (nav.page === 'arena' && nav.itemId !== sing.id)} />}
    {/* Følger det en 3D-kamp, blir sliden stående til kampen har tegnet sitt første bilde (ready), så skjermen aldri er svart imellom.
        De to står da side om side en liten stund, så de må ha hver sin nøkkel selv om de gjelder samme battle */}
    {vs && <Versus key={'vs' + vs} s={s} id={vs} done={() => { const it = s.arena.find(a => a.id === vs); if (it && it.status === 'active' && (it.power || it.players.length === 2)) setFight(vs); else { setVs(null); go('arena', { itemId: vs }) } }} />}
    {fight && <Fight3D key={'kamp' + fight} s={s} id={fight} ready={() => setVs(v => v === fight ? null : v)} done={() => { setVs(v => v === fight ? null : v); setFight(null); if (s.arena.some(a => a.id === fight)) go('arena', { itemId: fight }) }} />}
  </>
}

function Blast({ s, fx, close }) {
  const h = hero(s, fx.id), ref = useRef()
  useEffect(() => { ref.current?.focus() }, [])
  return <div className="blast" style={{ '--c': h.color }} role="dialog" aria-modal="true" aria-label={fx.title || h.power} onClick={close}>
    <div className="rays" /><div className="blastin"><div className="blastface"><Face h={h} /></div><h2>{fx.title || h.power}</h2>
      {fx.dice && <Die value={fx.dice} />}{fx.card && <Deal card={fx.card} delay={500} />}
      <p className="blasttext">{fx.text}</p>{fx.weakness && <p className="blastweak">{fx.timed ? `Svakhet i ${s.settings.weakness} min: ` : 'Svakhet: '}{fx.nr && <span className="nr">{fx.nr}. </span>}<b>{fx.weakness}</b></p>}
      <button ref={ref} className="btn gold" onClick={close}>{fx.itemId ? 'Til arenaen' : 'Fortsett'}</button></div></div>
}

/* ---------- Min helt (mobil) ---------- */
function Mine(p) {
  const { s, go } = p, me = myHero(s), live = G.activeItems(s), mine = live.find(a => a.players.includes(me)), it = mine || live[0], job = it?.prep?.crew.find(c => c.id === me)
  return <><div className="minetop"><Full guest /></div>{it && <button className="callout" onClick={() => go('arena', { itemId: it.id })}><b>{mine ? `Du skal i ilden: ${actName(s, it.type)}` : `${actName(s, it.type)} pågår`}</b>{mine ? 'Trykk for å bli med' : job ? `Du er ${job.job.toLowerCase()}. Trykk for å følge med` : 'Trykk for å følge med'}</button>}
    {!hero(s, me).img && <Selfie s={s} id={me} />}<Power key={me + (it?.id || '')} {...p} nav={{ heroId: me }} own /><Profile s={s} /></>
}

// Uten bilde er heltekortet på storskjermen bare et emblem. Be om et bilde med en gang.
function Selfie({ s, id }) {
  const [err, setErr] = useState('')
  return <label className="selfie" style={{ '--c': hero(s, id).color }}><b>Legg til et bilde av deg</b>Det blir heltekortet ditt på storskjermen.<span className="btn gold">Ta bilde</span>
    <input type="file" accept="image/*" capture="user" onChange={async e => { const f = e.target.files[0]; if (!f) return; try { const img = await shrink(f); commit(d => { hero(d, id).img = img }); setErr('') } catch { setErr('Bildet kunne ikke åpnes. Prøv igjen.') } }} />{err && <p className="warn">{err}</p>}</label>
}

// Storskjermen: lyden låses opp ved første trykk. Til da står en liten påminnelse ved Fullskjerm.
let armed = false
function SoundHint() {
  useEffect(() => { if (armed) return; armed = true; armSound(); addEventListener('pointerdown', wake, { capture: true, passive: true }); finishLogin().then(startPlayer) }, [])
  return useSoundReady() ? null : <span className="soundhint">Trykk på skjermen for lyd</span>
}
// Spotify: én knapp for å koble til, ellers bare en liten status
function SpotifyLink() {
  const sp = useSpotify()
  if (!sp.setup) return null
  if (sp.error) return <><span className="spoterr">{sp.error}</span>{!sp.linked && <button className="spotbtn" onClick={login}>Koble til Spotify</button>}</>
  if (!sp.linked) return <button className="spotbtn" onClick={login}>Koble til Spotify</button>
  return <span className="spotok">{sp.ready ? 'Spotify klar' : 'Spotify starter …'}</span>
}

/* Lysfiltre for metallteksten: fas med høylys oppe til venstre */
function Defs() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
    <filter id="bevel" x="-5%" y="-25%" width="110%" height="150%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b" />
      <feSpecularLighting in="b" surfaceScale="4" specularConstant="1.25" specularExponent="26" lightingColor="#fff" result="s"><feDistantLight azimuth="225" elevation="42" /></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="s2" />
      <feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".85" k4="0" />
    </filter>
    <filter id="bevel-s" x="-5%" y="-25%" width="110%" height="150%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation=".8" result="b" />
      <feSpecularLighting in="b" surfaceScale="2.5" specularConstant="1" specularExponent="22" lightingColor="#fff" result="s"><feDistantLight azimuth="225" elevation="45" /></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="s2" />
      <feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".7" k4="0" />
    </filter>
  </defs></svg>
}

/* ---------- Arena ---------- */
// Spillerne som små plakatkort øverst i arenaen
function Cast({ s, it }) {
  const ps = it.players.map(p => hero(s, p)), duel = ps.length === 2, host = useNet().mode === 'host'
  return <div className={'cast' + (ps.length > 4 ? ' many' : '')}>{ps.map((h, i) => <Fragment key={h.id}>{duel && i === 1 && (host ? <span className="castvs3"><VS3D a={ps[0].color} b={ps[1].color} /></span> : <b className="castvs">VS</b>)}
    <span className={'castp' + (it.result?.winner === h.id ? ' won' : it.result?.loser === h.id ? ' lost' : '')} style={{ '--c': h.color }}><span className="castface"><Face h={h} /></span><b>{G.nm(s, h.id)}</b></span></Fragment>)}</div>
}

function Arena({ s, go, nav }) {
  const now = useNow(), owes = a => a.result?.penalty?.state === 'open', first = () => (G.activeItems(s)[0] || s.arena.find(owes))?.id
  const [id] = useState(() => nav.itemId || first()), it = s.arena.find(a => a.id === id) || s.arena.find(a => a.id === first()), act1 = it?.status === 'active'
  // Forsvinner aktiviteten fordi en annen mobil avsluttet den, går alle til forsiden
  const here = s.arena.some(a => a.id === id), was = useRef(false)
  useEffect(() => { if (here) was.current = true; else if (was.current) go('home') }, [here])
  const close = () => { commit(d => { const x = d.arena.find(a => a.id === it.id); if (!x) return; if (x.status === 'active') G.stop(d, x, `${actName(d, x.type)} ble hoppet over.`); d.arena = d.arena.filter(a => a.id !== it.id) }) }
  const home = () => { close(); go('home') }
  if (!it) return <><Head title="Battle Arena" /><div className="empty"><TabIcon k="arena" /><p>Ingen utfordringer akkurat nå. Bruk en superkraft, eller start en aktivitet selv.</p><Btn kind="gold" onClick={() => go('bank')}>Start en aktivitet</Btn></div></>
  const View = VIEWS[it.type] || PVIEWS[it.type], byH = hero(s, it.by), weak = G.activeWeak(s, now).filter(w => it.players.includes(w.heroId))
  return <><Head title="Battle Arena">{!act1 && <button className="plus" aria-label="Start en aktivitet" onClick={() => go('bank')}>+</button>}</Head>
    <div className="split"><div><article className={'arena a-' + it.type} style={{ '--c': byH.color }}>
      <div className="arenahead"><h2>{actName(s, it.type)}</h2><p>{it.power ? <>{it.power} fra <Tag s={s} id={it.by} /></> : act(it.type).desc}</p><Cast s={s} it={it} />
        {act1 && !PVIEWS[it.type] && <Pot s={s} it={it} />}
        {act1 && weak.length > 0 && <div className="reminders">{weak.map(w => <p key={w.id}><Tag s={s} id={w.heroId} /> {w.text}</p>)}</div>}
        {it.notes.length > 0 && <ul className="notes">{it.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}</div>
      {act1 && it.go === false ? <Prep s={s} it={it} /> : <View key={it.id + it.type + it.players.join()} s={s} it={it} />}
      {it.result && <div className="result" role="status">{it.status === 'done' && it.result.winner && !it.result.penalty && <Face h={hero(s, it.result.winner)} />}<strong>{it.result.text}</strong><Crowd s={s} it={it} /><Penalty s={s} it={it} />{!owes(it) && <Back key={it.id} onDone={home} />}</div>}
    </article>
    </div><aside>
    {act1 && <>{!it.go && <fieldset className="pick"><legend>Bygg på med en superkraft</legend><Helpers s={s} it={it} now={now} blocked={G.blocked} go={go} /></fieldset>}
      {allowed(s, [...it.players, it.by]) && <Btn kind="quiet wide" onClick={home}>Hopp over</Btn>}<p className="hint">Alt er frivillig. Ingen trenger å forklare et nei.</p></>}</aside></div>
  </>
}
