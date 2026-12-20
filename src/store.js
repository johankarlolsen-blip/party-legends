import { useSyncExternalStore, useEffect, useState } from 'react'
import { initial, HEROES, seeded } from './game.js'
const KEY = 'party-legends-v1', ROOM = 'party-legends-rom', ME = 'party-legends-meg', SOLO = 'party-legends-alene'
// Reserve for eldre nettlesere
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(i) { return this[i < 0 ? this.length + i : i] } })
const clone = typeof structuredClone === 'function' ? structuredClone : x => JSON.parse(JSON.stringify(x))
// Løfter lagrede spill fra eldre versjoner, så navn og bilder beholdes
const OLD = {
  ki: ['Velg to personer som trekker kort. Laveste kort får en tilfeldig miniutfordring.'],
  plan: ['Stopp en aktiv superkraft, endre aktiviteten eller bytt en deltaker.', 'Stopp utfordringen og send potten videre, endre aktiviteten eller bytt en deltaker.', 'Stopp utfordringen og send potten videre, endre aktiviteten eller bytt en deltaker. Kan også utfordre noen til chug.'],
  esc: ['Send en utfordring tilbake til avsenderen eller videre til en annen frivillig.', 'Slipp unna en konkurranse, eller la en annen slippe.'],
  rev: ['Fjern en annens svakhet eller gi en annen helt superkraften tilbake.'],
  chaos: ['En frivillig motstander smaker fra ett av to shotglass. Avslør bløffen.'],
}
const lift = s => {
  s.heroes.forEach(h => { if (!h.img) h.img = `/heroes/${h.id}.jpg`; if (OLD[h.id]?.includes(h.desc)) h.desc = HEROES.find(x => x.id === h.id).desc; if (h.cooldown2) { h.cooldownUntil = Math.max(h.cooldownUntil, h.cooldown2); delete h.cooldown2 } })
  if (!s.hour) { s.settings = { ...s.settings, cooldown: 60 }; s.hour = true }
  s.arena = s.arena.map(a => ({ stake: true, level: 1, combo: [], extra: [], share: false, banned: [], safe: [], ...a }))
  return s
}
const valid = s => s?.v === 1 && Array.isArray(s.heroes) && s.heroes.length === HEROES.length && s.heroes.every(h => HEROES.some(x => x.id === h.id)) && Array.isArray(s.arena) && Array.isArray(s.feed)
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }, del(k) { try { localStorage.removeItem(k) } catch { /* sperret lagring */ } } }
const load = () => { const s = store.get(KEY); return valid(s) ? lift({ ...initial(), hour: false, ...s }) : initial() }
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')

/* ---------- Tilstand ---------- */
// solo: alt på én enhet. host: storskjermen, som er fasit. guest: en mobil som har skannet koden.
const url = new URL(location.href), asked = (url.searchParams.get('rom') || '').toUpperCase()
let state = load(), net = { mode: 'solo', code: '', ok: true, ready: true, error: '' }
const subs = new Set(), emit = () => subs.forEach(f => f()), setNet = o => { net = { ...net, ...o }; emit() }
const sub = f => { subs.add(f); return () => subs.delete(f) }
export const getState = () => state
export const useGame = () => useSyncExternalStore(sub, getState)
export const useNet = () => useSyncExternalStore(sub, () => net)
export let saveFailed = false
const save = () => { if (net.mode !== 'guest') saveFailed = !store.set(KEY, state) }
export function useNow(ms = 1000) {
  const [n, set] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => set(Date.now()), ms); const v = () => set(Date.now()); document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v) } }, [ms])
  return Math.max(n, Date.now() - ms)
}

