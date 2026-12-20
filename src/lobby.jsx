import { useState, useEffect } from 'react'
import qrcode from 'qrcode-generator'
import { startHost, stopHost, commit, join, leave, useNet, myHero } from './store.js'
import { hero, nm, EXTRA } from './game.js'
import { Face, Btn } from './ui.jsx'
import { shrink } from './pages.jsx'
import './lobby.css'

function Qr({ text }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`
  return <svg className="qr" viewBox={`0 0 ${n + 6} ${n + 6}`} role="img" aria-label="QR-kode for å bli med" shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${n + 6}v${n + 6}H0z`} /><path fill="#000" d={d} /></svg>
}
// På storskjermen: koden, og hvem som er med
export function Lobby({ s }) {
  const net = useNet()
  if (net.mode === 'guest') return null
  if (net.mode === 'solo') return <div className="lobby off"><b>Skal alle styre fra egen mobil?</b><Btn onClick={startHost}>Vis QR-kode</Btn></div>
  const free = s.heroes.filter(h => !s.claims[h.id]), link = `${location.origin}/?rom=${net.code}`
  return <aside className="lobby"><h2>Bli med</h2><Qr text={link} /><p>Skann med kameraet, og velg superhelten din.</p><p className="code">{net.code}</p>
    {!net.ok && <p className="warn">Får ikke kontakt med nettet. Prøver igjen.</p>}
    <ul>{s.claims.admin && <li style={{ '--c': 'var(--gold)' }}><span className="chipface">★</span><span><b>Hovedstyrer</b></span><button aria-label="Frigjør hovedstyrer" onClick={() => confirm('Koble fra hovedstyreren?') && commit(d => { delete d.claims.admin })}>×</button></li>}{s.heroes.filter(h => s.claims[h.id]).map(h => <li key={h.id} style={{ '--c': h.color }}><span className="chipface"><Face h={h} /></span><span><b>{nm(s, h.id)}</b>{h.player}</span><button aria-label={`Frigjør ${nm(s, h.id)}`} onClick={() => confirm(`Koble fra mobilen til ${nm(s, h.id)}?`) && commit(d => { delete d.claims[h.id] })}>×</button></li>)}</ul>
    {free.length > 0 && <small>{free.length === 7 ? 'Ingen er med ennå.' : `${free.length} ${free.length === 1 ? 'helt' : 'helter'} ledig`}</small>}
    <button className="unlink" onClick={() => confirm('Koble fra alle mobilene? Spillet fortsetter på denne skjermen.') && stopHost()}>Koble fra mobilene</button></aside>
}
// På storskjermen: QR-koden over hele skjermen til alle er med, eller til noen trykker «Start uten alle»
export function Gate({ s }) {
  const net = useNet(), host = net.mode === 'host', free = s.heroes.filter(h => !s.claims[h.id])
  useEffect(() => { if (host && !free.length && !s.lobbyDone) commit(d => { d.lobbyDone = true }) }, [host, free.length, s.lobbyDone])
  if (!host || s.lobbyDone || !free.length) return null
  const link = `${location.origin}/?rom=${net.code}`, n = s.heroes.length - free.length
  return <div className="gate" role="dialog" aria-modal="true" aria-label="Bli med">
    <Qr text={link} />
    <div className="gateside"><h1>Bli med</h1><p>Skann med kameraet, og velg superhelten din.</p><p className="code">{net.code}</p>
      {!net.ok && <p className="warn">Får ikke kontakt med nettet. Prøver igjen.</p>}
      <ul className="gatelist">{s.heroes.map(h => { const on = !!s.claims[h.id]; return <li key={h.id} className={on ? 'in' : ''} style={{ '--c': h.color }}><span className="chipface"><Face h={h} /></span><span><b>{nm(s, h.id)}</b><small>{on ? h.player || 'Er med' : 'Venter …'}</small></span>{on && <em aria-label="Er med">✓</em>}</li> })}</ul>
      <p className="gatecount"><b>{n} av {s.heroes.length}</b> er med{s.claims.admin ? ', pluss hovedstyrer' : ''}</p>
      <p className="gatecount">Mangler noen? Trykk «Start uten dem» på en av mobilene.</p></div></div>
}
// På mobilene: mens storskjermen viser QR-koden, kan hvem som helst starte uten de som mangler
export function StartAll({ s }) {
  const free = s.heroes.filter(h => !s.claims[h.id]); if (s.lobbyDone || !free.length) return null
  const n = s.heroes.length - free.length
  return <div className="callout startall"><b>{n} av {s.heroes.length} er med</b>Venter på {free.map(h => nm(s, h.id)).join(', ').replace(/, ([^,]*)$/, ' og $1')}.
    <Btn onClick={() => confirm(`Starte uten ${free.length === 1 ? 'én helt' : `${free.length} helter`}? De kan fortsatt skanne koden i hjørnet av storskjermen.`) && commit(d => { d.lobbyDone = true })}>Start uten dem</Btn></div>
}
// På storskjermen etter start: liten kode i hjørnet for de som kommer senere
export function JoinCorner({ s }) {
  const net = useNet(); if (net.mode !== 'host' || !s.lobbyDone || s.heroes.every(h => s.claims[h.id])) return null
  return <aside className="joincorner" aria-label="Bli med"><Qr text={`${location.origin}/?rom=${net.code}`} /><b>{net.code}</b><small>Skann for å bli med</small></aside>
}
// På mobilen: velg helt
export function Join({ s }) {
  const net = useNet(), [pick, setPick] = useState(''), [name, setName] = useState(''), h = pick && hero(s, pick)
  if (!net.ready) return <div className="empty joinwait"><h1>Party Legends</h1><p>{net.error === 'missing' ? 'Finner ikke spillet. Sjekk at storskjermen er på, og skann koden på nytt.' : net.ok ? 'Kobler til storskjermen …' : 'Får ikke kontakt. Sjekk nettet, så prøver vi igjen.'}</p></div>
  if (h && !s.claims[pick]) return <div className="join" style={{ '--c': h.color }}><header className="head"><button className="backbtn" aria-label="Tilbake" onClick={() => setPick('')}>‹</button><h1>{h.name}</h1></header>
    <div className="bigart"><Face h={h} /></div><p className="joindesc"><b>{h.power}{EXTRA[pick] && ` og ${EXTRA[pick].name}`}</b>{h.desc}</p><p className="joindesc weakd"><b>Svakhet</b>{h.weakness}</p>
    <label className="field">Hva heter du?<input value={name} maxLength={24} autoComplete="given-name" placeholder={h.player || 'Navnet ditt'} onChange={e => setName(e.target.value)} /></label>
    <button className="activate" onClick={() => join(pick, name.trim())}>Bli {nm(s, pick)}</button></div>
  return <div className="join"><header className="title"><h1>Party Legends</h1><p>Hvem er du?</p></header><h2 className="sec">Spiller</h2>{s.heroes.map(x => { const t = s.claims[x.id]; return <button key={x.id} className="joinrow" disabled={!!t} style={{ '--c': x.color }} onClick={() => { setPick(x.id); window.scrollTo(0, 0) }}><span className="chipface"><Face h={x} /></span><span><strong>{nm(s, x.id)}</strong>{t ? `Opptatt${x.player ? ' av ' + x.player : ''}` : x.power}</span></button> })}
    <h2 className="sec">Hovedstyrer</h2><button className="joinrow" disabled={!!s.claims.admin} style={{ '--c': 'var(--gold)' }} onClick={() => { if (confirm('Logge inn som hovedstyrer? Da styrer du alle heltene og innstillingene.')) { join('admin'); window.scrollTo(0, 0) } }}><span className="chipface star">★</span><span><strong>Hovedstyrer</strong>{s.claims.admin ? 'Opptatt' : 'Styrer hele spillet, men er ikke en helt'}</span></button></div>
}
export function Profile({ s }) {
  const id = myHero(s), h = hero(s, id), [err, setErr] = useState(''), set = (k, v) => commit(d => { hero(d, id)[k] = v })
  return <details className="profile"><summary>Navn og bilde</summary><label className="field">Navn<input value={h.player} maxLength={24} onChange={e => set('player', e.target.value)} /></label>
    <label className="btn file">{h.img ? 'Bytt bilde' : 'Legg til bilde'}<input type="file" accept="image/*" onChange={async e => { const f = e.target.files[0]; if (!f) return; try { set('img', await shrink(f)); setErr('') } catch { setErr('Bildet kunne ikke åpnes. Prøv et annet.') } }} /></label>{err && <p className="warn">{err}</p>}
    <Btn kind="quiet" onClick={() => confirm('Bytte superhelt?') && leave()}>Bytt superhelt</Btn></details>
}
export const AdminMenu = ({ go }) => <div className="menu"><button onClick={() => go('settings')}><b>Innstillinger</b><small>Navn, bilder, krefter og tider</small></button><button onClick={() => confirm('Logge ut som hovedstyrer?') && leave()}><b>Logg ut</b><small>Du er hovedstyrer</small></button></div>
export function Offline() {
  const net = useNet(); if (net.mode !== 'guest' || !net.ready || net.ok) return null
  return <p className="offline" role="status">{net.error === 'offline' ? 'Mistet nettet. Kobler til på nytt …' : 'Storskjermen svarer ikke. Sjekk at den er på.'}</p>
}
