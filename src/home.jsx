import { useNow, useNet, myHero } from './store.js'
import * as G from './game.js'
import { Face, Btn, clock } from './ui.jsx'
import { status } from './pages.jsx'
import { LEVELS } from './penalty.js'
import './home.css'
import Full from './full.jsx'

export default function Home({ s, go, openQr }) {
  const net = useNet(), me = myHero(s), now = useNow(), { cur, next, m } = status(s, now), live = G.activeItems(s), qr = net.mode === 'solo' || (net.mode === 'host' && s.heroes.some(h => !s.claims[h.id])), left = next ? next.min - m : 0
  return <>
    {!me && <Full />}<header className="title"><h1>Party Legends</h1><p>Christmas Edition</p></header>
    <button className="strip" onClick={() => go('program')}><span>{cur ? cur.title : 'Snart i gang'}</span>{next && <b>{next.title} om {left >= 60 ? `${Math.floor(left / 60)} t ${left % 60} min` : `${left} min`}</b>}</button>
    {live.length > 0 && <button className="livebar" onClick={() => go('arena', { itemId: live[0].id })}><b>{live.length === 1 ? `${G.actName(s, live[0].type)} pågår` : `${live.length} utfordringer pågår`}</b><span>Gå til arenaen</span></button>}
    {s.pot > 1 && <p className="potbanner">Straffepotten står på <b>{LEVELS[s.pot]}</b> og venter på neste utfordring.</p>}
    {net.mode === 'host' && s.feed[0] && <p className="latest" key={s.feed[0].id} style={{ '--c': G.hero(s, s.feed[0].heroId)?.color }}>{s.feed[0].text}</p>}
    <div className="homeone"><div>
    <div className="boardhead"><h2>Cooldown</h2><h2>Svakhet</h2></div>
    <div className="board">{s.heroes.map(h => {
      const cd = h.cooldownUntil - now, p = cd > 0 ? Math.min(1, cd / (s.settings.cooldown * G.MIN)) : 0, wk = G.activeWeak(s, now).filter(w => w.heroId === h.id).slice(-2), later = G.nextWeak(h)
      return <button key={h.id} className={'hrow' + (cd > 0 ? ' down' : '') + (wk.length ? ' hit' : '')} style={{ '--c': h.color }} onClick={() => go('power', { heroId: h.id })}>
        <span className="cell"><span className="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" /><circle className="arc" cx="50" cy="50" r="45" pathLength="100" strokeDasharray={`${(1 - p) * 100} 100`} /></svg><span className="pic"><Face h={h} /></span></span>
          <span className="who"><strong>{G.nm(s, h.id)}</strong>{h.player && <small>{h.player}</small>}{cd > 0 ? <b className="left">{clock(cd)}</b> : <b className="ok">{s.pass[h.id] ? 'Klar, har frikort' : 'Klar'}</b>}</span></span>
        <span className="cell weakcell">{wk.length ? wk.map(w => <span className="wnow" key={w.id}><b>{w.text}</b><em className={w.task ? 'todo' : ''}>{w.task ? 'Gjør nå' : clock(w.until - now)}</em>{(w.nr || G.explain(w.text)) && <small>{w.nr && <span className="nr">{w.nr}. </span>}{G.explain(w.text)}</small>}</span>) : <span className="wlater"><b>{later}</b>{G.weakNr(h) && <small>Neste: {G.weakNr(h).toLowerCase()}</small>}</span>}</span>
      </button>
    })}</div>
    <p className="hint">Svakheten slår inn når helten bruker kraften sin. Da lyser feltet rødt.</p>
    <div className="homebtns">{!live.length && <Btn kind="gold wide" onClick={() => go('bank')}>Start en aktivitet</Btn>}{qr && <Btn kind="wide" onClick={openQr}>Vis QR-kode</Btn>}</div>
    </div></div>
  </>
}
