/**
 * Servidor de La Brecha Crisálida.
 * - Estado autoritativo en memoria, persistido en data/state.json.
 * - Historial de deshacer: cada comando que cambia la partida guarda una instantánea (data/history.json).
 * - WebSocket /ws con tres roles: dm (clave), scene (pública, sin secretos), player (código de sala + personaje).
 *   Los jugadores solo pueden declarar y tirar acciones de su propio personaje.
 * - Respaldos automáticos en data/backups y exportación/importación por HTTP para el DM.
 */
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { WebSocketServer, WebSocket } from 'ws'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { applyCommand, createGame, dmView, migrate, playerView, sceneView, PLAYER_COMMANDS, type Command } from '../shared/game/engine'
import type { Fx, GameState, Intent, Role } from '../shared/game/types'

const PORT = Number(process.env.PORT ?? 3030)
const PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production'
const DATA = join(process.cwd(), 'data')
const STATE_FILE = join(DATA, 'state.json')
const HISTORY_FILE = join(DATA, 'history.json')
const BACKUP_DIR = join(DATA, 'backups')
const KEY_FILE = join(DATA, 'dm-key.txt')
mkdirSync(BACKUP_DIR, { recursive: true })

/* ───────── Clave del DM ───────── */
const DM_KEY = process.env.DM_KEY ?? (existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8').trim() : (() => {
  const k = randomBytes(9).toString('base64url')
  writeFileSync(KEY_FILE, k)
  return k
})())
const keyOk = (k: unknown) => {
  if (typeof k !== 'string') return false
  const a = Buffer.from(k)
  const b = Buffer.from(DM_KEY)
  return a.length === b.length && timingSafeEqual(a, b)
}

/* ───────── Estado ───────── */
const readJson = <T,>(file: string): T | null => { try { return JSON.parse(readFileSync(file, 'utf8')) as T } catch { return null } }
let state: GameState = migrate(readJson<GameState>(STATE_FILE) ?? createGame({ campaign: 'La Primera Criba', venueId: 'valle-ceniza', demo: true }))

function writeAtomic(file: string, data: string) {
  const tmp = file + '.tmp'
  writeFileSync(tmp, data)
  renameSync(tmp, file)
}
let saveTimer: NodeJS.Timeout | null = null
function persist() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    writeAtomic(STATE_FILE, JSON.stringify(state))
    writeAtomic(HISTORY_FILE, JSON.stringify(history))
  }, 400)
}

/* ───────── Historial (deshacer) ─────────
   Se guarda el estado ANTERIOR a cada comando. Deshacer = volver a esa instantánea.
   Los accesos de jugadores (claims) y los planes en curso no se deshacen: se conservan los actuales. */
interface HistoryEntry { id: string; label: string; at: number; by: 'dm' | 'player'; snap: string; resolved?: Intent }
const HISTORY_MAX = 60
const NO_HISTORY = new Set(['intent.set', 'intent.clear', 'banner', 'banner.clear'])
let history: HistoryEntry[] = readJson<HistoryEntry[]>(HISTORY_FILE) ?? []

const COMMAND_LABELS: Record<string, string> = {
  'scene.set': 'Cambio de escena', 'turn.set': 'Cambio de turno', 'day.phase': 'Cambio de fase', 'squad.move': 'Movimiento de escuadrón',
  'squad.visible': 'Visibilidad de escuadrón', 'unit.condition': 'Cambio de estado', 'unit.update': 'Edición de personaje',
  'unit.equip': 'Cambio de equipo', 'combat.next': 'Siguiente turno', 'timer.set': 'Cuenta atrás', 'timer.tick': 'Cuenta atrás',
  'timer.clear': 'Fin de cuenta atrás', 'settings.set': 'Ajustes', 'dungeon.reveal': 'Revelación en catacumba', 'dungeon.door': 'Puerta',
  'dungeon.clear': 'Sala despejada', 'squad.update': 'Edición de escuadrón', 'claim.release': 'Jugador liberado', 'spoils.discard': 'Botín descartado',
  'combat.order': 'Orden de iniciativa', 'combat.turn': 'Cambio de turno', 'combat.row': 'Cambio de fila', 'combat.leave': 'Sale del combate',
}
function labelFor(cmd: Command, logBefore: string | undefined): string {
  const newest = state.log[0]
  if (newest && newest.id !== logBefore) return newest.text.length > 110 ? newest.text.slice(0, 107) + '…' : newest.text
  return COMMAND_LABELS[cmd.type] ?? cmd.type
}

