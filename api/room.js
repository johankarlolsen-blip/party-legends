// Postkasse mellom storskjermen og mobilene. PC-en eier spillet. Alt her er midlertidig og forsvinner av seg selv.
import { getCache } from '@vercel/functions'
import { createHash } from 'node:crypto'
const TTL = 60 * 60 * 14, HEAD = { 'content-type': 'application/json', 'cache-control': 'no-store' }
const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: HEAD })
const sha = s => createHash('sha256').update(s).digest('hex')
const okRoom = r => typeof r === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(r), okId = c => typeof c === 'string' && /^[a-z0-9]{6,40}$/.test(c)
const db = () => getCache({ namespace: 'party' })
const put = (k, v) => db().set(k, v, { ttl: TTL, name: '' })

export async function GET(request) {
  const q = new URL(request.url).searchParams, room = q.get('room'); if (!okRoom(room)) return out({ error: 'room' }, 400)
  if (q.has('img')) { const h = q.get('img'); if (!okId(h)) return out({ error: 'img' }, 400); const data = await db().get(`g:${room}:${h}`); return data ? out({ data }) : out({ error: 'missing' }, 404) }
  const r = await db().get(`r:${room}`); if (!r) return out({ error: 'missing' }, 404)
  return out(String(r.env.v) === q.get('v') ? { same: true } : r.env)
}
export async function POST(request) {
  const text = await request.text(); if (text.length > 900000) return out({ error: 'size' }, 413)
  let b; try { b = JSON.parse(text) } catch { return out({ error: 'json' }, 400) }
  const { room, op } = b || {}; if (!okRoom(room)) return out({ error: 'room' }, 400)
  const c = db()
  if (op === 'img') {
    if (!okId(b.hash) || typeof b.data !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(b.data)) return out({ error: 'img' }, 400)
    await put(`g:${room}:${b.hash}`, b.data); return out({ ok: true })
  }
  if (op === 'in') {
    if (!okId(b.cid) || !b.msg) return out({ error: 'msg' }, 400)
    await put(`i:${room}:${b.cid}`, { ...b.msg, cid: b.cid })
    const list = (await c.get(`c:${room}`)) || []
    if (!list.includes(b.cid)) await put(`c:${room}`, [...list, b.cid].slice(-16))
    return out({ ok: true })
  }
  if (op === 'host' || op === 'poll') {
    if (typeof b.key !== 'string' || b.key.length < 16) return out({ error: 'key' }, 400)
    const r = await c.get(`r:${room}`), hash = sha(b.key); if (r && r.hash !== hash) return out({ error: 'taken' }, 403)
    if (op === 'host') { await put(`r:${room}`, { hash, env: b.env }); return out({ ok: true }) }
    const list = (await c.get(`c:${room}`)) || [], got = b.acks || {}
    const inbox = (await Promise.all(list.map(id => c.get(`i:${room}:${id}`)))).filter(m => m && !(got[m.cid] >= m.seq))
    return out({ v: r ? r.env.v : null, inbox })
  }
  return out({ error: 'op' }, 400)
}
