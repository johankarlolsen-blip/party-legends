import { useEffect, useState } from 'react'
import { useSpotify, play, pause } from './spotify.js'
import { useNet, commit } from './store.js'
import { nm } from './game.js'
import { Face } from './ui.jsx'
import { Qr } from './lobby.jsx'
import Assemble from './assemble.jsx'
import QrHeroes from './qrheroes.jsx'
import './qrscreen.css'

// De flate kortene: to helter som braker sammen på hver side av QR-koden. Brukes bare når 3D-heltene (qrheroes.jsx) ikke kan vises:
// skjermkortet klarer det ikke, eller maskinen er satt til lite bevegelse. Paret byttes jevnlig.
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
// Samme grense som i qrscreen.css, der heltene ved siden av koden skjules
const NARROW = '(max-width:1000px),(max-aspect-ratio:13/10)'
// busy: en battle, en kamp eller en sang er i gang. Da tier temaet, og 3D-heltene tas bort så skjermkortet har hele kraften til det som vises
export default function QrScreen({ s, busy }) {
  const [intro, setIntro] = useState(true)
  // flat: 3D-heltene kan ikke vises, så de flate kortene står der i stedet
  const [flat, setFlat] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  // narrow: skjermen er for smal eller høy til at det er plass til helter ved siden av koden, så scenen bygges ikke
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => { const m = matchMedia(NARROW), f = () => setNarrow(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const net = useNet(), n = s.heroes.filter(h => s.claims[h.id]).length, all = n === s.heroes.length, done = () => commit(d => { d.lobbyDone = true })
  useEffect(() => { if (all && !s.lobbyDone) done() }, [all, s.lobbyDone])
  // Introen spilles bare av seg selv når QR-skjermen står der fra start. Åpnes den igjen senere for en som kommer sent, vises koden med en gang
  useEffect(() => { if (s.lobbyDone) setIntro(false) }, [s.lobbyDone])
  if (s.lobbyDone || all) return null
  return <div className="qrscreen" role="dialog" aria-modal="true" aria-label="QR-kode for å bli med">
    {net.mode === 'host' && intro && <Assemble s={s} onDone={() => setIntro(false)} />}<button className="qrx" aria-label="Lukk QR-koden" onClick={done}>×</button>{!(net.mode === 'host' && intro) && (flat ? <Duel s={s} /> : !busy && !narrow && <QrHeroes s={s} onFail={() => setFlat(true)} />)}{net.mode === 'host' && !intro && !busy && <Theme />}
    <div className="qrmid"><h1>Party Legends</h1><Qr text={`${location.origin}/?rom=${net.code}`} /><p>Skann med kameraet, og velg superhelten din.</p><p className="code">{net.code}</p>{net.mode === 'host' && !intro && <button className="qrintro" onClick={() => setIntro(true)}>Spill introen igjen</button>}
      {!net.ok && <p className="warn">Får ikke kontakt med nettet. Prøver igjen.</p>}
      <p><b>{n} av {s.heroes.length}</b> er med{s.claims.admin ? ', pluss hovedstyrer' : ''}</p>
      <ul className="roll">{s.heroes.map(h => <li key={h.id} className={s.claims[h.id] ? 'in' : ''} style={{ '--c': h.color }}><span><Face h={h} /></span>{nm(s, h.id)}</li>)}</ul></div></div>
}
