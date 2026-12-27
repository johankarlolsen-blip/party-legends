import { useEffect, useRef, useState } from 'react'
import { hero, nm } from './game.js'
import { Face } from './ui.jsx'
import { useSpotify, getTrack, findTrack, play, pause, position } from './spotify.js'
import './karaoke.css'

// Sangtekst i takt med musikken, over hele storskjermen, mens en duett eller allsang pågår.
// Teksten hentes fra LRCLIB (åpen database med tidsstemplede sangtekster).

const HOW = 'Spill sangen fra en mobil, og trykk «Start teksten på TV-en» samtidig.'
const parse = lrc => (lrc || '').split('\n').flatMap(l => {
  const m = [...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)], text = l.replace(/\[[^\]]*\]/g, '').trim()
  return m.map(x => ({ t: (+x[1] * 60 + +x[2]) * 1000, text }))
}).sort((a, b) => a.t - b.t)

async function lyrics(title, artist, sec) {
  const base = 'https://lrclib.net/api/'
  if (artist) {
    const r = await fetch(base + 'get?' + new URLSearchParams({ track_name: title, artist_name: artist, ...(sec ? { duration: String(Math.round(sec)) } : {}) })).catch(() => null)
    const j = r?.ok ? await r.json() : null
    if (j?.syncedLyrics) return parse(j.syncedLyrics)
  }
  const r = await fetch(base + 'search?' + new URLSearchParams(artist ? { track_name: title, artist_name: artist } : { q: title })).catch(() => null)
  const list = r?.ok ? await r.json() : [], hit = list.find(x => x.syncedLyrics && (!sec || Math.abs(x.duration - sec) < 8)) || list.find(x => x.syncedLyrics)
  return hit ? parse(hit.syncedLyrics) : []
}

// Hvilken sang aktiviteten gjelder: duetter har Spotify-ID, allsang har bare en tittel
const songOf = it => it.type === 'sing' ? { title: it.data.song?.[0], artist: (it.data.song?.[1] || '').split(/ og |, /)[0], id: it.data.song?.[2] } : { title: it.data.song }

