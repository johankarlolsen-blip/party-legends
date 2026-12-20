import { useEffect, useState } from 'react'
import './full.css'
const d = document, root = d.documentElement
const asApp = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode:${m})`).matches)
const current = () => d.fullscreenElement || d.webkitFullscreenElement
const canFill = () => !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !!(root.requestFullscreen || root.webkitRequestFullscreen)

// PC, iPad og Android: ekte fullskjerm. iPhone har ikke det for nettsider, så der vises veien til Hjem-skjermen.
export default function Full({ guest }) {
  const [on, setOn] = useState(!!current()), [help, setHelp] = useState(false)
  useEffect(() => { const f = () => setOn(!!current()); const e = ['fullscreenchange', 'webkitfullscreenchange']; e.forEach(x => d.addEventListener(x, f)); return () => e.forEach(x => d.removeEventListener(x, f)) }, [])
  if (!on && asApp()) return null
  const toggle = async () => {
    if (on) return (d.exitFullscreen || d.webkitExitFullscreen).call(d)
    if (!canFill()) return setHelp(true)
    try { await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()) } catch { setHelp(true) }
  }
  return <>
    <button className="fullbtn" onClick={toggle}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={on ? 'M9 3V9H3M15 3V9H21M9 21V15H3M15 21V15H21' : 'M3 9V3H9M21 9V3H15M3 15V21H9M21 15V21H15'} /></svg>{on ? 'Avslutt fullskjerm' : 'Fullskjerm'}</button>
    {help && <div className="fullhelp" role="dialog" aria-modal="true" aria-label="Fullskjerm" onClick={() => setHelp(false)}><div onClick={e => e.stopPropagation()}>
      <h2>Fullskjerm på iPhone</h2>
      <ol><li>Åpne siden i Safari.</li><li>Trykk på Del. Finner du den ikke, ligger den bak de tre prikkene.</li><li>Velg «Legg til på Hjem-skjerm».</li><li>Åpne Party Legends fra Hjem-skjermen.</li></ol>
      <p>{guest ? 'Appen på Hjem-skjermen husker superhelten din.' : 'Gjør dette før dere starter. Appen på Hjem-skjermen har sitt eget spill, så navn og bilder må legges inn der.'}</p>
      <button className="btn gold" autoFocus onClick={() => setHelp(false)}>Greit</button></div></div>}
  </>
}