/* ---------- Nett ---------- */
async function api(query, body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000)
  try {
    const r = await fetch('/api/room' + query, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body), signal: stop.signal } : { cache: 'no-store', signal: stop.signal })
    return { status: r.status, ...(await r.json()) }
  } finally { clearTimeout(t) }
}
const wait = ms => new Promise(r => setTimeout(r, ms))
// Bilder sendes én gang hver. I spillet ligger bare en kort referanse.
const pics = new Map(), sent = new Map()
const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0') }
async function pack(s) {
  const heroes = await Promise.all(s.heroes.map(async h => {
    if (!h.img?.startsWith('data:')) return h
    const k = hash(h.img); pics.set(k, h.img)
    if (!(Date.now() - sent.get(k) < 18e5)) { const r = await api('', { room: net.code, op: 'img', hash: k, data: h.img }); if (r.ok) sent.set(k, Date.now()) }
    return { ...h, img: 'ref:' + k }
  }))
  return { ...s, heroes, feed: s.feed.slice(0, 120) }
}
async function unpack(s) {
  await Promise.all(s.heroes.map(async h => {
    if (!h.img?.startsWith('ref:')) return
    const k = h.img.slice(4); if (!pics.has(k)) { try { const r = await api(`?room=${net.code}&img=${k}`); if (r.data) { pics.set(k, r.data); sent.set(k, Date.now()) } } catch { /* prøver igjen neste gang */ } }
    if (pics.has(k)) h.img = pics.get(k)
  }))
  return lift(s)
}

/* ---------- Storskjerm ---------- */
let room = null, dirty = false, pushed = 0
const keep = () => store.set(ROOM, room)
const changed = () => { room.v++; dirty = true; keep() }
async function hostLoop(mine) {
  while (room === mine) {
    const t0 = Date.now()
    try {
      if (!dirty) {
        const r = await api('', { room: room.code, op: 'poll', key: room.key, acks: Object.fromEntries(Object.entries(room.acks).map(([k, a]) => [k, a.seq])) })
        if (room !== mine) return
        if (r.status === 403) { room = { ...room, code: rid(6).toUpperCase(), v: 1, acks: {} }; mine = room; keep(); setNet({ code: room.code }); dirty = true }
        else if (r.inbox) {
          for (const m of r.inbox) {
            if (room.acks[m.cid]?.seq >= m.seq || !valid(m.state)) continue
            const s = m.base === room.rev ? await unpack(m.state) : null, ok = !!s && m.base === room.rev && room === mine
            if (ok) { state = s; room.rev++; save() }
            room.acks[m.cid] = { seq: m.seq, ok }; changed(); if (ok) emit()
          }
          if (r.v !== room.v) dirty = true
        }
      }
      if (Date.now() - pushed > 20000) changed()
      if (dirty) {
        dirty = false
        try {
          const env = { v: room.v, rev: room.rev, epoch: room.epoch, acks: { ...room.acks } }; env.state = await pack(state)
          if (env.v !== room.v) dirty = true
          else { const r = await api('', { room: room.code, op: 'host', key: room.key, env }); if (!r.ok) throw 0; pushed = Date.now() }
        } catch (e) { dirty = true; throw e }
      }
      if (!net.ok) setNet({ ok: true })
    } catch { if (net.ok && room === mine) setNet({ ok: false }); await wait(1500) }
    if (!dirty) await wait(Math.max(150, 900 - (Date.now() - t0)))
  }
}
const open = r => { room = r; pushed = 0; dirty = true; setNet({ mode: 'host', code: r.code, ok: true }); hostLoop(r) }
export function startHost() { store.del(SOLO); const r = { code: rid(6).toUpperCase(), key: rid(32), epoch: rid(8), rev: 1, v: 1, acks: {} }; state = { ...state, claims: {}, lobbyDone: false }; save(); store.set(ROOM, r); open(r) }
export function stopHost() { room = null; store.del(ROOM); store.set(SOLO, true); state = { ...state, claims: {}, lobbyDone: false }; save(); setNet({ mode: 'solo', code: '', ok: true }) }

