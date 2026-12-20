import { useSyncExternalStore } from 'react'

// Spotify på storskjermen. Innlogging med PKCE (ingen hemmelig nøkkel), og nettleseren blir selv en Spotify-spiller
// via Web Playback SDK, så lyden kommer ut av TV-en. Krever Premium og en klient-ID i VITE_SPOTIFY_CLIENT_ID.
const ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID
const KEY = 'pl-spotify', VER = 'pl-spotify-verifier'
const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state'
const redirect = () => location.origin + '/'

let tok = JSON.parse(localStorage.getItem(KEY) || 'null'), player = null, device = null
let state = { setup: !!ID, linked: !!tok, ready: false, error: '' }
const subs = new Set()
const set = p => { state = { ...state, ...p }; subs.forEach(f => f()) }
export const useSpotify = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)

const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const save = t => { tok = t; t ? localStorage.setItem(KEY, JSON.stringify(t)) : localStorage.removeItem(KEY); set({ linked: !!t }) }

export async function login() {
  if (!ID) return
  const v = b64(crypto.getRandomValues(new Uint8Array(48))), ch = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))
  localStorage.setItem(VER, v)
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: ID, response_type: 'code', redirect_uri: redirect(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: ch })
}
export const logout = () => { player?.disconnect(); player = null; device = null; save(null); set({ ready: false }) }

async function grant(body) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: ID, ...body }) })
  if (!r.ok) throw Object.assign(new Error('Spotify sa nei til innloggingen'), { status: r.status })
  const j = await r.json()
  save({ access: j.access_token, refresh: j.refresh_token || tok?.refresh, exp: Date.now() + (j.expires_in - 60) * 1000 })
}
// Fornyer nøkkelen. Flere samtidige kall deler samme fornyelse, og bare et klart nei fra Spotify logger ut.
let renewing = null
async function token() {
  if (!tok) return null
  if (Date.now() > tok.exp) {
    renewing ||= grant({ grant_type: 'refresh_token', refresh_token: tok.refresh }).catch(e => { if (e.status === 400) save(null) }).finally(() => { renewing = null })
    await renewing
  }
  return tok?.access || null
}
async function api(path, opt = {}) {
  const t = await token(); if (!t) throw new Error('Ikke koblet til Spotify')
  const r = await fetch('https://api.spotify.com/v1' + path, { ...opt, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...opt.headers } })
  if (r.status === 204) return null
  if (!r.ok) throw new Error('Spotify svarte ' + r.status)
  return r.json().catch(() => null)
}

// Kommer vi tilbake fra Spotify-innloggingen, bytt koden mot en nøkkel og rydd adresselinjen
export async function finishLogin() {
  const q = new URLSearchParams(location.search), code = q.get('code')
  if (q.get('error')) { history.replaceState(null, '', location.pathname); set({ error: 'Spotify-innloggingen ble avbrutt.' }); return }
  if (!code || !ID) return
  history.replaceState(null, '', location.pathname)
  try { await grant({ grant_type: 'authorization_code', code, redirect_uri: redirect(), code_verifier: localStorage.getItem(VER) || '' }) } catch (e) { set({ error: e.message }) }
  localStorage.removeItem(VER)
}

// Gjør storskjermen til en Spotify-spiller
export function startPlayer() {
  if (!tok || player) return
  const make = () => {
    player = new window.Spotify.Player({ name: 'Party Legends storskjerm', getOAuthToken: cb => token().then(t => cb(t || '')), volume: .85 })
    player.addListener('ready', ({ device_id }) => { device = device_id; set({ ready: true, error: '' }) })
    player.addListener('not_ready', () => set({ ready: false }))
    player.addListener('authentication_error', () => { logout(); set({ error: 'Spotify-innloggingen gikk ut. Koble til på nytt.' }) })
    player.addListener('account_error', () => set({ error: 'Spotify krever Premium for å spille her.' }))
    player.addListener('initialization_error', () => set({ error: 'Nettleseren kan ikke spille Spotify.' }))
    player.connect()
  }
  if (window.Spotify) return make()
  window.onSpotifyWebPlaybackSDKReady = make
  const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; document.head.appendChild(s)
}
// Nettlesere krever et trykk før lyd. Kalles fra første trykk på storskjermen.
export const wake = () => { try { player?.activateElement() } catch { /* eldre SDK */ } }

export const findTrack = async q => (await api('/search?' + new URLSearchParams({ q, type: 'track', limit: '1' })))?.tracks?.items?.[0] || null
export const getTrack = id => api('/tracks/' + id)
export async function play(id) {
  if (!device) throw new Error('Spotify-spilleren er ikke klar')
  await api('/me/player/play?device_id=' + device, { method: 'PUT', body: JSON.stringify({ uris: ['spotify:track:' + id] }) })
}
export const pause = () => player?.pause().catch(() => {})
// Hvor langt i sangen vi er, i millisekunder
export async function position() {
  const st = await player?.getCurrentState().catch(() => null)
  const t = st?.track_window?.current_track
  return st ? { ms: st.position, paused: st.paused, id: t?.id, lid: t?.linked_from?.id, dur: st.duration } : null
}
