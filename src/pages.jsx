import { useState } from 'react'
import { useNow, useNet, commit, replaceAll, isAdmin } from './store.js'
import * as G from './game.js'
import { Face, Chip, Tag, Btn, Card, Deal, Die, clock, hhmm } from './ui.jsx'
import { KINDS } from './penalty.js'
const { nm, hero, act, actName } = G

/* ---------- Felles ---------- */
export const TabIcon = ({ k }) => <svg viewBox="0 0 24 24" aria-hidden="true">{{ home: <path d="M12 2 20 6V12C20 17 16 20 12 22 8 20 4 17 4 12V6Z" />, arena: <path d="M4 4 18 18M20 4 6 18M3 16 8 21M21 16 16 21" />, deck: <path d="M8 3H19V17H8ZM5 7V21H15" />, weak: <path d="M13 2 5 13H11L10 22 19 10H13Z" />, more: <path d="M4 6H20M4 12H20M4 18H20" /> }[k]}</svg>
export const Head = ({ title, back, go, children }) => <header className="head">{back && <button className="backbtn" aria-label="Tilbake" onClick={() => go(back)}>‹</button>}<h1>{title}</h1>{children}</header>
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const sorted = s => [...s.program].sort((a, b) => toMin(a.time) - toMin(b.time))
export function status(s, now) { const d = new Date(now), m = d.getHours() * 60 + d.getMinutes(), p = sorted(s); return { cur: p.filter(x => toMin(x.time) <= m).at(-1), next: p.map(x => ({ ...x, min: toMin(x.time) })).find(x => x.min > m), m } }
export const Pick = ({ label, children }) => <fieldset className="pick"><legend>{label}</legend><div className="chips">{children}</div></fieldset>
export const Opt = ({ on, children, ...p }) => <button type="button" className={'opt' + (on ? ' on' : '')} aria-pressed={!!on} {...p}>{children}</button>

/* ---------- Aktivitetsbank ---------- */
const ICON = { rps: '✊', highcard: '🂡', highdice: '⚅', redblack: '◐', higherlower: '⇅', bluff: '🥃', poker: '😐', cardrace: '⚡', chug: '🥤', roulette: '🎯', cheers: '🥂', song: '🎤', mini: '★' }
export function Bank({ s, go }) {
  const [type, setType] = useState(null), [p, setP] = useState([]), a = type && act(type), wait = G.busy(s)
  const open = x => { const d = act(x), all = G.shuffle(s.heroes.map(h => h.id)); setType(x); setP(all.slice(0, ['cheers', 'song', 'roulette'].includes(x) ? 7 : Math.min(2, d.max))); window.scrollTo(0, 0) }
  const toggle = h => setP(x => x.includes(h) ? x.filter(i => i !== h) : [...x, h].slice(-a.max))
  if (wait) return <><Head title="Velg aktivitet" back="home" go={go} /><div className="empty"><TabIcon k="arena" /><p>{wait}</p><Btn kind="gold" onClick={() => go('arena')}>Gå til arenaen</Btn></div></>
  if (a) return <><header className="head"><button className="backbtn" aria-label="Tilbake" onClick={() => setType(null)}>‹</button><h1>{actName(s, type)}</h1></header><p className="lead">{a.desc}.</p>
    <Pick label={a.min === a.max ? (a.min === 1 ? 'Hvem?' : 'Velg to') : `Velg ${a.min} til ${a.max}`}>{s.heroes.map(h => <Chip key={h.id} s={s} id={h.id} on={p.includes(h.id)} onClick={() => toggle(h.id)} />)}</Pick>
    <Btn kind="gold wide" disabled={p.length < a.min} onClick={() => { const it = commit(d => { const on = G.activeItems(d)[0]; if (on) return on; const it = G.start(d, type, p); G.log(d, `${actName(d, type)} startet med ${G.names(d, p)}.`, p[0]); return it }); go('arena', { itemId: it.id }) }}>Start</Btn></>
  const on = G.ACTS.filter(x => s.acts[x.id].on)
  return <><Head title="Velg aktivitet" back="home" go={go} /><Btn kind="gold wide" disabled={!on.length} onClick={() => open(G.pick(on).id)}>Overrask oss</Btn>
    <div className="bank">{on.map(x => <button key={x.id} onClick={() => open(x.id)}><span>{ICON[x.id]}</span><b>{actName(s, x.id)}</b><small>{x.desc}</small></button>)}</div></>
}

