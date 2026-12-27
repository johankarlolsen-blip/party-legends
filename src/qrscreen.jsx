import { useEffect, useState } from 'react'
import { useSpotify, play, pause } from './spotify.js'
import { useNet, commit } from './store.js'
import { nm } from './game.js'
import { Face } from './ui.jsx'
import { Qr } from './lobby.jsx'
import Assemble from './assemble.jsx'
import './qrscreen.css'

// To helter som braker sammen på hver side av QR-koden. Paret byttes jevnlig.
function Duel({ s }) {
  const [n, set] = useState(0), hs = s.heroes, a = hs[n % 7], b = hs[(n + 1 + Math.floor(n / 7) % 6) % 7]
  useEffect(() => { const t = setInterval(() => set(x => x + 1), 8000); return () => clearInterval(t) }, [])
  return [[a, 'l'], [b, 'r']].map(([h, k]) => <div key={k + n} className={'qrduel ' + k} style={{ '--c': h.color }} aria-hidden="true"><div className="qrcard"><Face h={h} /><b>{nm(s, h.id)}</b></div><i className="qrbolt" /><i className="qrhit" /></div>)
}

// Avengers-temaet på storskjermen mens folk skanner, når Spotify er koblet til. Starter etter introen, som har sin egen musikk, og stopper når QR-skjermen lukkes.
function Theme() {
  const sp = useSpotify()
  useEffect(() => {
    if (!sp.ready) return
    play('2Zb6Cu5peVtG3UDifxEd1u').catch(() => {})   // Avengers-temaet, valgt av verten
    return () => { pause() }
  }, [sp.ready])
  return null
}

// Fyller storskjermen til alle sju er inne, noen trykker på krysset, eller noen velger «Start uten dem» på mobilen.
// busy: en battle, en kamp eller en sang er i gang, og da tier temaet
export default function QrScreen({ s, busy }) {
  const [intro, setIntro] = useState(true)
  const net = useNet(), n = s.heroes.filter(h => s.claims[h.id]).length, all = n === s.heroes.length, done = () => commit(d => { d.lobbyDone = true })
  useEffect(() => { if (all && !s.lobbyDone) done() }, [all, s.lobbyDone])
  // Introen spilles bare av seg selv når QR-skjermen står der fra start. Åpnes den igjen senere for en som kommer sent, vises koden med en gang
  useEffect(() => { if (s.lobbyDone) setIntro(false) }, [s.lobbyDone])
  if (s.lobbyDone || all) return null
  return <div className="qrscreen" role="dialog" aria-modal="true" aria-label="QR-kode for å bli med">
    {net.mode === 'host' && intro && <Assemble s={s} onDone={() => setIntro(false)} />}<button className="qrx" aria-label="Lukk QR-koden" onClick={done}>×</button>{!(net.mode === 'host' && intro) && <Duel s={s} />}{net.mode === 'host' && !intro && !busy && <Theme />}
    <div className="qrmid"><h1>Party Legends</h1><Qr text={`${location.origin}/?rom=${net.code}`} /><p>Skann med kameraet, og velg superhelten din.</p><p className="code">{net.code}</p>{net.mode === 'host' && !intro && <button className="qrintro" onClick={() => setIntro(true)}>Spill introen igjen</button>}
      {!net.ok && <p className="warn">Får ikke kontakt med nettet. Prøver igjen.</p>}
      <p><b>{n} av {s.heroes.length}</b> er med{s.claims.admin ? ', pluss hovedstyrer' : ''}</p>
      <ul className="roll">{s.heroes.map(h => <li key={h.id} className={s.claims[h.id] ? 'in' : ''} style={{ '--c': h.color }}><span><Face h={h} /></span>{nm(s, h.id)}</li>)}</ul></div></div>
}
