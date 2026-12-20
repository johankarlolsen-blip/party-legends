import { useNet } from './store.js'
import { nm } from './game.js'
import { Face } from './ui.jsx'
import { Qr } from './lobby.jsx'
import { Duelists } from './fight.jsx'
import Full from './full.jsx'
// Fyller hele skjermen når siden åpnes, til alle sju er inne eller noen trykker på krysset
export default function QrScreen({ s, close }) {
  const net = useNet(), n = s.heroes.filter(h => s.claims[h.id]).length
  return <div className="qrscreen" role="dialog" aria-modal="true" aria-label="QR-kode for å bli med"><div className="qrfull"><Full /></div><button className="qrx" aria-label="Lukk QR-koden" onClick={close}>×</button><Duelists s={s} />
    <div className="qrmid"><h1>Party Legends</h1><Qr text={`${location.origin}/?rom=${net.code}`} /><p>Skann med kameraet, og velg superhelten din.</p><p className="code">{net.code}</p>
      {!net.ok && <p className="warn">Får ikke kontakt med nettet. Prøver igjen.</p>}
      <p>{n} av 7 er med</p><ul className="roll">{s.heroes.map(h => <li key={h.id} className={s.claims[h.id] ? 'in' : ''} style={{ '--c': h.color }}><span><Face h={h} /></span>{nm(s, h.id)}</li>)}</ul></div></div>
}