/* ---------- Mobil ---------- */
let base = null, pending = [], flying = null, busy = false, seq = Date.now(), seen = Date.now(), moved = Date.now(), cid = ''
const replay = () => { const d = clone(base.state); for (const p of pending) { try { seeded(p.seed, () => p.fn(d)) } catch { /* gjelder ikke lenger */ } } return d }
async function flush() {
  if (busy || !base) return
  if (flying && Date.now() - flying.at < 2500) return
  if (!flying && !pending.length) return
  busy = true
  try {
    if (!flying) { const n = pending.length, rev = base.rev, s = await pack(state); flying = { seq: ++seq, n, at: 0, body: null }; flying.body = JSON.stringify({ room: net.code, op: 'in', cid, msg: { seq, base: rev, state: s } }) }
    flying.at = Date.now(); await api('', flying.body)
  } catch { /* sendes på nytt */ } finally { busy = false }
}
async function guestLoop() {
  for (;;) {
    if (document.hidden) { await wait(400); continue }
    try {
      const r = await api(`?room=${net.code}&v=${base ? base.v : ''}`)
      if (r.status === 404) setNet({ ok: false, error: 'missing' })
      else if (r.same) { if (!net.ok && Date.now() - seen < 45000) setNet({ ok: true, error: '' }) }
      else if (valid(r.state) && (!base || r.epoch !== base.epoch || r.v > base.v)) {
        const s = await unpack(r.state); if (base && r.epoch !== base.epoch) { pending = []; flying = null }
        if (!base || r.rev !== base.rev) moved = Date.now()
        base = { v: r.v, rev: r.rev, epoch: r.epoch, state: s }; seen = Date.now()
        const a = r.acks?.[cid]; if (flying && a && a.seq >= flying.seq) { if (a.ok) pending.splice(0, flying.n); flying = null }
        state = replay(); setNet({ ready: true, ok: true, error: '' })
      }
      if (Date.now() - seen > 45000 && net.ok) setNet({ ok: false, error: 'silent' })
      flush()
    } catch { if (net.ok) setNet({ ok: false, error: 'offline' }) }
    await wait(flying || pending.length ? 450 : Date.now() - moved < 40000 || state.arena.some(a => a.status === 'active') ? 1000 : 2200)
  }
}
export const myHero = s => net.mode === 'guest' ? Object.keys(s.claims || {}).find(h => h !== 'admin' && s.claims[h] === cid) || '' : ''
// Hovedstyrer på mobil kan det samme som storskjermen
export const isAdmin = s => net.mode === 'guest' && !!cid && s.claims?.admin === cid
// Storskjermen viser bare. Spillere svarer for seg selv. Hovedstyrer kan alltid, og helter uten mobil kan styres av hvem som helst.
export const allowed = (s, ids) => { if (net.mode === 'host') return false; const me = myHero(s); return !me || ids.includes(me) || ids.every(i => !s.claims?.[i]) }
export const leave = () => commit(s => { for (const k of Object.keys(s.claims)) if (s.claims[k] === cid) delete s.claims[k] })
export const join = (h, name) => commit(s => { if (s.claims[h] && s.claims[h] !== cid) return false; for (const k of Object.keys(s.claims)) if (s.claims[k] === cid) delete s.claims[k]; s.claims[h] = cid; const x = s.heroes.find(y => y.id === h); if (name && x) x.player = name; return true })

/* ---------- Endringer ---------- */
// fn endrer et utkast. Samme frø gir samme terningkast om endringen må kjøres på nytt.
export function commit(fn) {
  const d = clone(state), seed = Math.floor(Math.random() * 2 ** 32), r = seeded(seed, () => fn(d)); state = d; moved = Date.now()
  if (net.mode === 'guest') { pending.push({ fn, seed }); flush() } else { save(); if (room) { room.rev++; changed() } }
  emit(); return r
}
export const replaceAll = () => commit(s => { const i = initial(); for (const k of Object.keys(s)) delete s[k]; Object.assign(s, i) })

if (/^[A-HJ-NP-Z2-9]{6}$/.test(asked)) {
  // Egen adresse per mobil, så den kjenner igjen helten også fra Hjem-skjermen
  cid = url.searchParams.get('meg') || store.get(ME) || rid(12); if (!/^[a-z0-9]{6,40}$/.test(cid)) cid = rid(12)
  store.set(ME, cid); url.searchParams.set('rom', asked); url.searchParams.set('meg', cid); history.replaceState(null, '', url)
  document.querySelector('link[rel=manifest]')?.remove()
  state = initial(); net = { mode: 'guest', code: asked, ok: true, ready: false, error: '' }; guestLoop()
} else {
  save(); const r = store.get(ROOM)
  // Storskjermen starter rett med QR-koden, med mindre noen har koblet fra mobilene med vilje
  if (r?.code && r.key) open(r); else if (!store.get(SOLO) && matchMedia('(min-width: 900px) and (pointer: fine)').matches) startHost()
  window.addEventListener('storage', e => { if (e.key === KEY && !room) { state = load(); emit() } })
}