function restoreSnapshot(snap: string) {
  const restored = migrate(JSON.parse(snap) as GameState)
  restored.claims = state.claims // los jugadores conectados siguen conectados
  restored.settings = state.settings
  restored.intents = {}
  restored.version = state.version + 1
  // Si el personaje de un jugador no existe en la instantánea, su acceso se libera.
  for (const [token, c] of Object.entries(restored.claims)) if (!restored.units[c.unitId]) delete restored.claims[token]
  state = restored
}
const historyList = () => history.slice().reverse().map(({ id, label, at, by }) => ({ id, label, at, by }))

/* ───────── Respaldos automáticos ───────── */
let lastBackupVersion = -1
setInterval(() => {
  if (state.version === lastBackupVersion) return
  lastBackupVersion = state.version
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16)
  writeFileSync(join(BACKUP_DIR, `partida-${stamp}.json`), JSON.stringify(state))
  const files = readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort()
  for (const f of files.slice(0, Math.max(0, files.length - 30))) unlinkSync(join(BACKUP_DIR, f))
}, 10 * 60 * 1000).unref()

/* ───────── HTTP ───────── */
const app = new Hono()
const dmKeyOf = (c: { req: { header: (n: string) => string | undefined; query: (n: string) => string | undefined } }) => c.req.header('x-dm-key') ?? c.req.query('key')
app.get('/api/health', (c) => c.json({ ok: true, version: state.version }))
app.get('/api/lobby', (c) => {
  const claimed = new Set(Object.values(state.claims).map((x) => x.unitId))
  const players = state.squads.filter((s) => s.kind === 'jugadores')
  return c.json({
    campaign: state.meta.campaign,
    squads: players.map((s) => ({
      id: s.id, name: s.name, color: s.color, sigil: s.sigil,
      units: s.memberIds.map((id) => state.units[id]).filter(Boolean).map((u) => ({ id: u.id, name: u.name, raceId: u.raceId, classId: u.classId, glyph: u.glyph, portrait: u.portrait, level: u.level, claimed: claimed.has(u.id) })),
    })),
  })
})
app.get('/api/export', (c) => {
  if (!keyOk(dmKeyOf(c))) return c.json({ error: 'Clave incorrecta' }, 401)
  const { claims: _claims, ...rest } = state
  c.header('Content-Disposition', `attachment; filename="brecha-${state.meta.campaign.replace(/[^\w-]+/g, '_')}-dia${state.meta.day}.json"`)
  return c.json({ ...rest, claims: {} })
})
app.post('/api/import', async (c) => {
  if (!keyOk(dmKeyOf(c))) return c.json({ error: 'Clave incorrecta' }, 401)
  const body = await c.req.text()
  if (body.length > 20 * 1024 * 1024) return c.json({ error: 'Archivo demasiado grande' }, 413)
  let incoming: GameState
  try { incoming = JSON.parse(body) } catch { return c.json({ error: 'JSON inválido' }, 400) }
  if (!incoming || typeof incoming !== 'object' || !incoming.meta || !incoming.units || !incoming.arena) return c.json({ error: 'No parece una partida de La Brecha' }, 400)
  history.push({ id: randomBytes(4).toString('hex'), label: 'Antes de importar una partida', at: Date.now(), by: 'dm', snap: JSON.stringify(state) })
  restoreSnapshot(JSON.stringify(incoming))
  persist()
  revokeOrphans()
  broadcast()
  return c.json({ ok: true })
})
if (PROD) {
  app.use('/*', serveStatic({ root: './dist' }))
  app.get('*', serveStatic({ path: './dist/index.html' }))
}

const server = serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' })

/* ───────── WebSocket ───────── */
interface Client { ws: WebSocket; role: Role | null; unitId: string | null }
const clients = new Set<Client>()
const wss = new WebSocketServer({ server: server as unknown as import('node:http').Server, path: '/ws', maxPayload: 64 * 1024 })

const send = (ws: WebSocket, msg: unknown) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg))

function viewFor(c: Client) {
  if (c.role === 'dm') return dmView(state)
  if (c.role === 'player') return playerView(state, c.unitId)
  return sceneView(state)
}
function sendState(c: Client, cache: Map<string, string>) {
  if (!c.role) return
  const k = c.role === 'player' ? `p:${c.unitId}` : c.role
  if (!cache.has(k)) cache.set(k, JSON.stringify({ t: 'state', view: viewFor(c), role: c.role, unitId: c.unitId }))
  if (c.ws.readyState === WebSocket.OPEN) c.ws.send(cache.get(k)!)
}