// hold: en battle-slide eller kamp står på skjermen, så musikken venter. hidden: karaoken vises ikke akkurat nå
export default function Karaoke({ s, it, hidden, hold }) {
  const sp = useSpotify(), song = songOf(it), key = (song.id || '') + song.title
  const [meta, setMeta] = useState(null), [lines, setLines] = useState(null), [now, setNow] = useState(0), [note, setNote] = useState('')
  const clock = useRef({ base: 0, at: performance.now(), run: false }), played = useRef(null), mine = useRef(false), turn = it.data.lyr?.song === song.title ? it.data.lyr.n : 0, go = useRef(0), alive = useRef(true)
  go.current = turn
  useEffect(() => () => { alive.current = false; pause() }, [])

  // Finn sangen på Spotify og hent teksten. Kjører bare når sangen byttes.
  useEffect(() => {
    let dead = false
    setMeta(null); setLines(null); setNote('')
    clock.current = { base: 0, at: performance.now(), run: false }
    ;(async () => {
      let tr = null
      if (sp.linked) { try { tr = song.id ? await getTrack(song.id) : await findTrack(song.title) } catch { /* faller tilbake til tittelen */ } }
      if (dead) return
      const m = tr ? { id: tr.id, title: tr.name, artist: tr.artists?.[0]?.name, all: tr.artists?.map(a => a.name).join(', '), art: tr.album?.images?.[0]?.url, sec: tr.duration_ms / 1000 } : { title: song.title, artist: song.artist, all: it.type === 'sing' ? it.data.song?.[1] : '' }
      setMeta(m)
      let l = []
      try { l = await lyrics(m.title, m.artist, m.sec) } catch { /* ingen tekst */ }
      if (!dead) setLines(l)
    })()
    return () => { dead = true }
  }, [key])

  // Start musikken én gang når sangen og Spotify-spilleren er klare. Ellers går teksten på egen klokke.
  useEffect(() => {
    if (!meta || hold) return
    const own = msg => { mine.current = true; const on = go.current > 0; setNote(on ? '' : msg); clock.current = { base: 0, at: performance.now(), run: on } }
    if (meta.id && played.current === meta.id) return
    if (meta.id && sp.ready) {
      played.current = meta.id; mine.current = false; setNote('')
      play(meta.id).then(() => { if (!alive.current) pause() }).catch(e => { if (alive.current) own(`${e.message}. ${HOW}`) })
      return
    }
    pause()
    if (meta.id && sp.linked) { setNote('Spotify-spilleren starter …'); const t = setTimeout(() => own(`Spotify svarer ikke. ${HOW}`), 8000); return () => clearTimeout(t) }
    own(HOW)
  }, [meta, sp.ready, sp.linked, hold])

  // Uten Spotify starter teksten når noen trykker «Start teksten» på mobilen
  useEffect(() => { if (!mine.current || !turn) return; setNote(''); clock.current = { base: 0, at: performance.now(), run: true } }, [turn])

  // Klokka: spør Spotify hvor langt sangen er kommet, og fyll inn mellom svarene så teksten glir jevnt
  useEffect(() => {
    // Vises den ikke, trengs ikke klokka (den finner riktig sted igjen når karaoken kommer fram)
    if (hidden) return
    let raf = 0, poll = 0
    const ask = async () => { const p = await position(); if (p && meta?.id && (p.id === meta.id || p.lid === meta.id)) clock.current = { base: p.ms, at: performance.now(), run: !p.paused } }
    if (sp.ready && meta?.id) { ask(); poll = setInterval(ask, 700) }
    const tick = () => { const c = clock.current; setNow(c.base + (c.run ? performance.now() - c.at : 0)); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); clearInterval(poll) }
  }, [sp.ready, meta?.id, hidden])

  const ps = it.players.map(p => hero(s, p)), a = ps[0]?.color || '#f5c451', b = ps[1]?.color || a
  let ix = -1; if (lines) for (let i = 0; i < lines.length && lines[i].t <= now; i++) ix = i
  const cur = lines?.[ix], next = lines?.[ix + 1]
  const fill = cur && next ? Math.min(1, Math.max(0, (now - cur.t) / Math.min(next.t - cur.t, 6000))) : cur ? 1 : 0
  const wait = lines?.length && ix < 0 && clock.current.run ? Math.ceil((lines[0].t - now) / 1000) : 0
  const prog = meta?.sec ? Math.min(1, now / 1000 / meta.sec) : 0

  return <div className={'karaoke' + (hidden ? ' hide' : '')} style={{ '--a': a, '--b': b, '--pa': `url(/heroes/${ps[0]?.id}-poster.jpg)`, '--pb': `url(/heroes/${(ps[1] || ps[0])?.id}-poster.jpg)` }} aria-live="polite">
    <div className="kbg"><i className="l" /><i className="r" /></div>
    <header className="khead">
      {meta?.art && <img className="kart" src={meta.art} alt="" />}
      <div><p className="kkick">{it.type === 'sing' ? 'Duett' : 'Allsang'}</p><h2>{meta?.title || song.title}</h2>{meta?.all && <p className="kby">{meta.all}</p>}</div>
      <ul className="ksing">{ps.map(h => <li key={h.id} style={{ '--c': h.color }}><span className="kface"><Face h={h} /></span><b>{nm(s, h.id)}</b></li>)}</ul>
    </header>
    <div className="klines">
      {lines === null ? <p className="kwait">Henter teksten …</p>
        : !lines.length ? <p className="kwait">Fant ingen tekst til denne sangen.<small>Syng i vei likevel!</small></p>
        : wait > 0 ? <><p className="kwait">Gjør dere klare<b>{wait}</b></p><p className="knext">{lines[0].text}</p></>
        : <>
          <p className="kprev" key={'p' + ix}>{lines[ix - 1]?.text}</p>
          <p className="kcur" key={'c' + ix} style={{ '--k': fill * 100 + '%' }}>{cur?.text || '♪'}</p>
          <p className="knext" key={'n' + ix}>{next?.text}</p>
          <p className="knext two" key={'m' + ix}>{lines[ix + 2]?.text}</p>
        </>}
    </div>
    <footer className="kfoot">{note && <span className="knote">{note}</span>}<i className="kbar"><i style={{ width: prog * 100 + '%' }} /></i></footer>
  </div>
}
