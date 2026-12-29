/**
 * Generador de catacumbas.
 * 1. Traza un camino principal (Entrada → … → Jefe → Relicario) con un paseo aleatorio en una rejilla.
 * 2. Añade ramas laterales (equipamiento, mercader, cámara del enigma tras puerta secreta…).
 * 3. Asigna tipos de sala con garantías: al menos un puzzle-puerta, un guardián medio y una sala trampa en el camino.
 * 4. Rellena cada sala: enemigos del tema, botín por tier, trampa o puzzle, capas de descubrimiento y mapa de casillas.
 */
import { makeRng, type Rng } from './rng'
import type { Dungeon, Door, Room, RoomFeature } from '../game/types'
import type { DungeonTheme } from '../catalog/monsters'
import { monsterById } from '../catalog/monsters'
import { THEMES, TRAPS, PUZZLES, TIMED_ROOMS, MERCHANTS, SECRET_POOL, ARCANE_POOL, roomKind, type RoomKind, type LockKind } from '../catalog/dungeons'
import { ITEMS, type Tier } from '../catalog/equipment'

export type DungeonSize = 'pequeña' | 'media' | 'grande'
export interface DungeonOpts { seed: string; theme: DungeonTheme; crystalId: string; difficulty: 1 | 2 | 3; size: DungeonSize; players?: number; id?: string }

const SIZE: Record<DungeonSize, { main: number; branches: number; cols: number; rows: number }> = {
  pequeña: { main: 6, branches: 3, cols: 7, rows: 7 },
  media: { main: 8, branches: 5, cols: 8, rows: 8 },
  grande: { main: 10, branches: 7, cols: 9, rows: 9 },
}

const NAME_BASE: Record<RoomKind, string[]> = {
  entrada: ['Umbral', 'Pórtico', 'Escalinata'],
  equipamiento: ['Armería', 'Depósito', 'Cámara de ofrendas', 'Arsenal'],
  minions: ['Nido', 'Cuartel', 'Madriguera', 'Galería'],
  medio: ['Puesto de guardia', 'Sala del custodio', 'Antecámara'],
  puzzle: ['Sala de la prueba', 'Cámara del mecanismo', 'Salón de los ecos'],
  'puzzle-legendario': ['Cámara del enigma', 'Sancta sanctorum', 'Bóveda oculta'],
  mercader: ['Rincón del mercader', 'Mercado imposible', 'Tenderete'],
  trampa: ['Sala sellada', 'Corredor de la muerte', 'Cámara del reloj'],
  descanso: ['Santuario', 'Capilla', 'Hogar olvidado'],
  jefe: ['Trono', 'Corazón', 'Sala del guardián'],
  cristal: ['Relicario', 'Altar del cristal'],
}
const NAME_SUFFIX: Record<DungeonTheme, string[]> = {
  forja: ['de los Fuelles', 'de Escoria', 'del Clan Durn', 'de los Moldes', 'del Yunque'],
  hundidos: ['de la Marea', 'de las Ranas Coronadas', 'Ahogado', 'de los Coros', 'del Lodo'],
  jardin: ['de las Raíces', 'Invertido', 'de la Lluvia Ascendente', 'de los Pétalos', 'de Savia Negra'],
  observatorio: ['de las Estrellas Muertas', 'del Engranaje', 'Inclinado', 'de los Mapas', 'del Vacío'],
  osario: ['del Cantar', 'de los Mil Huesos', 'del Juramento', 'Violeta', 'de los Primigenios'],
}

const TIER_BY_DIFF: Record<1 | 2 | 3, [Tier, number][]> = {
  1: [['comun', 5], ['refinado', 4], ['raro', 1]],
  2: [['comun', 2], ['refinado', 5], ['raro', 3], ['epico', 0.5]],
  3: [['refinado', 3], ['raro', 5], ['epico', 1.5]],
}

type Cell = { x: number; y: number }
const key = (c: Cell) => `${c.x},${c.y}`
const DIRS: Cell[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }]