/** Difunde efectos y estado. Con stateDelay, la escena y los jugadores reciben el estado nuevo cuando los dados ya cayeron. */
let delayedTimer: NodeJS.Timeout | null = null
function broadcast(fx: Fx[] = [], stateDelay = 0) {
  const cache = new Map<string, string>()
  for (const c of clients) {
    if (!c.role) continue
    if (fx.length) send(c.ws, { t: 'fx', fx })
    if (c.role === 'dm') {
      sendState(c, cache)
      send(c.ws, { t: 'history', items: historyList() })
    } else if (!stateDelay) sendState(c, cache)
  }
  if (stateDelay) {
    if (delayedTimer) clearTimeout(delayedTimer)
    delayedTimer = setTimeout(() => {
      const later = new Map<string, string>()
      for (const c of clients) if (c.role && c.role !== 'dm') sendState(c, later)
    }, stateDelay)
  }
}
function revokeOrphans() {
  for (const c of clients) if (c.role === 'player' && (!c.unitId || !state.units[c.unitId] || !Object.values(state.claims).some((x) => x.unitId === c.unitId))) {
    c.role = null
    send(c.ws, { t: 'auth', ok: false, msg: 'La partida cambió. Vuelve a entrar.' })
  }
}

/** Sincronía: repite la última acción resuelta con dados nuevos (vuelve a la instantánea previa y la resuelve otra vez). */
function runSincronia(client: Client, cmd: Extract<Command, { type: 'chem.spend' }>) {
  const last = history.at(-1)
  if (!last?.resolved) return send(client.ws, { t: 'error', msg: 'Sincronía repite la última acción resuelta, y lo último que pasó no fue una tirada de acción' })
  // Comprobar que se puede pagar, sin tocar el estado real.
  const probe = applyCommand(structuredClone(state), cmd)
  if (probe.error) return send(client.ws, { t: 'error', msg: probe.error })
  const before = JSON.stringify(state)
  const intent = last.resolved
  const actor = state.units[intent.actorId]?.name ?? 'alguien'
  restoreSnapshot(last.snap)
  state.intents[intent.actorId] = { ...intent, at: Date.now() }
  const res = applyCommand(state, { type: 'intent.resolve', actorId: intent.actorId })
  if (res.error) {
    restoreSnapshot(before)
    return send(client.ws, { t: 'error', msg: `No se pudo repetir: ${res.error}` })
  }
  const pay = applyCommand(state, cmd)
  history.push({ id: randomBytes(4).toString('hex'), label: `↻ Sincronía: se repite la tirada de ${actor}`, at: Date.now(), by: 'dm', snap: before })
  if (history.length > HISTORY_MAX) history = history.slice(-HISTORY_MAX)
  persist()
  broadcast([{ t: 'cancel' }, ...pay.fx, ...res.fx], res.stateDelay ?? 0)
}

function runCommand(client: Client, cmd: Command) {
  if (cmd.type === 'chem.spend' && cmd.featId === 'sincronia' && client.role === 'dm') return runSincronia(client, cmd)
  const isPlayer = client.role === 'player'
  const snap = NO_HISTORY.has(cmd.type) ? null : JSON.stringify(state)
  const logBefore = state.log[0]?.id
  let res
  try { res = applyCommand(state, cmd, { role: isPlayer ? 'player' : 'dm', unitId: client.unitId }) } catch (e) {
    console.error('[cmd]', cmd.type, e)
    return send(client.ws, { t: 'error', msg: `Error al aplicar ${cmd.type}` })
  }
  if (res.error) return send(client.ws, { t: 'error', msg: res.error })
  if (snap) {
    history.push({ id: randomBytes(4).toString('hex'), label: labelFor(cmd, logBefore), at: Date.now(), by: isPlayer ? 'player' : 'dm', snap, resolved: res.resolved })
    if (history.length > HISTORY_MAX) history = history.slice(-HISTORY_MAX)
  }
  persist()
  revokeOrphans()
  broadcast(res.fx, res.stateDelay ?? 0)
}

