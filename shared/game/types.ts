/** Estado autoritativo de una partida de La Criba (vive en el servidor). */
import type { AttrKey, ClassId, RaceId, SkillKey } from '../lore/lore'
import type { DayPhaseId } from '../lore/brecha'
import type { BiomeId } from '../catalog/arena'
import type { DungeonTheme } from '../catalog/monsters'
import type { RoomKind, LockKind } from '../catalog/dungeons'
import type { GuildId } from '../catalog/guilds'
import type { RollResult } from './dice'

export type SceneId = 'titulo' | 'arena' | 'dungeon' | 'combate' | 'gremios' | 'evento' | 'resultado'
export type Difficulty = 'facil' | 'normal' | 'dificil' | 'elite' | 'legendario'
export const DIFFICULTIES: { id: Difficulty; name: string; color: string }[] = [
  { id: 'facil', name: 'Fácil', color: '#9a9a9a' },
  { id: 'normal', name: 'Normal', color: '#5fbf6a' },
  { id: 'dificil', name: 'Difícil', color: '#4d8fe0' },
  { id: 'elite', name: 'Élite', color: '#a35ee8' },
  { id: 'legendario', name: 'Legendario', color: '#ff9a2e' },
]

export interface Hex { q: number; r: number }

export interface Unit {
  id: string
  kind: 'reclamado' | 'monstruo'
  name: string
  squadId?: string
  raceId?: RaceId
  classId?: ClassId
  monsterId?: string
  level: number
  xp: number
  attributes: Record<AttrKey, number> // base (sin raza ni talentos)
  talents: string[]
  skills: Record<SkillKey, number>
  pv: number
  pvMax: number
  mana: number | null
  manaMax: number | null
  atq: number
  def: number
  mov: number
  instinto: number
  damage?: string // monstruos
  conditions: string[]
  gear: string[] // ids de objeto en inventario
  equipped: { weapon?: string; offhand?: string; armor?: string; accessory?: string }
  spells: string[]
  coins: number
  glyph: string
  portrait?: string // URL de imagen (http/https); si falla, se usa el glifo
  crime?: string // por qué lo reclamaron
  background?: string
  notesDm?: string
  player?: string // nombre del jugador que la reclamó
  row?: Row // fila en combate
  condTimers?: Record<string, number> // turnos restantes por estado
  dying?: number // asaltos que le quedan a un incapacitado antes de morir
  shield?: number // PV de escudo que absorben daño (Carapacho acuático)
  uses?: Record<string, number> // usos gastados de talentos (por día o por combate)
  summonedBy?: string // invocación: desaparece al terminar el combate
}

export type Row = 'vanguardia' | 'retaguardia'

export interface Squad {
  id: string
  name: string
  kind: 'jugadores' | 'npc'
  color: string
  sigil: string
  difficulty?: Difficulty
  memberIds: string[]
  hex: Hex
  visible: boolean // en la pantalla escénica
  status: 'activo' | 'eliminado'
  chemistry: { pool: number; earned: number }
  bonds: Record<string, number> // "unitA|unitB" → puntos
  crystals: string[]
  representative: { name: string; player?: string; mod: number } | null
  pending?: { forceD20?: number; floorD20?: number; mode?: 'ventaja'; guard?: { protector: string; ward: string } }
  motto?: string
  tactics?: string
}

export interface RepState {
  rep: Record<GuildId, number>
  favors: Record<GuildId, number>
  macula: number
  audiences: number
  missions: { id: string; status: 'activa' | 'cumplida' | 'fallida' }[]
  debts: string[]
  allies: string[]
}

export interface ArenaCell extends Hex { biome: BiomeId; label?: string; dungeonId?: string; feature?: 'altar' | 'entrada' | 'spawn' }
export interface ArenaMap { cols: number; rows: number; cells: ArenaCell[]; seed: string; venueId: string }

export interface RoomFeature { kind: 'cofre' | 'pilar' | 'trampa' | 'enemigo' | 'altar' | 'mercader' | 'estatua' | 'agua' | 'fuego' | 'secreto' | 'puerta'; x: number; y: number; hidden?: boolean; label?: string }
export interface Room {
  id: string
  kind: RoomKind
  name: string
  gx: number
  gy: number
  w: number
  h: number
  ambience: string
  layers: { visible: string; oculto?: { dc: number; text: string }; arcano?: { dc: number; text: string }; secreto?: string }
  revealed: { room: boolean; oculto: boolean; arcano: boolean; secreto: boolean }
  enemies: { monsterId: string; count: number }[]
  loot: { itemId: string; hidden: boolean; taken: boolean }[]
  trapId?: string
  puzzleId?: string
  timedRoomId?: string
  merchantId?: string
  cleared: boolean
  features: RoomFeature[]
  dmNote: string
}
export interface Door { a: string; b: string; lock: LockKind; open: boolean }
export interface Dungeon {
  id: string
  name: string
  theme: DungeonTheme
  crystalId: string
  difficulty: 1 | 2 | 3
  seed: string
  rooms: Room[]
  doors: Door[]
  partyRoomId: string | null
  partySquadId: string | null
  cols: number
  rows: number
}