function layout(rng: Rng, cols: number, rows: number, mainLen: number, branchCount: number) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const used = new Map<string, number>()
    const cells: Cell[] = []
    const edges: [number, number][] = []
    const start = { x: Math.floor(cols / 2), y: rows - 1 }
    cells.push(start)
    used.set(key(start), 0)
    let cur = start
    let ok = true
    // Camino principal (+1 para el relicario). Preferir subir.
    for (let i = 1; i < mainLen + 1; i++) {
      const options = DIRS.map((d) => ({ x: cur.x + d.x, y: cur.y + d.y }))
        .filter((c) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows && !used.has(key(c)))
      if (!options.length) { ok = false; break }
      const next = rng.weighted(options.map((c) => [c, c.y < cur.y ? 3 : c.y > cur.y ? 0.4 : 1.6] as const))
      cells.push(next)
      used.set(key(next), cells.length - 1)
      edges.push([cells.length - 2, cells.length - 1])
      cur = next
    }
    if (!ok) continue
    const mainCount = cells.length // incluye relicario al final
    // Ramas desde nodos intermedios del camino (no entrada, no jefe, no relicario).
    let placed = 0
    let tries = 0
    const branchLeaves: number[] = []
    while (placed < branchCount && tries < 200) {
      tries++
      const fromIdx = rng.int(1, mainCount - 3)
      const from = cells[fromIdx]
      const options = DIRS.map((d) => ({ x: from.x + d.x, y: from.y + d.y }))
        .filter((c) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows && !used.has(key(c)))
      if (!options.length) continue
      const c = rng.pick(options)
      cells.push(c)
      used.set(key(c), cells.length - 1)
      edges.push([fromIdx, cells.length - 1])
      placed++
      // A veces la rama se alarga una sala más.
      if (placed < branchCount && rng.chance(0.35)) {
        const ext = DIRS.map((d) => ({ x: c.x + d.x, y: c.y + d.y }))
          .filter((n) => n.x >= 0 && n.y >= 0 && n.x < cols && n.y < rows && !used.has(key(n)))
        if (ext.length) {
          const n = rng.pick(ext)
          cells.push(n)
          used.set(key(n), cells.length - 1)
          edges.push([cells.length - 2, cells.length - 1])
          placed++
          branchLeaves.push(cells.length - 1)
          continue
        }
      }
      branchLeaves.push(cells.length - 1)
    }
    return { cells, edges, mainCount, branchLeaves }
  }
  throw new Error('No se pudo trazar la catacumba; prueba otra semilla')
}

function lootFor(rng: Rng, difficulty: 1 | 2 | 3, n: number, hiddenChance: number, boost = 0) {
  const tiers: Tier[] = ['comun', 'refinado', 'raro', 'epico', 'legendario']
  return Array.from({ length: n }, () => {
    let t = rng.weighted(TIER_BY_DIFF[difficulty])
    if (boost) t = tiers[Math.min(tiers.length - 1, tiers.indexOf(t) + boost)]
    const pool = ITEMS.filter((i) => i.tier === t && i.slot !== 'herramienta')
    return { itemId: rng.pick(pool).id, hidden: rng.chance(hiddenChance), taken: false }
  })
}

function featuresFor(rng: Rng, room: Omit<Room, 'features'>, theme: DungeonTheme, doorsDir: Cell[]): RoomFeature[] {
  const f: RoomFeature[] = []
  const { w, h } = room
  const cx = Math.floor(w / 2)
  const cy = Math.floor(h / 2)
  for (const d of doorsDir) {
    if (d.y === -1) f.push({ kind: 'puerta', x: cx, y: 0 })
    if (d.y === 1) f.push({ kind: 'puerta', x: cx, y: h - 1 })
    if (d.x === -1) f.push({ kind: 'puerta', x: 0, y: cy })
    if (d.x === 1) f.push({ kind: 'puerta', x: w - 1, y: cy })
  }
  const free = () => {
    for (let i = 0; i < 30; i++) {
      const x = rng.int(1, w - 2)
      const y = rng.int(1, h - 2)
      if (!f.some((p) => p.x === x && p.y === y) && !(x === cx && (y === 1 || y === h - 2)) && !(y === cy && (x === 1 || x === w - 2))) return { x, y }
    }
    return { x: rng.int(1, w - 2), y: rng.int(1, h - 2) }
  }
  // Pilares simétricos
  if (w >= 9 && rng.chance(0.6)) {
    const px = 2
    const py = 2
    for (const [x, y] of [[px, py], [w - 1 - px, py], [px, h - 1 - py], [w - 1 - px, h - 1 - py]]) f.push({ kind: 'pilar', x, y })
  }
  const themeTile: RoomFeature['kind'] = theme === 'forja' ? 'fuego' : theme === 'hundidos' ? 'agua' : theme === 'jardin' ? 'agua' : 'estatua'
  if (rng.chance(0.5)) for (let i = 0; i < rng.int(1, 3); i++) f.push({ kind: themeTile, ...free() })
  if (room.kind === 'jefe' || room.kind === 'cristal') f.push({ kind: 'altar', x: cx, y: Math.max(1, cy - 1), label: room.kind === 'cristal' ? 'Cristal' : 'Jefe' })
  if (room.kind === 'mercader') f.push({ kind: 'mercader', x: cx, y: cy })
  if (room.kind === 'puzzle' || room.kind === 'puzzle-legendario') for (let i = 0; i < 4; i++) f.push({ kind: 'estatua', ...free(), label: String(i + 1) })
  for (const l of room.loot) f.push({ kind: 'cofre', ...free(), hidden: l.hidden })
  for (const e of room.enemies) for (let i = 0; i < Math.min(e.count, 6); i++) f.push({ kind: 'enemigo', ...free(), label: monsterById(e.monsterId)?.glyph })
  if (room.trapId) f.push({ kind: 'trampa', ...free(), hidden: true })
  if (room.layers.secreto) f.push({ kind: 'secreto', ...free(), hidden: true })
  return f
}