/* ---------- Kortstokk og terning ---------- */
export function Deck({ s, go }) {
  const [hand, setHand] = useState([]), [k, setK] = useState(0), [dice, setDice] = useState([0]), [roll, setRoll] = useState(0), [msg, setMsg] = useState(''), top = hand.at(-1), info = top && G.SUIT_INFO[top.s], live = G.activeItems(s)[0]
  const pull = n => { const c = commit(d => { const c = G.draw(d, n); G.log(d, `Trakk ${c.map(x => G.SUITS[x.s] + G.rankName(x.r)).join(', ')}.`); return c }); setHand(c); setK(x => x + 1); setMsg('') }
  const begin = () => { const l = info.acts.filter(a => s.acts[a].on), t = G.pick(l.length ? l : info.acts), a = act(t); const it = commit(d => { const on = G.activeItems(d)[0]; if (on) return on; const it = G.start(d, t, G.shuffle(d.heroes.map(h => h.id)).slice(0, ['cheers', 'song', 'roulette'].includes(t) ? 7 : Math.min(2, a.max))); G.log(d, `${info.name} startet ${actName(d, t)}.`); return it }); go('arena', { itemId: it.id }) }
  const curse = () => setMsg(commit(d => { const v = G.pick(d.heroes).id, w = G.addWeak(d, v, G.randomWeak(d, v), Date.now()), t = `${nm(d, v)} fikk svakheten «${w.text}».`; G.log(d, t, v); return t }))
  const change = () => { commit(d => { const it = d.arena.find(a => a.id === live.id); if (!it || it.status !== 'active' || it.go) return; const t = G.randomAct(d, it.type); G.changeType(d, it, t); G.log(d, `Spar endret utfordringen til ${actName(d, t)}.`) }); go('arena', { itemId: live.id }) }
  return <><Head title="Kortstokk" /><div className="table">{hand.length ? <div className={'fan f' + hand.length} key={k}>{hand.map((c, i) => <Deal key={i} card={c} small={hand.length > 2} delay={i * 160} />)}</div> : <div className="pile"><Card up={false} /><Card up={false} /><Card up={false} /></div>}</div>
    <p className="lead center">{s.deck.length} av 52 kort igjen</p>
    <div className="draws">{[1, 2, 3, 5].map(n => <Btn key={n} kind={n === 1 ? 'gold' : ''} onClick={() => pull(n)}>{n === 1 ? 'Trekk' : n}</Btn>)}<Btn onClick={() => { commit(d => { G.reshuffle(d); G.log(d, 'Kortstokken ble stokket.') }); setHand([]); setMsg('') }}>Stokk</Btn></div>
    {hand.length === 1 && <div className="suit"><p><b>{info.name}</b> {info.text}</p>{msg ? <p className="turn">{msg}</p> : top.s === 'S' ? <div className="row2"><Btn onClick={curse}>Gi svakhet</Btn><Btn disabled={!live || live.go} onClick={change}>Endre aktivitet</Btn></div> : <Btn disabled={!!live} onClick={begin}>Start aktivitet</Btn>}</div>}
    <h2 className="sec">Terning</h2><div className="dicebox">{dice.map((d, i) => <Die key={i} value={d} roll={roll} />)}</div>
    <div className="row2">{[1, 2].map(n => <Btn key={n} kind="gold" onClick={() => { const v = Array.from({ length: n }, () => 1 + G.rnd(6)); setDice(v); setRoll(r => r + 1); commit(d => G.log(d, `Terningkast: ${v.join(' og ')}.`)) }}>{n === 1 ? 'Kast én' : 'Kast to'}</Btn>)}</div></>
}