wss.on('connection', (ws) => {
  const client: Client = { ws, role: null, unitId: null }
  clients.add(client)
  ws.on('close', () => clients.delete(client))
  ws.on('message', (raw) => {
    let msg: Record<string, unknown>
    try { msg = JSON.parse(String(raw)) } catch { return send(ws, { t: 'error', msg: 'Mensaje inválido' }) }

    if (msg.t === 'hello') {
      if (msg.role === 'dm') {
        if (!keyOk(msg.key)) return send(ws, { t: 'auth', ok: false, msg: 'Clave de DM incorrecta' })
        client.role = 'dm'
      } else if (msg.role === 'player') {
        const claim = typeof msg.token === 'string' ? state.claims[msg.token] : undefined
        if (!claim || !state.units[claim.unitId]) return send(ws, { t: 'auth', ok: false, msg: 'Tu acceso expiró. Vuelve a elegir personaje.' })
        client.role = 'player'
        client.unitId = claim.unitId
      } else client.role = 'scene'
      send(ws, { t: 'auth', ok: true, role: client.role })
      send(ws, { t: 'state', view: viewFor(client), role: client.role, unitId: client.unitId })
      if (client.role === 'dm') send(ws, { t: 'history', items: historyList() })
      return
    }

    if (msg.t === 'claim') {
      const code = String(msg.code ?? '').trim().toUpperCase()
      const unitId = String(msg.unitId ?? '')
      const player = String(msg.player ?? '').trim().slice(0, 40)
      if (code !== state.meta.joinCode) return send(ws, { t: 'claim', ok: false, msg: 'Código de sala incorrecto' })
      const u = state.units[unitId]
      const sq = u?.squadId ? state.squads.find((s) => s.id === u.squadId) : undefined
      if (!u || sq?.kind !== 'jugadores') return send(ws, { t: 'claim', ok: false, msg: 'Personaje no disponible' })
      if (Object.values(state.claims).some((c) => c.unitId === unitId)) return send(ws, { t: 'claim', ok: false, msg: 'Otro jugador ya eligió a este personaje' })
      if (!player) return send(ws, { t: 'claim', ok: false, msg: 'Escribe tu nombre' })
      const token = randomBytes(18).toString('base64url')
      state.claims[token] = { unitId, player }
      u.player = player
      state.version += 1
      persist()
      client.role = 'player'
      client.unitId = unitId
      send(ws, { t: 'claim', ok: true, token })
      broadcast()
      return
    }

    if (msg.t === 'cmd') {
      const cmd = msg.cmd as Command
      if (!cmd || typeof cmd !== 'object' || typeof cmd.type !== 'string') return send(ws, { t: 'error', msg: 'Comando inválido' })
      if (client.role === 'dm') return runCommand(client, cmd)
      if (client.role === 'player' && PLAYER_COMMANDS.has(cmd.type)) return runCommand(client, cmd)
      return send(ws, { t: 'error', msg: 'No tienes permiso para eso' })
    }

    if (msg.t === 'undo' || msg.t === 'restore') {
      if (client.role !== 'dm') return send(ws, { t: 'error', msg: 'Solo el DM puede deshacer' })
      const idx = msg.t === 'undo' ? history.length - 1 : history.findIndex((h) => h.id === msg.id)
      if (idx < 0) return send(ws, { t: 'error', msg: 'No hay nada que deshacer' })
      const entry = history[idx]
      restoreSnapshot(entry.snap)
      history = history.slice(0, idx)
      persist()
      revokeOrphans()
      if (delayedTimer) { clearTimeout(delayedTimer); delayedTimer = null }
      broadcast([{ t: 'cancel' }, { t: 'banner', banner: { id: randomBytes(4).toString('hex'), title: '↶ Se deshizo', sub: entry.label, tone: 'azur', at: Date.now() } }])
      return
    }
  })
})

/* ───────── Arranque ───────── */
// Preferir la IP de la red local real (evita adaptadores virtuales de VirtualBox, WSL o Hyper-V).
const ifaces = Object.entries(networkInterfaces()).flatMap(([name, list]) => (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, address: i.address })))
const lan = (ifaces.find((i) => !/virtual|vethernet|wsl|vbox|docker/i.test(i.name) && /^(192\.168\.(?!56\.)|10\.)/.test(i.address)) ?? ifaces[0])?.address
const web = PROD ? PORT : Number(process.env.WEB_PORT ?? 5174)
console.log(`
  ✦ La Brecha Crisálida — servidor en :${PORT}${PROD ? ' (producción)' : ''}
  ─────────────────────────────────────────────
  Consola del DM    http://localhost:${web}/dm?key=${DM_KEY}
  Pantalla escénica http://localhost:${web}/escena
  Jugadores         http://${lan ?? 'localhost'}:${web}/jugar   · código de sala: ${state.meta.joinCode}
  Otras IP locales  ${ifaces.map((i) => i.address).join(', ')}
`)