export function generateDungeon(opts: DungeonOpts): Dungeon {
  const rng = makeRng(`dungeon:${opts.seed}:${opts.theme}:${opts.size}:${opts.difficulty}`)
  const theme = THEMES.find((t) => t.id === opts.theme)!
  const size = SIZE[opts.size]
  const { cells, edges, mainCount, branchLeaves } = layout(rng, size.cols, size.rows, size.main, size.branches)
  const diff = opts.difficulty
  const players = opts.players ?? 4

  // ── Tipos de sala ──
  const kinds: RoomKind[] = new Array(cells.length).fill('minions')
  kinds[0] = 'entrada'
  kinds[mainCount - 2] = 'jefe'
  kinds[mainCount - 1] = 'cristal'
  const inner = Array.from({ length: mainCount - 3 }, (_, i) => i + 1) // salas entre entrada y jefe
  const pool = rng.shuffle(inner)
  const mid = inner[Math.floor(inner.length / 2)]
  kinds[mid] = 'medio'
  const remaining = pool.filter((i) => i !== mid)
  if (remaining[0] !== undefined) kinds[remaining[0]] = 'puzzle'
  if (remaining[1] !== undefined) kinds[remaining[1]] = 'trampa'
  if (inner.length >= 6 && remaining[2] !== undefined) kinds[remaining[2]] = 'puzzle'
  if (mainCount - 3 >= 1 && rng.chance(0.6) && kinds[mainCount - 3] === 'minions') kinds[mainCount - 3] = 'descanso'
  const branchIdx = Array.from({ length: cells.length - mainCount }, (_, i) => mainCount + i)
  const leaves = rng.shuffle(branchLeaves)
  const legendaryIdx = leaves[0]
  if (legendaryIdx !== undefined) kinds[legendaryIdx] = 'puzzle-legendario'
  const sideOrder: RoomKind[] = ['equipamiento', 'mercader', 'equipamiento', 'minions', 'descanso', 'trampa', 'equipamiento']
  let s = 0
  for (const i of branchIdx) if (i !== legendaryIdx) kinds[i] = sideOrder[s++ % sideOrder.length]

  // ── Salas ──
  const id = opts.id ?? `d-${opts.seed}-${opts.theme}`
  const usedPuzzles = new Set<string>()
  const pickPuzzle = (legendary: boolean) => {
    const cands = PUZZLES.filter((p) => !!p.legendary === legendary && (p.themes === 'todas' || p.themes.includes(opts.theme)) && !usedPuzzles.has(p.id))
    const p = rng.pick(cands.length ? cands : PUZZLES.filter((x) => !!x.legendary === legendary))
    usedPuzzles.add(p.id)
    return p
  }
  const traps = TRAPS.filter((t) => t.themes === 'todas' || t.themes.includes(opts.theme))
  const minionCount = (base: number) => Math.max(1, Math.round((base + diff) * (players / 4)))

  const rooms: Room[] = cells.map((c, i) => {
    const kind = kinds[i]
    const w = kind === 'jefe' ? 13 : kind === 'cristal' ? 7 : rng.int(7, 11)
    const h = kind === 'jefe' ? 9 : kind === 'cristal' ? 5 : rng.int(5, 8)
    const name = `${rng.pick(NAME_BASE[kind])} ${rng.pick(NAME_SUFFIX[opts.theme])}`
    const enemies: Room['enemies'] = []
    let loot: Room['loot'] = []
    let trapId: string | undefined
    let puzzleId: string | undefined
    let timedRoomId: string | undefined
    let merchantId: string | undefined
    let dmNote = roomKind(kind).dmGuide
    if (kind === 'minions') {
      enemies.push({ monsterId: rng.pick(theme.minionPool), count: minionCount(rng.int(2, 3)) })
      if (diff >= 2 && rng.chance(0.5)) enemies.push({ monsterId: rng.pick(theme.minionPool), count: minionCount(0) })
      loot = lootFor(rng, diff, rng.int(0, 1), 0.5)
    } else if (kind === 'medio') {
      enemies.push({ monsterId: rng.pick(theme.midPool), count: diff === 3 && players > 4 ? 2 : 1 })
      if (diff >= 2) enemies.push({ monsterId: rng.pick(theme.minionPool), count: minionCount(0) })
      loot = lootFor(rng, diff, 1, 0.3, 1)
    } else if (kind === 'equipamiento') {
      loot = lootFor(rng, diff, rng.int(2, 3), 0.4)
      if (rng.chance(0.3)) trapId = rng.pick(traps).id
    } else if (kind === 'puzzle') {
      const p = pickPuzzle(false)
      puzzleId = p.id
      dmNote = `${p.setup} Solución: ${p.solution}`
    } else if (kind === 'puzzle-legendario') {
      const p = pickPuzzle(true)
      puzzleId = p.id
      loot = lootFor(rng, 3, 1, 0, 2)
      dmNote = `${p.setup} Solución: ${p.solution}`
    } else if (kind === 'trampa') {
      const t = rng.pick(TIMED_ROOMS)
      timedRoomId = t.id
      dmNote = `${t.setup} ${t.rounds} asaltos. Escape: ${t.escape} Fallo: ${t.failure}`
    } else if (kind === 'mercader') {
      merchantId = rng.pick(MERCHANTS).id
    } else if (kind === 'jefe') {
      enemies.push({ monsterId: theme.bossId, count: 1 })
      dmNote = `${monsterById(theme.bossId)?.name}. ${monsterById(theme.bossId)?.background ?? ''}`
    } else if (kind === 'cristal') {
      loot = lootFor(rng, diff, 1, 0, 1)
    } else if (kind === 'descanso') {
      loot = rng.chance(0.4) ? lootFor(rng, diff, 1, 0.6) : []
    }
    if (!trapId && (kind === 'minions' || kind === 'medio') && rng.chance(0.2 + diff * 0.1)) trapId = rng.pick(traps).id

    const hasSecret = kind !== 'cristal' && rng.chance(0.4)
    const hasArcane = kind !== 'entrada' && rng.chance(0.3)
    const oculto = kind === 'entrada' ? undefined : { dc: 11 + diff + rng.int(0, 2), text: trapId ? `Hay una trampa: ${TRAPS.find((t) => t.id === trapId)!.name}.` : loot.some((l) => l.hidden) ? 'Hay un escondite con botín.' : rng.pick(theme.ambience) }
    const room: Omit<Room, 'features'> = {
      id: `${id}-r${i}`, kind, name, gx: c.x, gy: c.y, w, h,
      ambience: rng.pick(theme.ambience),
      layers: {
        visible: roomKind(kind).desc,
        oculto,
        arcano: hasArcane ? { dc: 12 + diff, text: rng.pick(ARCANE_POOL) } : undefined,
        secreto: hasSecret ? rng.pick(SECRET_POOL) : undefined,
      },
      revealed: { room: i === 0, oculto: false, arcano: false, secreto: false },
      enemies, loot, trapId, puzzleId, timedRoomId, merchantId,
      cleared: kind === 'entrada', dmNote,
    }
    const neighborDirs = edges
      .filter(([a, b]) => a === i || b === i)
      .map(([a, b]) => {
        const o = cells[a === i ? b : a]
        return { x: o.x - c.x, y: o.y - c.y }
      })
    return { ...room, features: featuresFor(rng, room, opts.theme, neighborDirs) }
  })

  // ── Puertas ──
  const doors: Door[] = edges.map(([a, b]) => {
    let lock: LockKind = 'abierta'
    const ka = kinds[a]
    const kb = kinds[b]
    if (kb === 'cristal') lock = 'sellada'
    else if (kb === 'puzzle-legendario') lock = 'secreta'
    else if (ka === 'puzzle' && b < mainCount) lock = 'puzzle'
    else if (ka === 'medio' && b < mainCount) lock = 'sellada'
    else if (b >= mainCount && rng.chance(0.3)) lock = rng.pick(['llave', 'prueba'] as LockKind[])
    else if (b < mainCount && rng.chance(0.15 * diff)) lock = 'prueba'
    return { a: rooms[a].id, b: rooms[b].id, lock, open: lock === 'abierta' }
  })

  return {
    id, name: theme.name, theme: opts.theme, crystalId: opts.crystalId, difficulty: diff, seed: opts.seed,
    rooms, doors, partyRoomId: rooms[0].id, partySquadId: null, cols: size.cols, rows: size.rows,
  }
}