/* ---------- Svakheter ---------- */
export function Weak({ s }) {
  const now = useNow(), l = G.activeWeak(s, now).sort((a, b) => a.until - b.until)
  return <><Head title="Aktive svakheter" />{!l.length && <div className="empty"><TabIcon k="weak" /><p>Ingen er svekket. En svakhet dukker opp her når noen bruker superkraften sin.</p></div>}
    {l.map(w => { const h = hero(s, w.heroId); return <div className="weakcard" key={w.id} style={{ '--c': h.color, '--p': Math.min(1, (w.until - now) / (s.settings.weakness * G.MIN)) }}><span className="chipface"><Face h={h} /></span><div><Tag s={s} id={h.id} /><p>{w.text}</p></div><b className="count">{clock(w.until - now)}</b></div> })}</>
}

/* ---------- Mer ---------- */
export const More = ({ s, go }) => { const guest = useNet().mode === 'guest', boss = !guest || isAdmin(s); return <><Head title="Mer" /><div className="menu">{[['feed', 'Battle Feed', `${s.feed.length} hendelser`], ['program', 'Program', '12:00 til 21:00'], ['vote', 'Avstemning', s.votes.open ? 'Resultatet er klart' : `${s.votes.n} av 7 har stemt`], ['settings', 'Innstillinger', 'Navn, bilder, krefter og tider']].filter(x => !guest || x[0] !== 'settings').map(([k, t, d]) => <button key={k} onClick={() => go(k)}><b>{t}</b><small>{d}</small></button>)}</div>{boss && <Btn kind="wide" onClick={() => confirm('Nullstille spillet? Krefter, svakheter, arena, kort og poeng starter på nytt. Navn, bilder, program og hvem som spiller hvem beholdes.') && (commit(G.resetGame), go('home'))}>Nullstill spillet</Btn>}</> }
export const Feed = ({ s, go }) => <><Head title="Battle Feed" back="more" go={go} />{!s.feed.length && <div className="empty"><p>Her samles alt som skjer gjennom kvelden. Aktiver en superkraft for å komme i gang.</p></div>}
  <ol className="feed">{s.feed.map(f => <li key={f.id} style={{ '--c': f.heroId ? hero(s, f.heroId).color : '#777' }}><time>{hhmm(f.t)}</time><p>{f.text}</p></li>)}</ol></>
export function Program({ s, go }) {
  const now = useNow(10000), [edit, setEdit] = useState(false), { cur } = status(s, now), set = (id, k, v) => commit(d => { d.program.find(p => p.id === id)[k] = v })
  return <><Head title="Program" back="more" go={go}><button className="plus text" onClick={() => setEdit(!edit)}>{edit ? 'Ferdig' : 'Rediger'}</button></Head>
    <ol className="program">{(edit ? s.program : sorted(s)).map(p => <li key={p.id} className={cur?.id === p.id ? 'now' : ''}>{edit ? <><input type="time" aria-label="Klokkeslett" value={p.time} onChange={e => e.target.value && set(p.id, 'time', e.target.value)} /><input aria-label="Aktivitet" value={p.title} onChange={e => set(p.id, 'title', e.target.value)} /><button aria-label={'Slett ' + p.title} className="x" onClick={() => commit(d => { d.program = d.program.filter(x => x.id !== p.id) })}>×</button></> : <><time>{p.time}</time><b>{p.title}</b>{cur?.id === p.id && <em>Nå</em>}</>}</li>)}</ol>
    {edit && <Btn onClick={() => commit(d => { d.program.push({ id: G.uid(), time: '19:30', title: 'Nytt punkt' }) })}>Legg til</Btn>}</>
}

