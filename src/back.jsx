import { useEffect, useState } from 'react'
// Teller ned og går tilbake til forsiden når aktiviteten er ferdig
export default function Back({ onDone, seconds = 5 }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    const end = Date.now() + seconds * 1000
    const t = setInterval(() => { const l = Math.ceil((end - Date.now()) / 1000); setLeft(Math.max(0, l)); if (l <= 0) { clearInterval(t); onDone() } }, 100)
    return () => clearInterval(t)
  }, [])
  return <p className="goback" role="status">Tilbake til heltene om <b>{left}</b></p>
}
