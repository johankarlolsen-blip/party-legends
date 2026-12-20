import { useEffect, useRef, useState } from 'react'
import { useGame, useNow, useNet, commit, saveFailed, myHero, isAdmin, allowed, startHost } from './store.js'
import * as G from './game.js'
import { Face, Tag, Btn, Deal, Die } from './ui.jsx'
import { TabIcon, Head, Bank, Deck, More, Feed, Program, Vote, Settings } from './pages.jsx'
import Home from './home.jsx'
import Full from './full.jsx'
import { Join, Profile, Offline, AdminMenu, Lobby } from './lobby.jsx'
import { Prep, Crowd } from './prep.jsx'
import { VIEWS } from './activities.jsx'
import { Pot, Penalty, Helpers } from './parts.jsx'
import { Power, Weak, PVIEWS } from './power.jsx'
import Back from './back.jsx'
import QrScreen from './qrscreen.jsx'
import { Fight, Versus } from './fight.jsx'
import './extra.css'
const { hero, act, actName } = G

export default function App() {
  const s = useGame(), net = useNet(), guest = net.mode === 'guest', me = myHero(s), admin = isAdmin(s), [nav, setNav] = useState({ page: 'home' }), [fx, setFx] = useState(null), [qr, setQr] = useState(true), [vs, setVs] = useState(null)
  const openQr = () => { if (net.mode === 'solo') startHost(); setQr(true) }, host = net.mode === 'host', all = s.heroes.every(h => s.claims[h.id]), cur = G.activeItems(s)[0], seen = useRef(cur?.id)
  // Siden åpnes med QR-koden klar. Den kommer ikke tilbake av seg selv når alle har vært inne.
  useEffect(() => { if (net.mode === 'solo') startHost() }, [])
  useEffect(() => { if (host && all) setQr(false) }, [host, all])
  // Storskjermen viser kampen så snart noen starter noe
  useEffect(() => { if (!cur || cur.id === seen.current) return; seen.current = cur.id; if (host && !(qr && !all)) { setVs(cur.id); setNav(n => n.page === 'home' ? { page: 'arena', itemId: cur.id } : n) } }, [cur?.id, host])
  useEffect(() => { if (!guest && s.heroes[0].gen !== 2) commit(G.upgrade); else if (!guest && s.heroes.some(h => /grytehansker/.test(h.weakness))) commit(G.mittens) }, [guest, s.heroes[0].gen])
  const go = (page, o = {}) => { setNav({ page, ...o }); window.scrollTo(0, 0) }
  const fire = (id, o) => { const r = commit(d => G.activate(d, id, o)); if (!r.ok) return r.text; setFx({ id, ...r }); go(r.itemId ? 'arena' : 'home', { itemId: r.itemId }); return '' }
  const P = { home: guest && !admin ? Mine : Home, board: Home, power: Power, arena: Arena, bank: Bank, deck: Deck, weak: Weak, more: More, feed: Feed, program: Program, settings: Settings, vote: Vote }[nav.page]
  const live = G.activeItems(s).length, tab = { power: 'home', bank: 'arena', feed: 'more', program: 'more', settings: 'more', vote: 'more' }[nav.page] || nav.page
  if (guest && (!net.ready || (!me && !admin))) return <><main className="p-join"><Join s={s} /></main><Offline /></>
  const tabs = guest && !admin ? [['home', 'Min helt'], ['arena', 'Arena'], ['deck', 'Kort'], ['board', 'Alle'], ['more', 'Mer']] : [['home', 'Helter'], ['arena', 'Arena'], ['deck', 'Kort'], ['weak', 'Svakheter'], ['more', 'Mer']]
  return <>
    <main className={'p-' + (nav.page === 'board' ? 'home' : me && nav.page === 'home' ? 'mine' : nav.page)} key={nav.page + (nav.heroId || '')}>{saveFailed && <p className="warn">Mobilen lar ikke appen lagre. Slå av privat nettlesing, så overlever spillet at siden lukkes.</p>}<P s={s} go={go} fire={fire} nav={nav} openQr={openQr} />{admin && nav.page === 'more' && <AdminMenu go={go} />}{net.mode === 'host' && nav.page === 'more' && <Lobby s={s} />}</main>
    <nav className="tabs">{tabs.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><TabIcon k={k === 'board' ? 'weak' : k} />{t}{k === 'arena' && live > 0 && <em>{live}</em>}</button>)}</nav>
    {fx && <Blast s={s} fx={fx} close={() => setFx(null)} />}
    {vs && !fx && s.arena.some(a => a.id === vs) && <Versus key={vs} s={s} it={s.arena.find(a => a.id === vs)} title={actName(s, s.arena.find(a => a.id === vs).type)} close={() => setVs(null)} />}
    {host && qr && !all && <QrScreen s={s} close={() => setQr(false)} />}
    <Offline />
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
    <Power key={me + (it?.id || '')} {...p} nav={{ heroId: me }} own /><Profile s={s} /></>
}

/* ---------- Arena ---------- */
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
      <div className="arenahead"><h2>{actName(s, it.type)}</h2><p>{it.power ? <>{it.power} fra <Tag s={s} id={it.by} /></> : act(it.type).desc}</p></div>
      <Fight key={it.id + it.type} s={s} it={it} />
      {act1 && it.go === false ? <Prep s={s} it={it} /> : <View key={it.id + it.type + it.players.join()} s={s} it={it} />}
      {it.result && <div className="result" role="status">{it.status === 'done' && it.result.winner && !it.result.penalty && <Face h={hero(s, it.result.winner)} />}<strong>{it.result.text}</strong><Crowd s={s} it={it} /><Penalty s={s} it={it} />{!owes(it) && <Back key={it.id} onDone={home} />}</div>}
    </article>
    </div><aside>{act1 && !PVIEWS[it.type] && <Pot s={s} it={it} />}
    {act1 && weak.length > 0 && <div className="reminders">{weak.map(w => <p key={w.id}><Tag s={s} id={w.heroId} /> {w.text}</p>)}</div>}
    {it.notes.length > 0 && <ul className="notes">{it.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
    {act1 && <>{!it.go && <fieldset className="pick"><legend>Bygg på med en superkraft</legend><Helpers s={s} it={it} now={now} blocked={G.blocked} go={go} /></fieldset>}
      {allowed(s, [...it.players, it.by]) && <Btn kind="quiet wide" onClick={home}>Hopp over</Btn>}<p className="hint">Alt er frivillig. Ingen trenger å forklare et nei.</p></>}</aside></div>
  </>
}