/* ---------- Avstemning ---------- */
export function Vote({ s, go }) {
  const [step, setStep] = useState('start'), [v, setV] = useState({}), [txt, setTxt] = useState(''), V = s.votes, net = useNet(), guest = net.mode === 'guest', stamp = `${net.code}-${V.round || 0}`
  const [voted, setVoted] = useState(() => { try { return localStorage.getItem('party-legends-stemt') } catch { return '' } })
  const add = () => { const t = txt.trim(); if (!t) return; commit(d => { if (!d.moments.includes(t)) d.moments.push(t) }); setV({ ...v, moment: t }); setTxt('') }
  if (V.open) return <><Head title="Kåringen" back="more" go={go} />{G.CATS.map(c => { const t = V.tally[c.id] || {}, m = Math.max(0, ...Object.values(t)), w = Object.keys(t).filter(k => t[k] === m); return <section className="award" key={c.id}><h2>{c.name}</h2>{w.length ? w.map(x => c.id === 'moment' ? <p className="quote" key={x}>{x}</p> : <div className="winner" key={x} style={{ '--c': hero(s, x).color }}><Face h={hero(s, x)} /><strong>{hero(s, x).name}</strong>{hero(s, x).player && <span>{hero(s, x).player}</span>}</div>) : <p>Ingen stemmer</p>}{w.length > 0 && <small>{m} {m === 1 ? 'stemme' : 'stemmer'}{w.length > 1 && ' hver'}</small>}</section> })}<Btn onClick={() => confirm('Slette alle stemmer og stemme på nytt?') && commit(d => { d.votes = { n: 0, tally: {}, open: false, round: (V.round || 0) + 1 } })}>Stem på nytt</Btn></>
  if (step === 'start') return <><Head title="Avstemning" back="more" go={go} /><div className="ballot"><div className="timer">{V.n}/7</div><p>{guest ? 'Stemmen er anonym. Appen lagrer bare summen.' : 'Send mobilen rundt. Hver person stemmer i skjul, og appen lagrer bare summen.'}</p>{guest && voted === stamp ? <p className="turn">Du har stemt. Takk!</p> : <Btn kind="gold wide" onClick={() => { setV({}); setStep('vote') }}>{guest ? 'Stem' : V.n ? 'Neste person stemmer' : 'Første person stemmer'}</Btn>}{V.n > 0 && <Btn kind="wide" onClick={() => commit(d => { d.votes.open = true; G.log(d, 'Kåringen er avgjort.') })}>Vis resultatet</Btn>}</div></>
  return <><Head title="Din stemme" />{G.CATS.map(c => <Pick key={c.id} label={c.name}>{c.id === 'moment' ? <>{s.moments.map(m => <Opt key={m} on={v.moment === m} onClick={() => setV({ ...v, moment: m })}>{m}</Opt>)}<div className="addrow"><input aria-label="Nytt øyeblikk" value={txt} placeholder="Beskriv et øyeblikk" onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /><Btn onClick={add}>Legg til</Btn></div></> : s.heroes.map(h => <Chip key={h.id} s={s} id={h.id} on={v[c.id] === h.id} onClick={() => setV({ ...v, [c.id]: h.id })} />)}</Pick>)}
    <Btn kind="gold wide" disabled={!G.CATS.some(c => v[c.id])} onClick={() => { commit(d => G.castVote(d, v)); if (guest) { setVoted(stamp); try { localStorage.setItem('party-legends-stemt', stamp) } catch { /* sperret lagring */ } } setV({}); setStep('start'); window.scrollTo(0, 0) }}>Lever stemmen</Btn><Btn kind="quiet wide" onClick={() => { setV({}); setStep('start') }}>Avbryt</Btn></>
}

