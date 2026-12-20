import { startHost, useNow, useNet, myHero } from './store.js'
import * as G from './game.js'
import { Face, Btn, clock } from './ui.jsx'
import { status } from './pages.jsx'
import { LEVELS } from './penalty.js'
import './home.css'
import Full from './full.jsx'
import Auras from './aura.jsx'

export default function Home({ s, go }) {
  const net = useNet(), me = myHero(s), now = useNow(), { cur, next, m } = status(s, now), live = G.activeItems(s), left = next ? next.min - m : 0
  return <>
    {!me && net.mode !== 'host' && <Full />}<header className="title"><h1>Party Legends</h1><p>Christmas Edition</p></header>
    <button className="strip" onClick={() => go('program')}><span>{cur ? cur.title : 'Snart i gang'}</span>{next && <b>{next.title} om {left >= 60 ? `${Math.floor(left / 60)} t ${left % 60} min` : `${left} min`}</b>}</button>
    {live.length > 0 && <button className="livebar" onClick={() => go('arena', { itemId: live[0].id })}><b>{live.length === 1 ? `${G.actName(s, live[0].type)} pågår` : `${live.length} utfordringer pågår`}</b><span>Gå til arenaen</span></button>}
    {s.pot > 1 && <p className="potbanner">Straffepotten står på <b>{LEVELS[s.pot]}</b> og venter på neste utfordring.</p>}
    {net.mode === 'host' && s.feed[0] && <p className="latest" key={s.feed[0].id} style={{ '--c': G.hero(s, s.feed[0].heroId)?.color }}>{s.feed[0].text}</p>}
    <div className="homeone"><div>
    <div className="lineup">{s.heroes.map((h, i) => {
      const cd = h.cooldownUntil - now, p = cd > 0 ? Math.min(1, cd / (s.settings.cooldown * G.MIN)) : 0, wk = G.activeWeak(s, now).filter(w => w.heroId === h.id).slice(-2), later = G.nextWeak(h)
      return <button key={h.id} data-hero={h.id} className={'hcard' + (cd > 0 ? ' down' : ' up') + (wk.length ? ' hit' : '') + (h.img ? ' photo' : '')} style={{ '--c': h.color, '--p': p, '--i': i }} onClick={() => go('power', { heroId: h.id })}>
        <span className="hpic"><Face h={h} /><span className="hcharge" aria-hidden="true" /></span>
        <span className="hname"><strong>{G.nm(s, h.id)}</strong>{h.player && <small>{h.player}</small>}{cd > 0 ? <b className="htime">{clock(cd)}</b> : <b className="hready">{s.pass[h.id] ? 'Klar, har frikort' : 'Klar'}</b>}</span>
        <span className="hweak">{wk.length ? wk.map(w => <span className="wnow" key={w.id}><i>Svakhet nå{w.nr && ` (${w.nr.toLowerCase()})`}</i><b>{w.text}</b><em className={w.task ? 'todo' : ''}>{w.task ? 'Gjør nå' : clock(w.until - now)}</em></span>) : <span className="wlater"><i>{G.weakNr(h) ? `Neste svakhet (${G.weakNr(h).toLowerCase()})` : 'Svakhet'}</i><b>{later}</b>{G.explain(later) && <small>{G.explain(later)}</small>}</span>}</span>
      </button>
    })}</div>{net.mode === 'host' && <Auras />}
    <p className="hint">Svakheten slår inn når helten bruker kraften sin. Da lyser feltet rødt.</p>
    {!live.length && <Btn kind="gold wide" onClick={() => go('bank')}>Start en aktivitet</Btn>}
    {net.mode === 'solo' && <Btn kind="wide" onClick={startHost}>Vis QR-kode</Btn>}
    </div></div>
  </>
}