export interface CombatState {
  id: string
  round: number
  turn: number
  order: string[] // unit ids por iniciativa
  label: string
  dungeonId?: string
  roomId?: string
  init?: Record<string, number> // resultado de iniciativa por unidad
  biome?: BiomeId // terreno del combate (efectos en actions.terrainMod)
  hex?: Hex
  moved?: Record<string, number> // asalto en que cada unidad cambió de fila
}

export interface Banner { id: string; title: string; sub?: string; tone: 'oro' | 'sangre' | 'brecha' | 'savia' | 'azur'; at: number }

/* ───────── Acciones declaradas (plan) ─────────
   El jugador (o el DM) arma su acción: nada ocurre hasta que pulsa «Tirar». Mientras tanto la escena muestra el plan. */
export type ActionKind = 'atacar' | 'hechizo' | 'objeto' | 'talento' | 'socorrer' | 'prueba'
export type Stance = 'normal' | 'poderoso' | 'preciso' | 'defensivo'
export interface Intent {
  actorId: string
  kind: ActionKind
  targetId?: string
  weaponId?: string // id de objeto o 'natural' (criaturas)
  stance?: Stance
  spellId?: string
  itemId?: string
  talentId?: string
  check?: string // prueba: habilidad (alerta…), atributo (FUE…) o 'instinto:CON'
  note?: string // descripción del plan
  dc?: number // fijado por el DM
  mode?: 'normal' | 'ventaja' | 'desventaja' | 'enfatizado' // fijado por el DM (p. ej. tras Respaldo)
  by: 'player' | 'dm'
  at: number
}

export interface Settings {
  playerActions: boolean // los jugadores pueden declarar y tirar desde su panel
  freeActions: boolean // en combate, pueden tirar fuera de su turno
  autoAdvance: boolean // tras resolver la acción del turno, pasar al siguiente
}

export interface LogEntry { id: string; at: number; text: string; tone?: 'dmg' | 'heal' | 'chem' | 'guild' | 'event' | 'info'; secret?: boolean }

export interface GameState {
  version: number
  meta: { campaign: string; venueId: string; edition: string; day: number; phase: DayPhaseId; joinCode: string; created: number; winner?: string }
  scene: {
    id: SceneId
    dungeonId?: string
    eventId?: string
    focusSquadId?: string
    outcome?: { kind: 'victoria' | 'derrota'; title: string; sub?: string }
    timer?: { label: string; total: number; left: number }
  }
  turn: { kind: 'escuadron' | 'representante' | 'evento' | 'dm'; squadId?: string; note?: string }
  arena: ArenaMap
  squads: Squad[]
  units: Record<string, Unit>
  reps: Record<string, RepState> // por squadId (solo escuadrones de jugadores)
  dungeons: Dungeon[]
  crystals: Record<string, { dungeonId?: string; holder?: string; atAltar: boolean }>
  combat: CombatState | null
  banner: Banner | null
  log: LogEntry[]
  rolls: RollResult[]
  claims: Record<string, { unitId: string; player: string }> // token → unidad
  intents: Record<string, Intent> // actorId → plan pendiente
  settings: Settings
  spoils: { itemId: string; from: string }[] // botín de combate pendiente de repartir
}

/** Efectos transitorios que la pantalla escénica anima (no se guardan). */
export type Fx = (
  | { t: 'roll'; roll: RollResult }
  | { t: 'hp'; unitId: string; delta: number; kind: 'dano' | 'cura'; crit?: boolean }
  | { t: 'feat'; squadId: string; featId: string; actor?: string }
  | { t: 'banner'; banner: Banner }
  | { t: 'move'; squadId: string }
  | { t: 'outcome'; actorId: string; text: string; tone: 'exito' | 'fallo' | 'critico' | 'pifia' }
  | { t: 'cancel' } // deshacer: cortar animaciones en curso
) & { delay?: number } // ms: permite encadenar ataque → daño → resultado

export type Role = 'dm' | 'scene' | 'player'