/* ---------- Innstillinger ---------- */
export function shrink(file) { return new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { const W = 420, H = 560, c = document.createElement('canvas'), k = Math.min(i.width / 3, i.height / 4), w = k * 3, h = k * 4; c.width = W; c.height = H; c.getContext('2d').drawImage(i, (i.width - w) / 2, (i.height - h) / 4, w, h, 0, 0, W, H); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .8)) }; i.onerror = no; i.src = u }) }
export function Settings({ s, go }) {
  const [open, setOpen] = useState(null), [err, setErr] = useState(''), [minis, setMinis] = useState(s.minis.join('\n')), set = (id, k, v) => commit(d => { hero(d, id)[k] = v })
  const num = (k, v) => commit(d => { d.settings[k] = Math.max(1, Math.min(240, Math.round(+v) || 1)) })
  return <><Head title="Innstillinger" back="more" go={go} />
    <h2 className="sec">Helter</h2>{s.heroes.map(h => <div key={h.id} className="edit" style={{ '--c': h.color }}><button className="editbar" aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? null : h.id)}><span className="chipface"><Face h={h} /></span><b>{h.name}</b><small>{h.player || 'Legg til navn'}</small></button>
      {open === h.id && <div className="editbody">{[['player', 'Hvem spiller?'], ['name', 'Superheltnavn'], ['power', 'Superkraft'], ['desc', 'Beskrivelse av kraften'], ['weakness', 'Svakhet']].map(([k, l]) => <label className="field" key={k}>{l}{k === 'desc' ? <textarea rows="3" value={h[k]} onChange={e => set(h.id, k, e.target.value)} /> : <input value={h[k]} onChange={e => set(h.id, k, e.target.value)} />}</label>)}
        <label className="field">Farge<input type="color" value={h.color} onChange={e => set(h.id, 'color', e.target.value)} /></label>
        <label className="btn file">{h.img ? 'Bytt bilde' : 'Last opp bilde'}<input type="file" accept="image/*" onChange={async e => { const f = e.target.files[0]; if (!f) return; try { set(h.id, 'img', await shrink(f)); setErr('') } catch { setErr('Bildet kunne ikke åpnes. Prøv et JPG- eller PNG-bilde.') } }} /></label>{h.img && <Btn kind="quiet" onClick={() => set(h.id, 'img', '')}>Fjern bildet</Btn>}{err && <p className="warn">{err}</p>}</div>}</div>)}
    <h2 className="sec">Tider i minutter</h2><div className="row2">{[['cooldown', 'Lading av kraft'], ['weakness', 'Svakhet']].map(([k, l]) => <label className="field" key={k}>{l}<input type="number" inputMode="numeric" min="1" max="240" defaultValue={s.settings[k]} onBlur={e => { num(k, e.target.value) }} /></label>)}</div><p className="hint">Nye tider gjelder fra neste aktivering.</p>
    <h2 className="sec">Aktiviteter</h2>{G.ACTS.map(a => <div className="actrow" key={a.id}><input aria-label={'Navn på ' + a.name} value={s.acts[a.id].name} onChange={e => commit(d => { d.acts[a.id].name = e.target.value })} /><input type="checkbox" role="switch" aria-label={a.name + ' er med'} checked={s.acts[a.id].on} onChange={e => { const v = e.target.checked; commit(d => { d.acts[a.id].on = v }) }} /></div>)}
    <h2 className="sec">Straffer</h2>{KINDS.map(([k, l]) => <label className="actrow kind" key={k}><span>{l}</span><input type="checkbox" role="switch" checked={!!s.kinds[k]} onChange={e => { const v = e.target.checked; commit(d => { d.kinds[k] = v }) }} /></label>)}
    <h2 className="sec">Miniutfordringer</h2><label className="field">Én per linje<textarea rows="9" value={minis} onChange={e => { const v = e.target.value; setMinis(v); commit(d => { d.minis = v.split('\n').map(x => x.trim()).filter(Boolean) }) }} /></label>
    <h2 className="sec">Nullstill</h2><Btn kind="wide" onClick={() => confirm('Starte en ny kveld? Navn, bilder og program beholdes.') && (commit(G.resetGame), go('home'))}>Start spillet på nytt</Btn><Btn kind="quiet wide" onClick={() => confirm('Slette alt, også navn og bilder?') && (replaceAll(), go('home'))}>Slett alt</Btn></>
}
