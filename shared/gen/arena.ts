/**
 * Generador del mapa global de la sede: rejilla hexagonal (filas desplazadas) con regiones de bioma
 * coherentes (Voronoi sobre semillas), el Altar en el centro, tres entradas de catacumba y puntos de inicio.
 */
import { makeRng } from './rng'
import type { ArenaCell, ArenaMap, Hex } from '../game/types'
import { VENUES, type BiomeId } from '../catalog/arena'

/** Distancia hexagonal con filas impares desplazadas ("odd-r"). */
export function hexDistance(a: Hex, b: Hex): number {
  const toCube = (h: Hex) => {
    const x = h.q - (h.r - (h.r & 1)) / 2
    const z = h.r
    return { x, z, y: -x - z }
  }
  const ac = toCube(a)
  const bc = toCube(b)
  return Math.max(Math.abs(ac.x - bc.x), Math.abs(ac.y - bc.y), Math.abs(ac.z - bc.z))
}

export function hexNeighbors(h: Hex): Hex[] {
  const odd = h.r & 1
  const d = odd
    ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]]
    : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]]
  return d.map(([dq, dr]) => ({ q: h.q + dq, r: h.r + dr }))
}

export function generateArena(opts: { seed: string; venueId: string; cols?: number; rows?: number }): ArenaMap {
  const venue = VENUES.find((v) => v.id === opts.venueId) ?? VENUES[0]
  const rng = makeRng(`arena:${opts.seed}:${venue.id}`)
  const cols = opts.cols ?? 13
  const rows = opts.rows ?? 9
  const center: Hex = { q: Math.floor(cols / 2), r: Math.floor(rows / 2) }
  const weights = Object.entries(venue.biomeWeights) as [BiomeId, number][]
  const seeds = Array.from({ length: Math.round((cols * rows) / 7) }, () => ({
    q: rng.int(0, cols - 1), r: rng.int(0, rows - 1), biome: rng.weighted(weights),
  }))
  const cells: ArenaCell[] = []
  for (let r = 0; r < rows; r++)
    for (let q = 0; q < cols; q++) {
      let best = seeds[0]
      let bd = Infinity
      for (const s of seeds) {
        const d = hexDistance({ q, r }, s) + rng.next() * 0.9
        if (d < bd) { bd = d; best = s }
      }
      cells.push({ q, r, biome: best.biome })
    }
  const at = (h: Hex) => cells.find((c) => c.q === h.q && c.r === h.r)
  const altar = at(center)!
  altar.biome = 'altar'
  altar.feature = 'altar'
  altar.label = 'Altar'
  // Anillo alrededor del altar: transitable.
  for (const n of hexNeighbors(center)) {
    const c = at(n)
    if (c && (c.biome === 'lago' || c.biome === 'montaña')) c.biome = 'ruinas'
  }
  // Entradas de catacumba: lejos del centro y entre sí.
  const candidates = rng.shuffle(cells.filter((c) => hexDistance(c, center) >= 3 && c.feature === undefined))
  const entrances: ArenaCell[] = []
  for (const c of candidates) {
    if (entrances.length === 3) break
    if (entrances.every((e) => hexDistance(e, c) >= 4)) entrances.push(c)
  }
  entrances.forEach((c, i) => {
    c.feature = 'entrada'
    c.label = `Catacumba ${['I', 'II', 'III'][i]}`
    if (c.biome === 'lago') c.biome = 'ruinas'
  })
  // Puntos de inicio en el borde.
  const border = rng.shuffle(cells.filter((c) => (c.q === 0 || c.r === 0 || c.q === cols - 1 || c.r === rows - 1) && !c.feature && c.biome !== 'lago'))
  const spawns: ArenaCell[] = []
  for (const c of border) {
    if (spawns.length === 6) break
    if (spawns.every((s) => hexDistance(s, c) >= 3)) spawns.push(c)
  }
  spawns.forEach((c) => (c.feature = 'spawn'))
  return { cols, rows, cells, seed: opts.seed, venueId: venue.id }
}

export const spawnHexes = (map: ArenaMap): Hex[] => map.cells.filter((c) => c.feature === 'spawn').map(({ q, r }) => ({ q, r }))
export const entranceCells = (map: ArenaMap) => map.cells.filter((c) => c.feature === 'entrada')
