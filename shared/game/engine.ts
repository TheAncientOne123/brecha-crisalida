/**
 * Motor de La Criba: crea partidas y aplica comandos del DM sobre el estado autoritativo.
 * Todas las reglas mecánicas (química, gremios, combate, catacumbas) se resuelven aquí, una sola vez,
 * en el servidor. Los clientes solo envían intenciones y reciben proyecciones.
 */
import type { GameState, Unit, Squad, Fx, SceneId, Difficulty, RepState, Hex, Banner, LogEntry, Room, Intent, Settings, Row } from './types'
import {
  attackProfile, attackMode, autoSuccess, canResolve, castModOf, checkMod, checkMode, checkName, combineMode, defAgainst, describeIntent,
  effectiveDef, isDead, rowOf, spellProfile, suggestIntent, weaponReach, alliesOf, type Ctx,
} from './actions'
import { CONDITIONS, DEATH_ROUNDS, COMBAT_ONLY, conditionInfo } from './conditions'
import { talentRule } from './talents'
import type { BiomeId } from '../catalog/arena'
import { roll, maxOf, type RollMode, type RollResult } from './dice'
import { generateArena, spawnHexes, entranceCells } from '../gen/arena'
import { generateSquad, generateReclamado } from '../gen/squad'
import { generateDungeon, type DungeonSize } from '../gen/dungeon'
import { makeRng, randomSeed } from '../gen/rng'
import { VENUES, venueById, ARENA_EVENTS, biomeById } from '../catalog/arena'
import { CRYSTALS, THEMES } from '../catalog/dungeons'
import { GUILDS, RIVALRY, BOONS, MAGES, APPROACHES, MISSIONS, repTier, type GuildId, type Approach } from '../catalog/guilds'
import { FEATS, syncLevel, SYNC_LEVELS } from '../catalog/chemistry'
import { monsterById, scaleBossPv } from '../catalog/monsters'
import { itemById, itemUse, ITEMS, canUse, SPELLS } from '../catalog/equipment'
import { deriveStats, raceById, classById, attrModifier, HECHICERO_RACE_TALENTS, ATTRS, LEVEL_TABLE, type AttrKey, type ClassId, type RaceId } from '../lore/lore'
import { DAY_PHASES, type DayPhaseId } from '../lore/brecha'
import type { DungeonTheme } from '../catalog/monsters'
import type { LockKind } from '../catalog/dungeons'

export type Command =
  | { type: 'scene.set'; scene: SceneId; dungeonId?: string; eventId?: string; focusSquadId?: string }
  | { type: 'scene.outcome'; kind: 'victoria' | 'derrota'; title: string; sub?: string }
  | { type: 'timer.set'; label: string; total: number }
  | { type: 'timer.tick'; delta: number }
  | { type: 'timer.clear' }
  | { type: 'banner'; title: string; sub?: string; tone?: Banner['tone'] }
  | { type: 'banner.clear' }
  | { type: 'turn.set'; kind: GameState['turn']['kind']; squadId?: string; note?: string }
  | { type: 'day.phase'; phase: DayPhaseId }
  | { type: 'day.next'; rest?: boolean; chemistry?: boolean; event?: boolean }
  | { type: 'squad.move'; squadId: string; hex: Hex }
  | { type: 'squad.visible'; squadId: string; visible: boolean }
  | { type: 'squad.status'; squadId: string; status: Squad['status'] }
  | { type: 'squad.generate'; difficulty: Difficulty; size?: number; seed?: string }
  | { type: 'squad.create'; name: string; color?: string; sigil?: string; representative?: string }
  | { type: 'squad.update'; squadId: string; patch: Partial<Pick<Squad, 'name' | 'color' | 'sigil' | 'motto' | 'representative'>> }
  | { type: 'squad.remove'; squadId: string }
  | { type: 'unit.create'; squadId: string; raceId: RaceId; classId: ClassId; name?: string; level?: number; attributes?: Record<AttrKey, number>; talents?: string[]; kit?: string[]; spells?: string[]; crime?: string; background?: string; portrait?: string }
  | { type: 'unit.hp'; unitId: string; delta: number; crit?: boolean }
  | { type: 'unit.mana'; unitId: string; delta: number }
  | { type: 'unit.condition'; unitId: string; condition: string; on: boolean; rounds?: number }
  | { type: 'unit.life'; unitId: string; state: 'estable' | 'muerto' | 'revivir' }
  | { type: 'xp.award'; unitIds: string[]; amount: number; reason?: string }
  | { type: 'unit.update'; unitId: string; patch: Partial<Pick<Unit, 'name' | 'crime' | 'background' | 'notesDm' | 'level' | 'xp' | 'coins' | 'attributes' | 'talents' | 'spells' | 'portrait'>> }
  | { type: 'unit.give'; unitId: string; itemId: string }
  | { type: 'unit.drop'; unitId: string; itemId: string }
  | { type: 'unit.equip'; unitId: string; itemId: string }
  | { type: 'unit.remove'; unitId: string }
  | { type: 'roll'; formula: string; mode?: RollMode; label?: string; actorId?: string; target?: number }
  | { type: 'chem.gain'; squadId: string; amount: number; reason: string; pair?: [string, string] }
  | { type: 'chem.spend'; squadId: string; featId: string; actorId?: string; partnerId?: string; targetId?: string; verdict?: 'epico' | 'bueno' | 'insuficiente' }
  | { type: 'rep.audience'; squadId: string; mageId: string; approach: Approach }
  | { type: 'rep.adjust'; squadId: string; guild?: GuildId; rep?: number; favors?: number; macula?: number; audiences?: number }
  | { type: 'rep.boon'; squadId: string; boonId: string }
  | { type: 'rep.mission'; squadId: string; missionId: string; status: 'activa' | 'cumplida' | 'fallida' | 'quitar' }
  | { type: 'dungeon.generate'; theme: DungeonTheme; crystalId: string; difficulty: 1 | 2 | 3; size: DungeonSize; seed?: string }
  | { type: 'dungeon.remove'; dungeonId: string }
  | { type: 'dungeon.enter'; dungeonId: string; squadId: string }
  | { type: 'dungeon.move'; dungeonId: string; roomId: string }
  | { type: 'dungeon.reveal'; dungeonId: string; roomId: string; layer: keyof Room['revealed']; value?: boolean }
  | { type: 'dungeon.door'; dungeonId: string; a: string; b: string; open: boolean }
  | { type: 'dungeon.clear'; dungeonId: string; roomId: string; value?: boolean }
  | { type: 'dungeon.loot'; dungeonId: string; roomId: string; index: number; unitId: string }
  | { type: 'combat.start'; unitIds: string[]; spawn?: { monsterId: string; count: number }[]; label?: string; biome?: BiomeId | 'catacumba'; rows?: Record<string, Row> }
  | { type: 'combat.spawn'; monsterId: string; count: number }
  | { type: 'combat.join'; unitIds: string[] }
  | { type: 'combat.leave'; unitId: string }
  | { type: 'combat.order'; order: string[] }
  | { type: 'combat.turn'; unitId: string }
  | { type: 'combat.row'; unitId: string; row: Row }
  | { type: 'combat.next' }
  | { type: 'combat.end'; outcome?: 'victoria' | 'derrota' }
  | { type: 'crystal.set'; crystalId: string; holder?: string | null; atAltar?: boolean }
  | { type: 'event.trigger'; eventId?: string }
  | { type: 'log.note'; text: string; secret?: boolean }
  | { type: 'claim.release'; unitId: string }
  | { type: 'game.new'; campaign: string; venueId: string; seed?: string; demo?: boolean }
  | { type: 'intent.set'; intent: Partial<Intent> & { actorId: string } }
  | { type: 'intent.clear'; actorId: string }
  | { type: 'intent.resolve'; actorId: string }
  | { type: 'intent.suggest'; actorId: string; resolve?: boolean }
  | { type: 'settings.set'; patch: Partial<Settings> }
  | { type: 'spoils.give'; index: number; unitId: string }
  | { type: 'spoils.discard'; index: number }

export interface ApplyResult { fx: Fx[]; error?: string; stateDelay?: number; resolved?: Intent }
/** Quién envía el comando. Los jugadores solo pueden declarar y resolver acciones de su propio personaje. */
export interface CmdCtx { role: 'dm' | 'player'; unitId?: string | null }
export const PLAYER_COMMANDS = new Set(['intent.set', 'intent.clear', 'intent.resolve', 'combat.row'])
export const DEFAULT_SETTINGS: Settings = { playerActions: true, freeActions: false, autoAdvance: true }

/** Partidas guardadas con versiones anteriores: completar los campos nuevos. */
export function migrate(state: GameState): GameState {
  state.intents ??= {}
  state.settings = { ...DEFAULT_SETTINGS, ...(state.settings ?? {}) }
  state.spoils ??= []
  return state
}
const safeUrl = (u?: string) => (u && /^https?:\/\/[^\s"'<>]{3,600}$/i.test(u.trim()) ? u.trim() : undefined)

const uid = () => Math.random().toString(36).slice(2, 10)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/* ═════════════ Creación ═════════════ */

const emptyRep = (): RepState => ({
  rep: { verde: 0, naranja: 0, rojo: 0, azul: 0, morado: 0 },
  favors: { verde: 0, naranja: 0, rojo: 0, azul: 0, morado: 0 },
  macula: 0, audiences: 3, missions: [], debts: [], allies: [],
})

export function createGame(opts: { campaign: string; venueId: string; seed?: string; demo?: boolean }): GameState {
  const seed = opts.seed ?? randomSeed()
  const venue = venueById(opts.venueId) ?? VENUES[0]
  const arena = generateArena({ seed, venueId: venue.id })
  const state: GameState = {
    version: 1,
    meta: { campaign: opts.campaign, venueId: venue.id, edition: venue.edition, day: 1, phase: 'alba', joinCode: makeRng(seed + 'code').int(36 ** 4, 36 ** 5 - 1).toString(36).toUpperCase().replace(/O/g, '0').replace(/I/g, '1'), created: Date.now() },
    scene: { id: 'titulo' },
    turn: { kind: 'dm' },
    arena,
    squads: [], units: {}, reps: {}, dungeons: [],
    crystals: Object.fromEntries(CRYSTALS.map((c) => [c.id, { atAltar: false }])),
    combat: null, banner: null, log: [], rolls: [], claims: {},
    intents: {}, settings: { ...DEFAULT_SETTINGS }, spoils: [],
  }
  if (opts.demo) seedDemo(state, seed)
  addLog(state, `Comienza ${venue.name}, edición ${venue.edition}.`, 'event')
  return state
}

/** Partida de ejemplo: escuadrón de jugadores con 4 Reclamados, 3 escuadrones NPC y las 3 catacumbas de la sede. */
function seedDemo(state: GameState, seed: string) {
  const spawns = spawnHexes(state.arena)
  const venue = venueById(state.meta.venueId)!
  const rng = makeRng(seed + 'demo')
  const players: Squad = {
    id: 's-jugadores', name: 'Los Reclamados del Alba', kind: 'jugadores', color: '#e6c86e', sigil: '☀',
    memberIds: [], hex: spawns[0] ?? { q: 0, r: 0 }, visible: true, status: 'activo',
    chemistry: { pool: 2, earned: 2 }, bonds: {}, crystals: [], representative: { name: 'Magíster sin nombre', mod: 1 },
    motto: 'Nadie vuelve solo.',
  }
  state.squads.push(players)
  state.reps[players.id] = emptyRep()
  const combos: [RaceId, ClassId][] = [['enano', 'guerrero'], ['elfo', 'ladron'], ['humano', 'hechicero'], ['ranamanos', 'cazarecompensas']]
  for (const [raceId, classId] of combos) {
    const u = generateReclamado(rng, { raceId, classId, difficulty: 'normal', squadId: players.id })
    state.units[u.id] = u
    players.memberIds.push(u.id)
  }
  ;(['normal', 'dificil', 'elite'] as Difficulty[]).forEach((d, i) => {
    const { squad, units } = generateSquad({ seed: `${seed}${i}`, difficulty: d, hex: spawns[i + 1] ?? { q: i, r: 0 } })
    state.squads.push(squad)
    for (const u of units) state.units[u.id] = u
  })
  venue.dungeonThemes.forEach((theme, i) => {
    applyCommand(state, { type: 'dungeon.generate', theme, crystalId: CRYSTALS[i].id, difficulty: (i + 1) as 1 | 2 | 3, size: 'media', seed: `${seed}${theme}` })
  })
}

/* ═════════════ Utilidades ═════════════ */

function addLog(state: GameState, text: string, tone?: LogEntry['tone'], secret?: boolean) {
  state.log.unshift({ id: uid(), at: Date.now(), text, tone, secret })
  if (state.log.length > 200) state.log.length = 200
}
function banner(state: GameState, title: string, sub?: string, tone: Banner['tone'] = 'oro'): Fx {
  state.banner = { id: uid(), title, sub, tone, at: Date.now() }
  return { t: 'banner', banner: state.banner }
}
const squadOf = (state: GameState, id: string) => state.squads.find((s) => s.id === id)
const unitName = (state: GameState, id?: string) => (id ? state.units[id]?.name : undefined)

/** Recalcula estadísticas derivadas de un Reclamado (tras subir nivel o cambiar equipo). */
export function recalcUnit(u: Unit) {
  if (u.kind !== 'reclamado' || !u.raceId || !u.classId) return
  const w = u.equipped.weapon ? itemById(u.equipped.weapon) : undefined
  const a = u.equipped.armor ? itemById(u.equipped.armor) : undefined
  const o = u.equipped.offhand ? itemById(u.equipped.offhand) : undefined
  const acc = u.equipped.accessory ? itemById(u.equipped.accessory) : undefined
  const s = deriveStats({
    raceId: u.raceId, classId: u.classId, level: u.level, attributes: u.attributes, talents: u.talents,
    armorDef: (a?.def ?? 0) + (o?.def ?? 0) + (acc?.def ?? 0), armorMovCost: (a?.movCost ?? 0) + (o?.movCost ?? 0),
    gearAtq: w?.atq ?? 0, gearMana: (w?.mana ?? 0) + (a?.mana ?? 0) + (acc?.mana ?? 0),
  })
  const pvRatio = u.pvMax ? u.pv / u.pvMax : 1
  u.pvMax = s.pvMax
  u.pv = clamp(Math.round(s.pvMax * pvRatio), 0, s.pvMax)
  u.manaMax = s.manaMax
  u.mana = s.manaMax === null ? null : clamp(u.mana ?? s.manaMax, 0, s.manaMax)
  u.atq = s.atq
  u.def = s.def
  u.mov = s.mov
  u.instinto = s.instinto
  u.skills = s.skills
}

function changeRep(rep: RepState, guild: GuildId, delta: number) {
  rep.rep[guild] = clamp(rep.rep[guild] + delta, -100, 100)
  if (delta > 0)
    for (const [other, mult] of Object.entries(RIVALRY[guild]) as [GuildId, number][])
      rep.rep[other] = clamp(rep.rep[other] + Math.round(delta * mult), -100, 100)
}

function spawnMonsters(state: GameState, monsterId: string, count: number): string[] {
  const m = monsterById(monsterId)
  if (!m) return []
  const players = state.squads.find((s) => s.kind === 'jugadores')?.memberIds.length ?? 4
  const ids: string[] = []
  for (let i = 0; i < count; i++) {
    const id = `m-${uid()}`
    const pv = m.rank === 'jefe' ? scaleBossPv(m.pv, players) : m.pv
    state.units[id] = {
      id, kind: 'monstruo', monsterId, name: count > 1 ? `${m.name} ${i + 1}` : m.name, level: m.rank === 'jefe' ? 10 : m.rank === 'medio' ? 4 : 1, xp: 0,
      attributes: { FUE: 10, DES: 10 + m.atq, CON: 10, INT: 10, SAB: 10, CAR: 10 }, talents: [],
      skills: { alerta: 0, comunicacion: 0, manipulacion: 0, erudicion: 0, subterfugio: 0, supervivencia: 0 },
      pv, pvMax: pv, mana: null, manaMax: null, atq: m.atq, def: m.def, mov: m.mov, instinto: 0, damage: m.damage,
      conditions: [], gear: [], equipped: {}, spells: [], coins: 0, glyph: m.glyph,
    }
    ids.push(id)
  }
  return ids
}

/* ═════════════ Iniciativa, filas, estados y turnos ═════════════ */

const desMod = (u: Unit) => (u.raceId && u.classId ? deriveStats({ raceId: u.raceId, classId: u.classId, level: u.level, attributes: u.attributes, talents: u.talents }).mods.DES : attrModifier(u.attributes.DES))

/** Iniciativa: 1d20 + modificador de DES. Empates: más DES primero. */
function rollInitiative(state: GameState, ids: string[]) {
  const c = state.combat!
  c.init ??= {}
  const parts: string[] = []
  for (const id of ids) {
    const u = state.units[id]
    if (!u) continue
    const m = desMod(u)
    const r = roll(`1d20${m >= 0 ? '+' : ''}${m}`, { label: 'Iniciativa', actor: u.name })!
    c.init[id] = r.total + u.attributes.DES / 100
    parts.push(`${u.name} ${r.total}`)
  }
  if (parts.length) addLog(state, `Iniciativa: ${parts.join(' · ')}.`, 'info')
}
function sortByInit(state: GameState, ids: string[]) {
  const init = state.combat?.init ?? {}
  return [...ids].sort((a, b) => (init[b] ?? 0) - (init[a] ?? 0))
}

/** Fila inicial: armas a distancia y lanzadores detrás; el resto delante. */
function defaultRow(u: Unit): Row {
  if (weaponReach(u, u.equipped.weapon ?? 'natural') === 'distancia') return 'retaguardia'
  if ((u.classId === 'hechicero' || u.classId === 'bardo') && weaponReach(u, u.equipped.weapon) !== 'alcance') return 'retaguardia'
  return 'vanguardia'
}

function addCondition(u: Unit, id: string, rounds?: number) {
  if (!u.conditions.includes(id)) u.conditions.push(id)
  const r = rounds ?? CONDITIONS[id]?.rounds
  if (r) (u.condTimers ??= {})[id] = r
  else if (u.condTimers) delete u.condTimers[id]
}
function removeCondition(u: Unit, id: string) {
  u.conditions = u.conditions.filter((c) => c !== id)
  if (u.condTimers) delete u.condTimers[id]
}

function die(state: GameState, fx: Fx[], u: Unit, delay?: number) {
  removeCondition(u, 'incapacitado')
  removeCondition(u, 'estable')
  u.dying = undefined
  u.pv = 0
  addCondition(u, 'muerto')
  if (u.kind === 'monstruo') addLog(state, `${u.name} cae.`, 'event')
  else {
    fx.push({ ...banner(state, `✝ ${u.name} ha muerto`, 'Solo una resurrección puede traerlo de vuelta.', 'sangre'), delay })
    addLog(state, `${u.name} muere.`, 'event')
  }
}

const ctxOf = (state: GameState) => state as unknown as Ctx

/**
 * Empieza el turno de una unidad: corre la cuenta de muerte, aplica daño de estados, terreno tóxico
 * y descuenta duraciones. Devuelve false si pierde el turno.
 */
function startTurn(state: GameState, fx: Fx[], u: Unit | undefined): boolean {
  if (!u || isDead(u)) return false
  removeCondition(u, 'en guardia')
  removeCondition(u, 'guardia abierta')
  if (u.pv <= 0) {
    if (u.conditions.includes('incapacitado') && !u.conditions.includes('estable')) {
      u.dying = (u.dying ?? DEATH_ROUNDS) - 1
      if (u.dying <= 0) die(state, fx, u)
      else addLog(state, `${u.name} se desangra: ${u.dying} asalto${u.dying === 1 ? '' : 's'} para salvarlo.`, 'dmg')
    }
    return false
  }
  for (const c of [...u.conditions]) {
    const dot = CONDITIONS[c]?.dot
    if (dot) {
      addLog(state, `${u.name} sufre ${dot} por ${c}.`, 'dmg')
      applyHp(state, fx, u.id, -dot, { quiet: true })
      if (u.pv <= 0) return false
    }
  }
  if (state.combat?.biome === 'toxico' && !u.conditions.includes('envenenado') && u.kind === 'reclamado') {
    const m = u.instinto + (u.raceId && u.classId ? deriveStats({ raceId: u.raceId, classId: u.classId, level: u.level, attributes: u.attributes, talents: u.talents }).mods.CON : 0)
    const r = roll(`1d20${m >= 0 ? '+' : ''}${m}`, { label: 'Instinto (CON) · bioma tóxico', actor: u.name, target: 13 })!
    if (r.total < 13 && r.natural !== 20) { addCondition(u, 'envenenado'); addLog(state, `${u.name} respira el aire tóxico (${r.total}): queda envenenado.`, 'dmg') }
  }
  const skip = u.conditions.find((c) => CONDITIONS[c]?.skipsTurn)
  // Descontar duraciones.
  for (const [c, left] of Object.entries(u.condTimers ?? {})) {
    if (left - 1 <= 0) removeCondition(u, c)
    else u.condTimers![c] = left - 1
  }
  if (skip) { addLog(state, `${u.name} pierde su turno (${skip}).`, 'info'); return false }
  return true
}

/** Pasa al siguiente turno, saltando a quien no puede actuar (cayendo, aturdido…). */
function advanceTurn(state: GameState, fx: Fx[]) {
  const c = state.combat
  if (!c || !c.order.length) return
  for (let guard = 0; guard < c.order.length * 2 + 1; guard++) {
    c.turn += 1
    if (c.turn >= c.order.length) { c.turn = 0; c.round += 1; addLog(state, `Asalto ${c.round}.`, 'info') }
    if (startTurn(state, fx, state.units[c.order[c.turn]])) return
  }
}

/** Inserta unidades en el orden de iniciativa sin cambiar a quién le toca. */
function insertIntoOrder(state: GameState, ids: string[], after?: string) {
  const c = state.combat!
  const active = c.order[c.turn]
  if (after) c.order.splice(c.order.indexOf(after) + 1, 0, ...ids)
  else c.order = sortByInit(state, [...c.order, ...ids])
  c.turn = Math.max(0, c.order.indexOf(active))
}

/** Usos de talentos y objetos «por combate» se reinician; los estados de combate se limpian. */
function resetCombatFlags(u: Unit) {
  for (const k of Object.keys(u.uses ?? {})) {
    const rule = talentRule(k).action
    if (k.startsWith('item:') || rule?.uses?.per === 'combate') delete u.uses![k]
  }
  for (const c of [...u.conditions]) if (COMBAT_ONLY.has(c)) removeCondition(u, c)
  u.shield = undefined
  u.row = undefined
}

/** Experiencia: 10 PE por nivel (máximo 14). Devuelve los niveles ganados. */
function gainXp(state: GameState, fx: Fx[], u: Unit, amount: number): number {
  u.xp = Math.max(0, u.xp + amount)
  let gained = 0
  while (u.xp >= 10 && u.level < 14) {
    u.xp -= 10
    u.level += 1
    gained += 1
  }
  if (gained) {
    const before = { atq: u.atq, mana: u.manaMax, inst: u.instinto }
    recalcUnit(u)
    const row = LEVEL_TABLE.find((r) => r.level === u.level)
    const bits = [u.atq !== before.atq && `ATQ ${before.atq >= 0 ? '+' : ''}${before.atq} → ${u.atq >= 0 ? '+' : ''}${u.atq}`, u.manaMax !== before.mana && `Maná ${before.mana} → ${u.manaMax}`, u.instinto !== before.inst && `Instinto ${before.inst} → ${u.instinto}`].filter(Boolean)
    const extra = [row?.milestone && 'Hito: el DM concede una mejora', u.classId === 'hechicero' && u.level >= 6 && u.level - gained < 6 && 'Desbloquea la magia prohibida'].filter(Boolean)
    fx.push(banner(state, `⬆ ${u.name} sube a nivel ${u.level}`, [...bits, ...extra].join(' · ') || undefined, 'oro'))
    addLog(state, `${u.name} sube a nivel ${u.level}. ${[...bits, ...extra].join('. ')}`, 'event')
  }
  return gained
}

/** Mezcla el modo del DM, el situacional y el de química (Respaldo). */
function finalMode(dm: Intent['mode'] | undefined, situ: RollMode, pending?: 'ventaja'): RollMode {
  if (dm && dm !== 'normal') return dm
  if (pending) return combineMode([...(situ === 'ventaja' ? ['s'] : []), 'p'], situ === 'desventaja' ? ['s'] : [])
  return situ
}

/* ═════════════ Aplicar comandos ═════════════ */

export function applyCommand(state: GameState, cmd: Command, ctx: CmdCtx = { role: 'dm' }): ApplyResult {
  const fx: Fx[] = []
  let stateDelay: number | undefined
  let resolved: Intent | undefined
  const fail = (error: string): ApplyResult => ({ fx: [], error })
  if (ctx.role === 'player') {
    if (!PLAYER_COMMANDS.has(cmd.type)) return fail('Solo el DM puede hacer eso')
    const actorId = cmd.type === 'intent.set' ? cmd.intent.actorId : cmd.type === 'combat.row' ? cmd.unitId : (cmd as { actorId: string }).actorId
    if (!ctx.unitId || actorId !== ctx.unitId) return fail('Solo puedes actuar con tu personaje')
    if (!state.settings.playerActions) return fail('El DM ha pausado las acciones de los jugadores')
  }
  switch (cmd.type) {
    case 'scene.set': {
      state.scene = { ...state.scene, id: cmd.scene, dungeonId: cmd.dungeonId ?? state.scene.dungeonId, eventId: cmd.eventId ?? state.scene.eventId, focusSquadId: cmd.focusSquadId ?? state.scene.focusSquadId }
      if (cmd.scene !== 'resultado') state.scene.outcome = undefined
      break
    }
    case 'scene.outcome': {
      state.scene = { ...state.scene, id: 'resultado', outcome: { kind: cmd.kind, title: cmd.title, sub: cmd.sub } }
      addLog(state, `${cmd.kind === 'victoria' ? 'Victoria' : 'Derrota'}: ${cmd.title}`, 'event')
      break
    }
    case 'timer.set': state.scene.timer = { label: cmd.label, total: cmd.total, left: cmd.total }; break
    case 'timer.tick': if (state.scene.timer) state.scene.timer.left = clamp(state.scene.timer.left + cmd.delta, 0, state.scene.timer.total); break
    case 'timer.clear': state.scene.timer = undefined; break
    case 'banner': fx.push(banner(state, cmd.title, cmd.sub, cmd.tone)); break
    case 'banner.clear': state.banner = null; break
    case 'turn.set': {
      state.turn = { kind: cmd.kind, squadId: cmd.squadId, note: cmd.note }
      const sq = cmd.squadId ? squadOf(state, cmd.squadId) : undefined
      const title = cmd.kind === 'escuadron' ? `Turno de ${sq?.name ?? 'los escuadrones'}` : cmd.kind === 'representante' ? `Turno del representante${sq?.representative ? `: ${sq.representative.name}` : ''}` : cmd.kind === 'evento' ? 'Evento' : 'El DM narra'
      fx.push(banner(state, title, cmd.note, cmd.kind === 'representante' ? 'brecha' : 'oro'))
      break
    }
    case 'day.phase': {
      state.meta.phase = cmd.phase
      const p = DAY_PHASES.find((x) => x.id === cmd.phase)!
      fx.push(banner(state, `Día ${state.meta.day} · ${p.name}`, p.desc, cmd.phase === 'noche' ? 'azur' : 'oro'))
      if (cmd.phase === 'representantes') for (const r of Object.values(state.reps)) r.audiences = 3
      break
    }
    case 'day.next': {
      const rest = cmd.rest ?? true
      const chem = cmd.chemistry ?? true
      // Noche: descanso (PV + nivel, maná completo) y química por sobrevivir juntos.
      for (const u of Object.values(state.units)) {
        u.uses = {} // talentos «por día» y «por combate» se recargan
        if (rest) for (const c of [...u.conditions]) if (CONDITIONS[c]?.rounds || COMBAT_ONLY.has(c)) removeCondition(u, c)
      }
      if (rest) for (const u of Object.values(state.units)) {
        if (u.kind !== 'reclamado' || u.pv <= 0) continue
        u.pv = Math.min(u.pvMax, u.pv + u.level)
        if (u.manaMax !== null) u.mana = u.manaMax
      }
      if (chem) for (const sq of state.squads) {
        if (sq.status !== 'activo' || sq.kind !== 'jugadores') continue
        if (sq.memberIds.some((id) => (state.units[id]?.pv ?? 0) > 0)) { sq.chemistry.pool += 1; sq.chemistry.earned += 1 }
      }
      state.meta.day += 1
      state.meta.phase = 'alba'
      for (const r of Object.values(state.reps)) r.audiences = 3
      state.intents = {}
      const venue = venueById(state.meta.venueId)
      const signature = venue && state.meta.day % 3 === 0 ? ` · ${venue.signature}` : ''
      fx.push(banner(state, `Amanece el día ${state.meta.day}`, `${rest ? 'Descansaron la noche. ' : ''}${chem ? '+1 Química por sobrevivir juntos.' : ''}${signature}`, 'oro'))
      addLog(state, `Comienza el día ${state.meta.day}.${rest ? ' Descanso: PV + nivel y maná completo.' : ''}${chem ? ' +1 Química a los escuadrones de jugadores.' : ''}`, 'event')
      if (cmd.event) {
        const ev = makeRng(randomSeed()).weighted(ARENA_EVENTS.map((e) => [e, e.weight] as const))
        state.scene = { ...state.scene, id: 'evento', eventId: ev.id }
        addLog(state, `Evento del alba: ${ev.name}.`, 'event')
      }
      break
    }
    case 'squad.move': {
      const sq = squadOf(state, cmd.squadId)
      if (!sq) return fail('Escuadrón no encontrado')
      const cell = state.arena.cells.find((c) => c.q === cmd.hex.q && c.r === cmd.hex.r)
      if (!cell) return fail('Zona fuera del mapa')
      sq.hex = { q: cmd.hex.q, r: cmd.hex.r }
      fx.push({ t: 'move', squadId: sq.id })
      break
    }
    case 'squad.visible': { const sq = squadOf(state, cmd.squadId); if (sq) sq.visible = cmd.visible; break }
    case 'squad.status': {
      const sq = squadOf(state, cmd.squadId)
      if (!sq) return fail('Escuadrón no encontrado')
      sq.status = cmd.status
      if (cmd.status === 'eliminado') {
        fx.push(banner(state, `${sq.name} ha caído`, 'Un escuadrón menos en la Criba.', 'sangre'))
        addLog(state, `${sq.name} queda eliminado.`, 'event')
      }
      break
    }
    case 'squad.generate': {
      const seed = cmd.seed ?? randomSeed()
      const taken = new Set(state.squads.map((s) => `${s.hex.q},${s.hex.r}`))
      const hex = spawnHexes(state.arena).find((h) => !taken.has(`${h.q},${h.r}`)) ?? { q: 0, r: 0 }
      const { squad, units } = generateSquad({ seed, difficulty: cmd.difficulty, size: cmd.size, hex })
      if (state.squads.some((s) => s.id === squad.id)) squad.id += uid().slice(0, 3)
      for (const u of units) { u.squadId = squad.id; state.units[u.id] = u }
      state.squads.push(squad)
      addLog(state, `Escuadrón NPC generado: ${squad.name} (${cmd.difficulty}).`, 'info', true)
      break
    }
    case 'squad.create': {
      const spawns = spawnHexes(state.arena)
      const sq: Squad = {
        id: `s-${uid()}`, name: cmd.name, kind: 'jugadores', color: cmd.color ?? '#e6c86e', sigil: cmd.sigil ?? '☀',
        memberIds: [], hex: spawns[state.squads.length % Math.max(1, spawns.length)] ?? { q: 0, r: 0 }, visible: true, status: 'activo',
        chemistry: { pool: 0, earned: 0 }, bonds: {}, crystals: [], representative: cmd.representative ? { name: cmd.representative, mod: 0 } : null,
      }
      state.squads.push(sq)
      state.reps[sq.id] = emptyRep()
      break
    }
    case 'squad.update': {
      const sq = squadOf(state, cmd.squadId)
      if (!sq) return fail('Escuadrón no encontrado')
      Object.assign(sq, cmd.patch)
      if (sq.kind === 'jugadores' && !state.reps[sq.id]) state.reps[sq.id] = emptyRep()
      break
    }
    case 'squad.remove': {
      const sq = squadOf(state, cmd.squadId)
      if (!sq) return fail('Escuadrón no encontrado')
      for (const id of sq.memberIds) delete state.units[id]
      state.squads = state.squads.filter((s) => s.id !== sq.id)
      delete state.reps[sq.id]
      break
    }
    case 'unit.create': {
      const sq = squadOf(state, cmd.squadId)
      if (!sq) return fail('Escuadrón no encontrado')
      const cls = classById(cmd.classId)
      if (!cls || !raceById(cmd.raceId) || !cls.allowedRaces.includes(cmd.raceId)) return fail('Esa combinación de raza y clase no está permitida')
      const u = generateReclamado(makeRng(randomSeed()), { raceId: cmd.raceId, classId: cmd.classId, level: cmd.level ?? 1, name: cmd.name?.trim() || undefined, squadId: sq.id, difficulty: 'normal' })
      if (cmd.attributes) {
        if (!ATTRS.every((a) => Number.isInteger(cmd.attributes![a]) && cmd.attributes![a] >= 3 && cmd.attributes![a] <= 18)) return fail('Los atributos deben estar entre 3 y 18')
        u.attributes = { ...cmd.attributes }
      }
      if (cmd.talents) {
        const err = validateTalents(cmd.raceId, cmd.classId, cmd.talents)
        if (err) return fail(err)
        u.talents = [...cmd.talents]
      }
      if (cmd.kit) {
        const kit = cmd.kit.filter((id) => { const it = itemById(id); return it && canUse(it, cmd.classId) }).slice(0, 20)
        u.gear = kit
        u.equipped = {}
        for (const id of kit) {
          const it = itemById(id)!
          if (it.slot === 'arma' && !u.equipped.weapon) u.equipped.weapon = id
          if (it.slot === 'armadura' && !u.equipped.armor) u.equipped.armor = id
          if (it.slot === 'escudo' && !u.equipped.offhand) u.equipped.offhand = id
          if (it.slot === 'accesorio' && !u.equipped.accessory) u.equipped.accessory = id
        }
      }
      if (cmd.spells) u.spells = cmd.spells.filter((id) => SPELLS.some((sp) => sp.id === id)).slice(0, 8)
      if (cmd.crime !== undefined) u.crime = cmd.crime.slice(0, 2000)
      if (cmd.background !== undefined) u.background = cmd.background.slice(0, 4000)
      u.portrait = safeUrl(cmd.portrait)
      u.pv = 0
      u.pvMax = 0
      recalcUnit(u)
      u.pv = u.pvMax
      if (u.manaMax !== null) u.mana = u.manaMax
      state.units[u.id] = u
      sq.memberIds.push(u.id)
      addLog(state, `${u.name} se une a ${sq.name}.`, 'info')
      break
    }
    case 'unit.hp': {
      if (!state.units[cmd.unitId]) return fail('Unidad no encontrada')
      applyHp(state, fx, cmd.unitId, cmd.delta, { crit: cmd.crit })
      break
    }
    case 'unit.mana': {
      const u = state.units[cmd.unitId]
      if (!u || u.mana === null || u.manaMax === null) return fail('Sin maná')
      u.mana = clamp(u.mana + cmd.delta, 0, u.manaMax)
      break
    }
    case 'unit.condition': {
      const u = state.units[cmd.unitId]
      if (!u) return fail('Unidad no encontrada')
      if (['incapacitado', 'estable', 'muerto'].includes(cmd.condition)) return fail('Ese estado lo gestiona el motor: usa Estabilizar, Muere o Revivir')
      if (cmd.on) addCondition(u, cmd.condition, cmd.rounds)
      else removeCondition(u, cmd.condition)
      break
    }
    case 'unit.life': {
      const u = state.units[cmd.unitId]
      if (!u) return fail('Unidad no encontrada')
      if (cmd.state === 'estable') {
        if (!u.conditions.includes('incapacitado')) return fail(`${u.name} no está incapacitado`)
        addCondition(u, 'estable')
        addLog(state, `${u.name} queda estable.`, 'heal')
      } else if (cmd.state === 'muerto') die(state, fx, u)
      else {
        if (!isDead(u) && u.pv > 0) return fail(`${u.name} no necesita revivir`)
        removeCondition(u, 'muerto')
        applyHp(state, fx, u.id, 1, { revive: true, quiet: true })
        fx.push(banner(state, `✚ ${u.name} vuelve`, 'Regresa con 1 PV.', 'savia'))
        addLog(state, `${u.name} vuelve a la vida con 1 PV.`, 'heal')
      }
      break
    }
    case 'xp.award': {
      const amount = Math.round(cmd.amount)
      if (!amount) return fail('Indica cuántos PE')
      const units = cmd.unitIds.map((id) => state.units[id]).filter((u) => u && u.kind === 'reclamado' && !isDead(u))
      if (!units.length) return fail('Elige al menos un Reclamado vivo')
      for (const u of units) gainXp(state, fx, u, amount)
      addLog(state, `${amount > 0 ? '+' : ''}${amount} PE para ${units.map((u) => u.name).join(', ')}${cmd.reason ? ` (${cmd.reason})` : ''}.`, 'event')
      break
    }
    case 'unit.update': {
      const u = state.units[cmd.unitId]
      if (!u) return fail('Unidad no encontrada')
      const patch = { ...cmd.patch }
      if ('portrait' in patch) patch.portrait = safeUrl(patch.portrait)
      Object.assign(u, patch)
      if (cmd.patch.level !== undefined || cmd.patch.attributes || cmd.patch.talents) recalcUnit(u)
      break
    }
    case 'unit.give': {
      const u = state.units[cmd.unitId]
      const it = itemById(cmd.itemId)
      if (!u || !it) return fail('Unidad u objeto no encontrado')
      u.gear.push(it.id)
      addLog(state, `${u.name} obtiene ${it.name}.`, 'info')
      break
    }
    case 'unit.drop': {
      const u = state.units[cmd.unitId]
      if (!u) return fail('Unidad no encontrada')
      const i = u.gear.indexOf(cmd.itemId)
      if (i >= 0) u.gear.splice(i, 1)
      for (const k of Object.keys(u.equipped) as (keyof Unit['equipped'])[]) if (u.equipped[k] === cmd.itemId && !u.gear.includes(cmd.itemId)) delete u.equipped[k]
      recalcUnit(u)
      break
    }
    case 'unit.equip': {
      const u = state.units[cmd.unitId]
      const it = itemById(cmd.itemId)
      if (!u || !it || !u.gear.includes(it.id)) return fail('El objeto no está en su inventario')
      const slot = it.slot === 'arma' ? 'weapon' : it.slot === 'armadura' ? 'armor' : it.slot === 'escudo' ? 'offhand' : it.slot === 'accesorio' ? 'accessory' : null
      if (!slot) return fail('Ese objeto no se equipa')
      u.equipped[slot] = u.equipped[slot] === it.id ? undefined : it.id
      recalcUnit(u)
      break
    }
    case 'unit.remove': {
      const u = state.units[cmd.unitId]
      if (!u) return fail('Unidad no encontrada')
      for (const s of state.squads) s.memberIds = s.memberIds.filter((id) => id !== u.id)
      if (state.combat) state.combat.order = state.combat.order.filter((id) => id !== u.id)
      for (const [t, c] of Object.entries(state.claims)) if (c.unitId === u.id) delete state.claims[t]
      delete state.units[u.id]
      break
    }
    case 'roll': {
      const actor = cmd.actorId ? state.units[cmd.actorId] : undefined
      const sq = actor?.squadId ? squadOf(state, actor.squadId) : undefined
      const pending = /(^|[^\d])1?d20/i.test(cmd.formula) ? sq?.pending : undefined
      const r = roll(cmd.formula, { mode: cmd.mode, label: cmd.label, actor: actor?.name, target: cmd.target, forceD20: pending?.forceD20, floorD20: pending?.floorD20 })
      if (!r) return fail('Fórmula inválida. Ejemplos: 1d20+3, 2d6+1')
      if (pending && sq) clearD20Pending(sq)
      state.rolls.unshift(r)
      if (state.rolls.length > 30) state.rolls.length = 30
      fx.push({ t: 'roll', roll: r })
      addLog(state, `${r.actor ? r.actor + ': ' : ''}${r.label} → ${r.total}${r.outcome === 'critico' ? ' ¡CRÍTICO!' : r.outcome === 'pifia' ? ' (pifia)' : ''}`, 'info')
      break
    }
    case 'chem.gain': {
      const sq = squadOf(state, cmd.squadId)
      if (!sq) return fail('Escuadrón no encontrado')
      const beforeLvl = syncLevel(sq.chemistry.earned).level
      sq.chemistry.pool = Math.max(0, sq.chemistry.pool + cmd.amount)
      if (cmd.amount > 0) sq.chemistry.earned += cmd.amount
      if (cmd.reason === 'Abandono') {
        // Pierde un nivel de Sintonía.
        const lvl = syncLevel(sq.chemistry.earned).level
        sq.chemistry.earned = SYNC_LEVELS[Math.max(0, lvl - 1)].at
      }
      if (cmd.pair) {
        const k = [...cmd.pair].sort().join('|')
        sq.bonds[k] = (sq.bonds[k] ?? 0) + 1
      }
      const afterLvl = syncLevel(sq.chemistry.earned)
      addLog(state, `${sq.name}: ${cmd.amount > 0 ? '+' : ''}${cmd.amount} Química (${cmd.reason}).`, 'chem')
      if (afterLvl.level > beforeLvl) fx.push(banner(state, `${sq.name}: ${afterLvl.name}`, `Sintonía ${afterLvl.level}. ${afterLvl.desc}`, 'savia'))
      break
    }
    case 'chem.spend': {
      const sq = squadOf(state, cmd.squadId)
      const feat = FEATS.find((f) => f.id === cmd.featId)
      if (!sq || !feat) return fail('Escuadrón o proeza no encontrada')
      const lvl = syncLevel(sq.chemistry.earned).level
      if (lvl < feat.minSync) return fail(`Requiere Sintonía ${feat.minSync}`)
      let cost = feat.cost
      if (feat.id === 'evento-especial') {
        if (!cmd.verdict) return fail('El Evento Especial necesita veredicto del DM')
        if (cmd.verdict === 'insuficiente') {
          fx.push(banner(state, 'El momento no llega', 'Evento Especial insuficiente: no se gasta Química.', 'azur'))
          break
        }
        if (cmd.verdict === 'bueno') cost = Math.ceil(cost / 2)
      }
      if (sq.chemistry.pool < cost) return fail(`Faltan ${cost - sq.chemistry.pool} de Química`)
      // Efectos automáticos de cada proeza (validar antes de cobrar).
      const actorU = cmd.actorId ? state.units[cmd.actorId] : undefined
      const partner = cmd.partnerId ? state.units[cmd.partnerId] : undefined
      const foe = cmd.targetId ? state.units[cmd.targetId] : undefined
      const inCombat = (u?: Unit) => !!u && !!state.combat?.order.includes(u.id)
      let extraText = ''
      if (feat.id === 'escudo-humano') {
        if (!actorU || !partner || actorU.id === partner.id) return fail('Elige quién protege y a qué aliado')
        if (actorU.pv <= 0) return fail(`${actorU.name} no puede proteger a nadie a 0 PV`)
        sq.pending = { ...sq.pending, guard: { protector: actorU.id, ward: partner.id } }
        extraText = `${actorU.name} recibirá el próximo ataque dirigido a ${partner.name}`
      } else if (feat.id === 'relevo') {
        const c = state.combat
        if (!c || !inCombat(actorU) || !inCombat(partner) || actorU!.id === partner!.id) return fail('Relevo: elige dos Reclamados que estén en el combate')
        const ia = c.order.indexOf(actorU!.id)
        const ib = c.order.indexOf(partner!.id)
        ;[c.order[ia], c.order[ib]] = [c.order[ib], c.order[ia]]
        const ra = rowOf(actorU!)
        actorU!.row = rowOf(partner!)
        partner!.row = ra
        extraText = `${actorU!.name} y ${partner!.name} intercambian turno y posición`
      } else if (feat.id === 'combo') {
        if (!actorU || !partner || actorU.id === partner.id || !foe) return fail('Combo: elige a los dos Reclamados y al enemigo')
        if (!state.combat || !inCombat(foe)) return fail('El Combo es una acción de combate')
        const bond = sq.bonds[[actorU.id, partner.id].sort().join('|')] ?? 0
        if (bond < 1) return fail(`${actorU.name} y ${partner.name} necesitan Vínculo 1 o más`)
      } else if (feat.id === 'ultimo-aliento') {
        if (!partner || !partner.conditions.includes('incapacitado') || isDead(partner)) return fail('Último aliento: elige un aliado incapacitado (no muerto)')
      }
      sq.chemistry.pool -= cost
      if (feat.id === 'golpe-asegurado') sq.pending = { ...sq.pending, forceD20: 20 }
      if (feat.id === 'tirada-firme') sq.pending = { ...sq.pending, floorD20: 10 }
      if (feat.id === 'respaldo' || (feat.id === 'evento-especial' && cmd.verdict === 'bueno')) sq.pending = { ...sq.pending, mode: 'ventaja' }
      if (feat.id === 'evento-especial' && cmd.verdict === 'epico') { sq.chemistry.pool += 1; sq.chemistry.earned += 1 }
      if (feat.id === 'formacion') {
        const members = sq.memberIds.map((id) => state.units[id]).filter((u) => u && u.pv > 0 && (!state.combat || inCombat(u)))
        for (const u of members) addCondition(u, 'formación', 1)
        extraText = 'Ventaja y +2 DEF para todo el escuadrón durante un asalto'
      }
      if (feat.id === 'ultimo-aliento' && partner) {
        const r = roll(`1d4+${partner.level}`, { label: 'Último aliento', actor: partner.name })!
        pushRoll(state, fx, r)
        applyHp(state, fx, partner.id, r.total, { delay: 1300, quiet: true })
        if (state.combat && inCombat(partner)) {
          const c = state.combat
          c.order.splice(c.order.indexOf(partner.id), 1)
          insertIntoOrder(state, [partner.id], c.order[c.turn])
        }
        extraText = `${partner.name} se levanta con ${partner.pv} PV y actúa a continuación`
      }
      if (feat.id === 'combo' && actorU && partner && foe) stateDelay = resolveCombo(state, fx, actorU, partner, foe)
      const actor = unitName(state, cmd.actorId)
      fx.push({ t: 'feat', squadId: sq.id, featId: feat.id, actor })
      const verdictTxt = cmd.verdict === 'epico' ? ' · Veredicto ÉPICO' : cmd.verdict === 'bueno' ? ' · Veredicto bueno: con ventaja' : ''
      // El destello de proeza ya ocupa la pantalla; el banner solo aparece para comunicar el veredicto del DM.
      if (verdictTxt) fx.push(banner(state, `${feat.icon} ${feat.name}`, `${actor ? actor + ' · ' : ''}${sq.name}${verdictTxt}`, 'savia'))
      if (extraText) fx.push({ t: 'outcome', actorId: cmd.actorId ?? cmd.partnerId ?? '', text: `${feat.icon} ${extraText}`, tone: 'exito', delay: 1400 })
      addLog(state, `${sq.name} gasta ${cost} Química: ${feat.name}${actor ? ` (${actor})` : ''}.${extraText ? ` ${extraText}.` : ''}`, 'chem')
      break
    }
    case 'rep.audience': {
      const sq = squadOf(state, cmd.squadId)
      const rep = state.reps[cmd.squadId]
      const mage = MAGES.find((m) => m.id === cmd.mageId)
      if (!sq || !rep || !mage) return fail('Datos de audiencia inválidos')
      if (rep.audiences <= 0) return fail('Sin audiencias hoy')
      const guild = GUILDS.find((g) => g.id === mage.guild)!
      const tier = repTier(rep.rep[mage.guild])
      if (tier.name === 'Hostil' || tier.name === 'Enemigo') { if (cmd.approach !== 'tributo') return fail(`${guild.name} no te recibe sin tributo`) }
      const mod = (sq.representative?.mod ?? 0) + (mage.likes.includes(cmd.approach) ? 3 : 0) - (mage.dislikes.includes(cmd.approach) ? 3 : 0)
      const mode: RollMode = tier.name === 'Recelo' ? 'desventaja' : 'normal'
      rep.audiences -= 1
      const ap = APPROACHES[cmd.approach]
      if (cmd.approach === 'tributo') {
        changeRep(rep, mage.guild, 4)
        rep.favors[mage.guild] += 1
        addLog(state, `${sq.representative?.name ?? 'El representante'} ofrece tributo a ${mage.name}: +1 ${guild.currency}.`, 'guild')
        fx.push(banner(state, `${ap.icon} Tributo aceptado`, `${mage.name} · ${guild.name}`, 'oro'))
        break
      }
      const r = roll(`1d20${mod >= 0 ? '+' : ''}${mod}`, { mode, label: `${ap.name} a ${mage.name}`, actor: sq.representative?.name, target: mage.difficulty })!
      state.rolls.unshift(r)
      fx.push({ t: 'roll', roll: r })
      let text: string
      if (r.natural === 20 || r.total >= mage.difficulty + 5) {
        rep.favors[mage.guild] += 3
        changeRep(rep, mage.guild, 12)
        text = r.natural === 20 ? `¡${mage.name} queda impresionado y ofrece una misión personal!` : `Gran éxito: +3 ${guild.currency} y una pista.`
      } else if (r.total >= mage.difficulty) {
        rep.favors[mage.guild] += 2
        changeRep(rep, mage.guild, 8)
        text = `Éxito: +2 ${guild.currency}.`
      } else {
        const penalty = r.natural === 1 ? -12 : cmd.approach === 'intimidar' ? -10 : cmd.approach === 'prometer' ? -5 : -3
        changeRep(rep, mage.guild, penalty)
        if (cmd.approach === 'negociar') rep.favors[mage.guild] += 1
        text = `Fallo: ${ap.risk}`
      }
      if (cmd.approach === 'prometer' && r.total >= mage.difficulty) rep.debts.push(`Promesa a ${mage.name} (${guild.name})`)
      if (mage.guild === 'morado' && r.total >= mage.difficulty) rep.macula += 1
      addLog(state, `Audiencia · ${mage.name} (${ap.name}): ${r.total} vs ${mage.difficulty}. ${text}`, 'guild')
      fx.push(banner(state, `${guild.sigil} ${mage.name}`, text, mage.guild === 'morado' ? 'brecha' : r.total >= mage.difficulty ? 'savia' : 'sangre'))
      break
    }
    case 'rep.adjust': {
      const rep = state.reps[cmd.squadId]
      if (!rep) return fail('Ese escuadrón no tiene representante')
      if (cmd.guild && cmd.rep) changeRep(rep, cmd.guild, cmd.rep)
      if (cmd.guild && cmd.favors) rep.favors[cmd.guild] = Math.max(0, rep.favors[cmd.guild] + cmd.favors)
      if (cmd.macula) rep.macula = Math.max(0, rep.macula + cmd.macula)
      if (cmd.audiences) rep.audiences = Math.max(0, rep.audiences + cmd.audiences)
      break
    }
    case 'rep.boon': {
      const rep = state.reps[cmd.squadId]
      const sq = squadOf(state, cmd.squadId)
      const boon = BOONS.find((b) => b.id === cmd.boonId)
      if (!rep || !sq || !boon) return fail('Ventaja no disponible')
      if (rep.rep[boon.guild] < boon.minRep) return fail(`Requiere reputación ${boon.minRep}`)
      const tier = repTier(rep.rep[boon.guild]).name
      let cost = boon.cost
      if (tier === 'Enemigo') cost *= 2
      else if (tier === 'Cordial' || tier === 'Aliado' || tier === 'Devoto') cost = Math.max(1, cost - 1)
      if (boon.guild === 'morado' && rep.macula >= 3) cost = Math.max(1, cost - 1)
      if (rep.favors[boon.guild] < cost) return fail(`Faltan ${cost - rep.favors[boon.guild]} favores`)
      rep.favors[boon.guild] -= cost
      if (boon.macula) rep.macula += boon.macula
      const guild = GUILDS.find((g) => g.id === boon.guild)!
      fx.push(banner(state, `${guild.sigil} ${boon.name}`, `${guild.name} concede a ${sq.name}: ${boon.effect}`, boon.guild === 'morado' ? 'brecha' : 'oro'))
      addLog(state, `${sq.name} obtiene «${boon.name}» del ${guild.name} (${cost} ${guild.currency}).`, 'guild')
      break
    }
    case 'rep.mission': {
      const rep = state.reps[cmd.squadId]
      const m = MISSIONS.find((x) => x.id === cmd.missionId)
      if (!rep || !m) return fail('Misión no encontrada')
      rep.missions = rep.missions.filter((x) => x.id !== m.id)
      if (cmd.status !== 'quitar') rep.missions.push({ id: m.id, status: cmd.status })
      if (cmd.status === 'cumplida') {
        changeRep(rep, m.guild, 10 * m.tier)
        if (m.rewardKind === 'aliado') rep.allies.push(m.reward)
        fx.push(banner(state, `Misión cumplida: ${m.title}`, m.reward, 'savia'))
      }
      if (cmd.status === 'fallida') changeRep(rep, m.guild, -10 * m.tier)
      addLog(state, `Misión «${m.title}»: ${cmd.status}.`, 'guild')
      break
    }
    case 'dungeon.generate': {
      const seed = cmd.seed ?? randomSeed()
      const players = state.squads.find((s) => s.kind === 'jugadores')?.memberIds.length ?? 4
      let d
      try { d = generateDungeon({ seed, theme: cmd.theme, crystalId: cmd.crystalId, difficulty: cmd.difficulty, size: cmd.size, players }) }
      catch (e) { return fail((e as Error).message) }
      if (state.dungeons.some((x) => x.id === d.id)) d.id += `-${uid().slice(0, 3)}`
      state.dungeons.push(d)
      const entrance = entranceCells(state.arena).find((c) => !c.dungeonId)
      if (entrance) { entrance.dungeonId = d.id; entrance.label = d.name }
      state.crystals[cmd.crystalId] = { ...state.crystals[cmd.crystalId], dungeonId: d.id }
      addLog(state, `Catacumba generada: ${d.name} (semilla ${seed}).`, 'info', true)
      break
    }
    case 'dungeon.remove': {
      state.dungeons = state.dungeons.filter((d) => d.id !== cmd.dungeonId)
      for (const c of state.arena.cells) if (c.dungeonId === cmd.dungeonId) { c.dungeonId = undefined; c.label = 'Catacumba' }
      break
    }
    case 'dungeon.enter': {
      const d = state.dungeons.find((x) => x.id === cmd.dungeonId)
      const sq = squadOf(state, cmd.squadId)
      if (!d || !sq) return fail('Catacumba o escuadrón no encontrado')
      d.partySquadId = sq.id
      d.partyRoomId = d.rooms[0].id
      d.rooms[0].revealed.room = true
      state.scene = { ...state.scene, id: 'dungeon', dungeonId: d.id }
      fx.push(banner(state, d.name, `${sq.name} desciende a la catacumba.`, 'brecha'))
      addLog(state, `${sq.name} entra en ${d.name}.`, 'event')
      break
    }
    case 'dungeon.move': {
      const d = state.dungeons.find((x) => x.id === cmd.dungeonId)
      const room = d?.rooms.find((r) => r.id === cmd.roomId)
      if (!d || !room) return fail('Sala no encontrada')
      const door = d.doors.find((x) => (x.a === d.partyRoomId && x.b === room.id) || (x.b === d.partyRoomId && x.a === room.id))
      if (door) door.open = true
      d.partyRoomId = room.id
      const first = !room.revealed.room
      room.revealed.room = true
      if (first) {
        const kindName = { trampa: '⏳ ¡Sala trampa!', jefe: '👑 Sala del jefe', 'puzzle-legendario': '✶ Cámara del enigma', mercader: '⚖ Un mercader', cristal: '💎 El relicario' } as Record<string, string>
        if (kindName[room.kind]) fx.push(banner(state, kindName[room.kind], room.name, room.kind === 'trampa' || room.kind === 'jefe' ? 'sangre' : 'oro'))
      }
      break
    }
    case 'dungeon.reveal': {
      const room = state.dungeons.find((x) => x.id === cmd.dungeonId)?.rooms.find((r) => r.id === cmd.roomId)
      if (!room) return fail('Sala no encontrada')
      room.revealed[cmd.layer] = cmd.value ?? true
      if (cmd.layer !== 'room' && (cmd.value ?? true)) {
        const txt = cmd.layer === 'oculto' ? room.layers.oculto?.text : cmd.layer === 'arcano' ? room.layers.arcano?.text : room.layers.secreto
        if (txt) fx.push(banner(state, cmd.layer === 'secreto' ? '◌ Secreto descubierto' : cmd.layer === 'arcano' ? '✦ Revelación arcana' : '👁 Descubrimiento', txt, 'azur'))
        if (cmd.layer === 'oculto') room.loot.forEach((l) => (l.hidden = false))
      }
      break
    }
    case 'dungeon.door': {
      const d = state.dungeons.find((x) => x.id === cmd.dungeonId)
      const door = d?.doors.find((x) => (x.a === cmd.a && x.b === cmd.b) || (x.a === cmd.b && x.b === cmd.a))
      if (!door) return fail('Puerta no encontrada')
      door.open = cmd.open
      if (cmd.open && door.lock === 'secreta') { door.lock = 'abierta' as LockKind }
      break
    }
    case 'dungeon.clear': {
      const room = state.dungeons.find((x) => x.id === cmd.dungeonId)?.rooms.find((r) => r.id === cmd.roomId)
      if (!room) return fail('Sala no encontrada')
      room.cleared = cmd.value ?? true
      break
    }
    case 'dungeon.loot': {
      const room = state.dungeons.find((x) => x.id === cmd.dungeonId)?.rooms.find((r) => r.id === cmd.roomId)
      const u = state.units[cmd.unitId]
      const l = room?.loot[cmd.index]
      if (!room || !u || !l || l.taken) return fail('Botín no disponible')
      l.taken = true
      u.gear.push(l.itemId)
      const it = itemById(l.itemId)
      fx.push(banner(state, `${u.name} obtiene ${it?.name}`, it ? `${it.tier.toUpperCase()} · ${it.effect ?? it.properties.join(', ')}` : undefined, it?.tier === 'legendario' || it?.tier === 'epico' ? 'brecha' : 'oro'))
      addLog(state, `${u.name} toma ${it?.name}.`, 'info')
      break
    }
    case 'combat.start': {
      if (state.combat) return fail('Ya hay un combate en curso: termínalo o añade participantes con «Unir al combate»')
      const ids = cmd.unitIds.filter((id) => state.units[id] && !isDead(state.units[id]))
      for (const s of cmd.spawn ?? []) ids.push(...spawnMonsters(state, s.monsterId, s.count))
      if (!ids.length) return fail('Sin participantes')
      const inDungeon = state.scene.id === 'dungeon'
      const d = state.scene.dungeonId ? state.dungeons.find((x) => x.id === state.scene.dungeonId) : undefined
      // Lugar: la zona del primer escuadrón que pelea (o la catacumba).
      const sq = state.squads.find((s) => ids.some((id) => state.units[id]?.squadId === s.id))
      const cell = sq ? state.arena.cells.find((c) => c.q === sq.hex.q && c.r === sq.hex.r) : undefined
      const biome = cmd.biome === 'catacumba' ? undefined : cmd.biome ?? (inDungeon ? undefined : cell?.biome)
      state.combat = {
        id: uid(), round: 1, turn: -1, order: [], label: cmd.label ?? 'Combate', init: {}, moved: {},
        dungeonId: inDungeon ? d?.id : undefined, roomId: inDungeon ? d?.partyRoomId ?? undefined : undefined,
        biome, hex: cmd.biome === 'catacumba' || inDungeon ? undefined : sq?.hex,
      }
      for (const id of ids) {
        const u = state.units[id]
        resetCombatFlags(u)
        u.row = cmd.rows?.[id] ?? defaultRow(u)
      }
      rollInitiative(state, ids)
      state.combat.order = sortByInit(state, ids)
      state.scene.id = 'combate'
      fx.push(banner(state, '⚔ ¡Combate!', [cmd.label, biome ? `Terreno: ${biomeById(biome).name}` : inDungeon ? 'En la catacumba' : ''].filter(Boolean).join(' · ') || undefined, 'sangre'))
      addLog(state, `Comienza el combate: ${cmd.label ?? ''}`, 'event')
      advanceTurn(state, fx)
      break
    }
    case 'combat.spawn': {
      if (!state.combat) return fail('No hay combate activo')
      const ids = spawnMonsters(state, cmd.monsterId, cmd.count)
      for (const id of ids) state.units[id].row = defaultRow(state.units[id])
      rollInitiative(state, ids)
      insertIntoOrder(state, ids)
      addLog(state, `Llegan refuerzos: ${ids.map((id) => state.units[id].name).join(', ')}.`, 'event')
      break
    }
    case 'combat.join': {
      const c = state.combat
      if (!c) return fail('No hay combate activo')
      const ids = cmd.unitIds.filter((id) => state.units[id] && !c.order.includes(id) && !isDead(state.units[id]))
      if (!ids.length) return fail('Nadie nuevo que unir (ya están en el combate o han muerto)')
      for (const id of ids) { resetCombatFlags(state.units[id]); state.units[id].row = defaultRow(state.units[id]) }
      rollInitiative(state, ids)
      insertIntoOrder(state, ids)
      fx.push(banner(state, `${ids.map((id) => state.units[id].name).join(', ')} se ${ids.length > 1 ? 'unen' : 'une'} al combate`, undefined, 'oro'))
      break
    }
    case 'combat.leave': {
      const c = state.combat
      const u = state.units[cmd.unitId]
      if (!c || !u) return fail('No hay combate activo')
      const idx = c.order.indexOf(u.id)
      if (idx < 0) return fail(`${u.name} no está en el combate`)
      const wasActive = idx === c.turn
      c.order.splice(idx, 1)
      delete state.intents[u.id]
      if (idx < c.turn) c.turn -= 1
      addLog(state, `${u.name} sale del combate.`, 'info')
      if (u.kind === 'monstruo') delete state.units[u.id]
      else resetCombatFlags(u)
      if (!c.order.length) { c.turn = 0; break }
      if (wasActive) { c.turn -= 1; advanceTurn(state, fx) }
      break
    }
    case 'combat.order': {
      const c = state.combat
      if (!c) return fail('No hay combate activo')
      if (cmd.order.length !== c.order.length || !cmd.order.every((id) => c.order.includes(id))) return fail('El nuevo orden no coincide con los participantes')
      const active = c.order[c.turn]
      c.order = [...cmd.order]
      c.turn = c.order.indexOf(active)
      break
    }
    case 'combat.turn': {
      const c = state.combat
      if (!c) return fail('No hay combate activo')
      const idx = c.order.indexOf(cmd.unitId)
      if (idx < 0) return fail('No está en el combate')
      c.turn = idx
      addLog(state, `El DM da el turno a ${state.units[cmd.unitId]?.name}.`, 'info')
      break
    }
    case 'combat.row': {
      const c = state.combat
      const u = state.units[cmd.unitId]
      if (!c || !u || !c.order.includes(u.id)) return fail('Solo se cambia de fila durante un combate')
      if (rowOf(u) === cmd.row) break
      if (ctx.role === 'player') {
        if (!state.settings.freeActions && c.order[c.turn] !== u.id) return fail('Solo puedes moverte en tu turno')
        if (c.moved?.[u.id] === c.round) return fail('Ya cambiaste de fila este asalto')
        if (u.conditions.includes('enraizado')) return fail('Estás enraizado: no puedes moverte')
        if (u.pv <= 0) return fail('Estás incapacitado')
      }
      u.row = cmd.row
      ;(c.moved ??= {})[u.id] = c.round
      addLog(state, `${u.name} pasa a la ${cmd.row}.`, 'info')
      break
    }
    case 'combat.next': {
      const c = state.combat
      if (!c || !c.order.length) return fail('No hay combate activo')
      advanceTurn(state, fx)
      break
    }
    case 'combat.end': {
      const c = state.combat
      if (!c) return fail('No hay combate activo')
      if (cmd.outcome === 'victoria') {
        // Botín de las criaturas derrotadas según su tabla.
        const rng = makeRng(randomSeed())
        for (const id of c.order) {
          const u = state.units[id]
          const m = u?.monsterId ? monsterById(u.monsterId) : undefined
          if (!u || !m || u.pv > 0 || u.summonedBy) continue
          for (const l of m.loot) if (rng.chance(l.chance)) {
            const pool = ITEMS.filter((i) => i.tier === l.tier && i.slot !== 'herramienta')
            if (pool.length) state.spoils.push({ itemId: rng.pick(pool).id, from: u.name })
          }
        }
        if (state.spoils.length) addLog(state, `Botín por repartir: ${state.spoils.map((x) => itemById(x.itemId)?.name).join(', ')}.`, 'info')
      }
      for (const id of c.order) {
        const u = state.units[id]
        if (!u) continue
        if (u.kind === 'monstruo') { delete state.units[id]; continue }
        resetCombatFlags(u)
        // Regeneración vívida: se cura al terminar cada combate.
        if (u.talents.includes('regeneracion-vivida') && u.pv > 0 && u.pv < u.pvMax) {
          const r = roll('1d5', { label: 'Regeneración vívida', actor: u.name })!
          applyHp(state, fx, u.id, r.total)
        }
        if (u.conditions.includes('incapacitado') && !u.conditions.includes('estable')) addLog(state, `⚠ ${u.name} sigue incapacitado (${u.dying ?? DEATH_ROUNDS} asaltos). Fuera de combate la cuenta se detiene: estabilízalo o cúralo.`, 'dmg')
      }
      for (const id of c.order) delete state.intents[id]
      if (c.dungeonId && c.roomId) {
        const room = state.dungeons.find((d) => d.id === c.dungeonId)?.rooms.find((r) => r.id === c.roomId)
        if (room && cmd.outcome === 'victoria') room.cleared = true
      }
      state.combat = null
      if (cmd.outcome) {
        state.scene = { ...state.scene, id: 'resultado', outcome: { kind: cmd.outcome, title: cmd.outcome === 'victoria' ? 'Victoria' : 'Derrota', sub: c.label } }
      } else state.scene.id = c.dungeonId ? 'dungeon' : 'arena'
      addLog(state, `Fin del combate${cmd.outcome ? `: ${cmd.outcome}` : ''}.`, 'event')
      break
    }
    case 'crystal.set': {
      const c = state.crystals[cmd.crystalId]
      const def = CRYSTALS.find((x) => x.id === cmd.crystalId)
      if (!c || !def) return fail('Cristal no encontrado')
      for (const s of state.squads) s.crystals = s.crystals.filter((x) => x !== cmd.crystalId)
      if (cmd.holder !== undefined) c.holder = cmd.holder ?? undefined
      if (cmd.atAltar !== undefined) c.atAltar = cmd.atAltar
      if (c.holder) {
        const sq = squadOf(state, c.holder)
        sq?.crystals.push(cmd.crystalId)
        if (sq && cmd.holder) fx.push(banner(state, `💎 ${def.name}`, `${sq.name} reclama el cristal. Toda la sede lo sabe.`, 'brecha'))
      }
      if (c.atAltar) fx.push(banner(state, `💎 ${def.name} en el Altar`, 'El sello responde.', 'oro'))
      break
    }
    case 'event.trigger': {
      const ev = cmd.eventId ? ARENA_EVENTS.find((e) => e.id === cmd.eventId) : makeRng(randomSeed()).weighted(ARENA_EVENTS.map((e) => [e, e.weight] as const))
      if (!ev) return fail('Evento no encontrado')
      state.scene = { ...state.scene, id: 'evento', eventId: ev.id }
      fx.push(banner(state, `${ev.icon} ${ev.name}`, ev.text, ev.kind === 'brecha' ? 'brecha' : ev.kind === 'suministro' ? 'savia' : 'sangre'))
      addLog(state, `Evento: ${ev.name}.`, 'event')
      break
    }
    case 'log.note': addLog(state, cmd.text, 'info', cmd.secret); break
    case 'claim.release': {
      for (const [t, c] of Object.entries(state.claims)) if (c.unitId === cmd.unitId) delete state.claims[t]
      const u = state.units[cmd.unitId]
      if (u) u.player = undefined
      break
    }
    case 'game.new': {
      const fresh = createGame({ campaign: cmd.campaign, venueId: cmd.venueId, seed: cmd.seed, demo: cmd.demo })
      for (const k of Object.keys(state) as (keyof GameState)[]) delete (state as unknown as Record<string, unknown>)[k]
      Object.assign(state, fresh)
      break
    }
    case 'intent.set': {
      const actor = state.units[cmd.intent.actorId]
      if (!actor) return fail('Personaje no encontrado')
      const prev = state.intents[actor.id]
      const kind = cmd.intent.kind ?? prev?.kind ?? 'atacar'
      // Cambiar el tipo de acción borra las elecciones del tipo anterior.
      const base: Intent = prev && prev.kind === kind ? prev : { actorId: actor.id, kind, by: ctx.role, at: Date.now(), stance: 'normal' }
      const next: Intent = { ...base, ...cmd.intent, kind, actorId: actor.id, by: ctx.role, at: Date.now() }
      if (ctx.role === 'player') { next.dc = prev?.dc; next.mode = prev?.mode } // solo el DM fija CD y ventaja
      if (next.note) next.note = next.note.slice(0, 240)
      if (next.kind === 'atacar' && !next.weaponId) next.weaponId = actor.equipped.weapon ?? 'natural'
      state.intents[actor.id] = next
      break
    }
    case 'intent.clear': delete state.intents[cmd.actorId]; break
    case 'intent.resolve': {
      const intent = state.intents[cmd.actorId]
      if (!intent) return fail('No hay acción declarada')
      const ok = canResolve(state, intent, ctx.role)
      if (!ok.ok) return fail(ok.reason)
      resolved = structuredClone(intent)
      stateDelay = resolveIntent(state, intent, fx)
      delete state.intents[cmd.actorId]
      // Avanzar el turno si era la acción del turno actual.
      const c = state.combat
      if (c && state.settings.autoAdvance && c.order[c.turn] === intent.actorId) advanceTurn(state, fx)
      break
    }
    case 'intent.suggest': {
      const actor = state.units[cmd.actorId]
      if (!actor) return fail('Unidad no encontrada')
      const sug = suggestIntent(ctxOf(state), actor.id)
      if (!sug) return fail(`No hay una acción clara para ${actor.name}: ${actor.pv <= 0 ? 'está incapacitado' : 'nadie a su alcance'}`)
      if (sug.row && state.combat) { actor.row = sug.row; (state.combat.moved ??= {})[actor.id] = state.combat.round; addLog(state, `${actor.name} pasa a la ${sug.row}.`, 'info') }
      state.intents[actor.id] = { ...sug.intent, actorId: actor.id, by: 'dm', at: Date.now(), stance: sug.intent.stance ?? 'normal', note: sug.why } as Intent
      if (!cmd.resolve) break
      const intent = state.intents[actor.id]
      const ok = canResolve(state, intent, 'dm')
      if (!ok.ok) return fail(ok.reason)
      resolved = structuredClone(intent)
      stateDelay = resolveIntent(state, intent, fx)
      delete state.intents[actor.id]
      const c = state.combat
      if (c && state.settings.autoAdvance && c.order[c.turn] === actor.id) advanceTurn(state, fx)
      break
    }
    case 'settings.set': state.settings = { ...state.settings, ...cmd.patch }; break
    case 'spoils.give': {
      const sp = state.spoils[cmd.index]
      const u = state.units[cmd.unitId]
      if (!sp || !u) return fail('Botín no disponible')
      state.spoils.splice(cmd.index, 1)
      u.gear.push(sp.itemId)
      const it = itemById(sp.itemId)
      fx.push(banner(state, `${u.name} obtiene ${it?.name}`, `Botín de ${sp.from}`, it?.tier === 'epico' || it?.tier === 'legendario' ? 'brecha' : 'oro'))
      addLog(state, `${u.name} toma ${it?.name} (botín de ${sp.from}).`, 'info')
      break
    }
    case 'spoils.discard': state.spoils.splice(cmd.index, 1); break
    default:
      return fail('Comando desconocido')
  }
  checkVictory(state, fx)
  state.version += 1
  return { fx, stateDelay, resolved }
}

/* ═════════════ Acciones: resolución ═════════════ */

function applyHp(state: GameState, fx: Fx[], unitId: string, delta: number, opts: { crit?: boolean; delay?: number; quiet?: boolean; revive?: boolean } = {}) {
  const u = state.units[unitId]
  if (!u) return 0
  if (isDead(u) && !(delta > 0 && opts.revive)) {
    if (delta > 0) addLog(state, `${u.name} está muerto: solo una resurrección lo trae de vuelta.`, 'info')
    return 0
  }
  if (delta > 0 && u.conditions.includes('podredumbre')) {
    addLog(state, `La podredumbre impide que ${u.name} se cure.`, 'dmg')
    return 0
  }
  if (delta < 0) {
    // Escudo (Carapacho acuático): absorbe primero.
    if (u.shield) {
      const absorbed = Math.min(u.shield, -delta)
      u.shield -= absorbed
      delta += absorbed
      if (!u.shield) u.shield = undefined
      addLog(state, `El escudo de ${u.name} absorbe ${absorbed}${u.shield ? ` (le quedan ${u.shield})` : ' y se rompe'}.`, 'info')
      if (delta === 0) return 0
    }
    // Escape de serpiente: golpes de más de 10.
    if (u.talents.includes('escape-serpiente') && -delta > 10 && u.pv > 0) {
      const r = roll('1d10', { label: 'Escape de serpiente', actor: u.name })!
      pushRoll(state, fx, r, opts.delay)
      const before = -delta
      if (r.total >= 9) delta = 0
      else if (r.total >= 3) delta = -r.total
      addCondition(u, 'agotado', 1)
      addLog(state, `Escape de serpiente (${r.total}): ${delta === 0 ? `${u.name} esquiva el golpe` : r.total <= 2 ? `recibe los ${before} completos` : `recibe ${-delta} en vez de ${before}`}. Pierde su próximo turno.`, 'info')
      if (delta === 0) return 0
    }
    if (u.conditions.includes('dormido')) removeCondition(u, 'dormido')
  }
  const before = u.pv
  u.pv = clamp(u.pv + delta, 0, u.pvMax)
  const real = u.pv - before
  if (real === 0 && delta !== 0 && !(opts.revive && u.pv > 0)) return 0
  if (real !== 0) fx.push({ t: 'hp', unitId: u.id, delta: real, kind: real < 0 ? 'dano' : 'cura', crit: opts.crit, delay: opts.delay })
  if (!opts.quiet && real !== 0) addLog(state, real < 0 ? `${u.name} recibe ${-real} de daño (${u.pv}/${u.pvMax}).` : `${u.name} recupera ${real} PV (${u.pv}/${u.pvMax}).`, real < 0 ? 'dmg' : 'heal')
  if (u.pv > 0) {
    removeCondition(u, 'muerto')
    removeCondition(u, 'incapacitado')
    removeCondition(u, 'estable')
    u.dying = undefined
  } else if (!u.conditions.includes('incapacitado') && !isDead(u)) {
    if (u.kind === 'monstruo' || u.summonedBy) die(state, fx, u, opts.delay)
    else {
      addCondition(u, 'incapacitado')
      u.dying = DEATH_ROUNDS
      fx.push({ ...banner(state, `${u.name} cae incapacitado`, `${DEATH_ROUNDS} asaltos para salvarlo: curarlo o estabilizarlo (Socorrer).`, 'sangre'), delay: opts.delay })
    }
  }
  return real
}

function pushRoll(state: GameState, fx: Fx[], r: RollResult, delay?: number) {
  state.rolls.unshift(r)
  if (state.rolls.length > 30) state.rolls.length = 30
  fx.push({ t: 'roll', roll: r, delay })
}

function clearD20Pending(sq: Squad) {
  if (!sq.pending) return
  const { guard } = sq.pending
  sq.pending = guard ? { guard } : undefined
}
/** Consume los pendientes de química del escuadrón (Golpe asegurado, Tirada firme, Respaldo) en este d20. */
function takePending(state: GameState, actor: Unit) {
  const sq = actor.squadId ? squadOf(state, actor.squadId) : undefined
  const p = sq?.pending
  if (sq) clearD20Pending(sq)
  return { forceD20: p?.forceD20, floorD20: p?.floorD20, pendingMode: p?.mode }
}
/** Tirada de d20 de una acción: aplica química pendiente y el modo final. */
function d20(state: GameState, actor: Unit, mod: number, opts: { label: string; target?: number; dm?: Intent['mode']; situ: RollMode }) {
  const p = takePending(state, actor)
  return roll(`1d20${mod >= 0 ? '+' : ''}${mod}`, { mode: finalMode(opts.dm, opts.situ, p.pendingMode), label: opts.label, actor: actor.name, target: opts.target, forceD20: p.forceD20, floorD20: p.floorD20 })!
}

const DMG_DELAY = 1900
const RESULT_DELAY = 3300

/** Escudo humano: si alguien protege al blanco, el golpe va a él. */
function redirectGuard(state: GameState, target: Unit): { target: Unit; text?: string } {
  for (const sq of state.squads) {
    const g = sq.pending?.guard
    if (!g || g.ward !== target.id) continue
    const protector = state.units[g.protector]
    sq.pending = { ...sq.pending, guard: undefined }
    if (!protector || protector.pv <= 0 || (state.combat && !state.combat.order.includes(protector.id))) continue
    const k = [protector.id, target.id].sort().join('|')
    sq.bonds[k] = (sq.bonds[k] ?? 0) + 1
    addLog(state, `🛡 ${protector.name} se interpone y recibe el ataque dirigido a ${target.name} (+1 Vínculo).`, 'chem')
    return { target: protector, text: `🛡 ${protector.name} se interpone` }
  }
  return { target }
}

/** Combo (Química): una tirada con el ATQ más alto +2; si impacta, suman los dos daños. */
function resolveCombo(state: GameState, fx: Fx[], a: Unit, b: Unit, foe: Unit): number {
  const ctx = ctxOf(state)
  const pa = attackProfile(a, a.equipped.weapon ?? 'natural', 'normal', ctx)
  const pb = attackProfile(b, b.equipped.weapon ?? 'natural', 'normal', ctx)
  const lead = pa.atq >= pb.atq ? a : b
  const def = effectiveDef(foe)
  const r = d20(state, lead, Math.max(pa.atq, pb.atq) + 2, { label: `Combo ${a.name.split(' ')[0]} + ${b.name.split(' ')[0]} → ${foe.name}`, target: def, situ: attackMode(ctx, lead, foe).mode })
  pushRoll(state, fx, r)
  const hit = r.natural === 20 || (r.natural !== 1 && r.total >= def)
  if (!hit) {
    fx.push({ t: 'outcome', actorId: a.id, text: `El combo no conecta con ${foe.name}`, tone: 'fallo', delay: 1300 })
    addLog(state, `Combo de ${a.name} y ${b.name}: ${r.total} contra DEF ${def} → falla.`, 'info')
    return 1500
  }
  const da = roll(`${pa.dice}${pa.dmgBonus ? `${pa.dmgBonus > 0 ? '+' : ''}${pa.dmgBonus}` : ''}`, { label: `Daño de ${a.name}`, actor: a.name })!
  const db = roll(`${pb.dice}${pb.dmgBonus ? `${pb.dmgBonus > 0 ? '+' : ''}${pb.dmgBonus}` : ''}`, { label: `Daño de ${b.name}`, actor: b.name })!
  pushRoll(state, fx, da, DMG_DELAY)
  const dmg = Math.max(1, da.total) + Math.max(1, db.total)
  applyHp(state, fx, foe.id, -dmg, { crit: r.natural === 20, delay: RESULT_DELAY, quiet: true })
  fx.push({ t: 'outcome', actorId: a.id, text: `✦ ¡Combo! ${dmg} de daño a ${foe.name}`, tone: r.natural === 20 ? 'critico' : 'exito', delay: RESULT_DELAY })
  addLog(state, `Combo de ${a.name} y ${b.name}: ${r.total} contra DEF ${def} → ${da.total} + ${db.total} = ${dmg} de daño a ${foe.name}.`, 'dmg')
  return RESULT_DELAY + 200
}

/** Resuelve la acción declarada. Devuelve cuánto debe esperar la escena antes de mostrar el nuevo estado (suspense de los dados). */
function resolveIntent(state: GameState, i: Intent, fx: Fx[]): number {
  const ctx = ctxOf(state)
  const actor = state.units[i.actorId]!
  let target = i.targetId ? state.units[i.targetId] : undefined
  const desc = describeIntent(state, i)
  const outcome = (text: string, tone: 'exito' | 'fallo' | 'critico' | 'pifia', delay: number) => fx.push({ t: 'outcome', actorId: actor.id, text, tone, delay })

  if (i.kind === 'atacar' && target) {
    const guard = redirectGuard(state, target)
    target = guard.target
    const prof = attackProfile(actor, i.weaponId, i.stance, ctx)
    const def = defAgainst(ctx, actor, target, i.weaponId)
    const r = d20(state, actor, prof.atq, { label: `${prof.weaponName} → ${target.name}`, target: def, dm: i.mode, situ: attackMode(ctx, actor, target, i.weaponId).mode })
    const nat = r.natural ?? 0
    const crit = nat >= prof.critFrom && nat !== 1
    if (crit && nat < 20) r.outcome = 'critico'
    pushRoll(state, fx, r)
    removeCondition(actor, 'oculto') // atacar delata
    if (i.stance === 'defensivo') addCondition(actor, 'en guardia', 1)
    const hit = crit || (r.natural !== 1 && r.total >= def)
    const pre = guard.text ? `${guard.text}. ` : ''
    if (!hit) {
      if (r.natural === 1) addCondition(actor, 'guardia abierta', 1)
      const text = r.natural === 1 ? `¡Pifia! ${actor.name} queda con la guardia abierta.` : `${target.name} esquiva el golpe.`
      outcome(pre + text, r.natural === 1 ? 'pifia' : 'fallo', 1300)
      addLog(state, `${desc}: ${r.total} contra DEF ${def} → ${r.natural === 1 ? 'pifia' : 'falla'}.`, 'info')
      return 1500
    }
    let dmg: number
    if (crit) {
      dmg = maxOf(prof.dice) + prof.dmgBonus + 1 // regla: daño máximo +1
      outcome(`${pre}¡CRÍTICO! Daño máximo: ${Math.max(1, dmg)}`, 'critico', 1300)
    } else {
      const bonus = prof.dmgBonus ? `${prof.dmgBonus > 0 ? '+' : ''}${prof.dmgBonus}` : ''
      const d = roll(`${prof.dice}${bonus}`, { label: `Daño a ${target.name}`, actor: actor.name })!
      pushRoll(state, fx, d, DMG_DELAY)
      dmg = d.total
    }
    dmg = Math.max(1, dmg)
    applyHp(state, fx, target.id, -dmg, { crit, delay: crit ? 1500 : RESULT_DELAY, quiet: true })
    addLog(state, `${desc}${guard.text ? ` (${guard.text})` : ''}: ${r.total} contra DEF ${def} → ${crit ? 'CRÍTICO' : 'impacto'}, ${dmg} de daño (${target.name} ${target.pv}/${target.pvMax}).`, 'dmg')
    if (!crit) outcome(`${pre}¡Impacto! ${dmg} de daño a ${target.name}`, 'exito', RESULT_DELAY)
    return crit ? 1700 : RESULT_DELAY + 200
  }

  if (i.kind === 'hechizo' && i.spellId) {
    const p = spellProfile(actor, i.spellId)
    const name = p.spell?.name ?? i.spellId
    if (p.cost && actor.mana !== null) actor.mana = Math.max(0, actor.mana - p.cost)
    if (p.concentrated) removeCondition(actor, 'concentrado')
    let t = target ?? actor
    if (p.mech.kind === 'cura') {
      let healed = 0
      if (p.mech.dice) {
        const d = roll(`${p.mech.dice}+${p.power}`, { label: `${name} → ${t.name}`, actor: actor.name })!
        pushRoll(state, fx, d)
        if (t.pv > 0 || p.mech.revive) healed = applyHp(state, fx, t.id, d.total, { delay: 1400, quiet: true, revive: p.mech.revive })
      }
      if (p.mech.cure) for (const c of p.mech.cure) removeCondition(t, c)
      outcome(`${name}: ${t.name}${healed ? ` recupera ${healed} PV` : ''}${p.mech.cure ? ' · purificado' : ''}`, 'exito', 1400)
      addLog(state, `${desc}: ${healed ? `cura ${healed} PV` : 'efecto aplicado'}${p.cost ? ` (−${p.cost} maná)` : ''}.`, 'heal')
      return 1600
    }
    let pre = ''
    if (p.mech.target === 'enemigo' && t !== actor) { const g = redirectGuard(state, t); t = g.target; pre = g.text ? `${g.text}. ` : '' }
    const dc = p.mech.kind === 'ataque' ? effectiveDef(t) : i.dc ?? 11
    const situ = p.mech.target === 'enemigo' ? attackMode(ctx, actor, t).mode : 'normal'
    const r = d20(state, actor, p.castMod + p.pod, { label: `${name}${t !== actor ? ` → ${t.name}` : ''}`, target: dc, dm: i.mode, situ: p.concentrated ? combineMode(['c', ...(situ === 'ventaja' ? ['s'] : [])], situ === 'desventaja' ? ['s'] : []) : situ })
    pushRoll(state, fx, r)
    if (p.mech.target === 'enemigo') removeCondition(actor, 'oculto')
    const success = r.natural === 20 || (r.natural !== 1 && r.total >= dc)
    if (!success) {
      outcome(pre + (r.natural === 1 ? `¡Pifia! ${name} se descontrola.` : `${name} no surte efecto.`), r.natural === 1 ? 'pifia' : 'fallo', 1300)
      addLog(state, `${desc}: ${r.total} contra ${dc} → falla${p.cost ? ` (−${p.cost} maná)` : ''}.`, 'info')
      return 1500
    }
    if (p.mech.kind === 'ataque' && p.mech.dice) {
      const d = roll(`${p.mech.dice}+${p.power}`, { label: `Daño de ${name}`, actor: actor.name })!
      pushRoll(state, fx, d, DMG_DELAY)
      const dmg = Math.max(1, r.natural === 20 ? d.total * 2 : d.total)
      applyHp(state, fx, t.id, -dmg, { crit: r.natural === 20, delay: RESULT_DELAY, quiet: true })
      if (p.mech.drain) applyHp(state, fx, actor.id, dmg, { delay: RESULT_DELAY, quiet: true })
      outcome(`${pre}${name}: ${dmg} de daño a ${t.name}${p.mech.drain ? ' · drena la vida' : ''}`, r.natural === 20 ? 'critico' : 'exito', RESULT_DELAY)
      addLog(state, `${desc}: ${r.total} contra DEF ${dc} → ${dmg} de daño${p.cost ? ` (−${p.cost} maná)` : ''}.`, 'dmg')
      return RESULT_DELAY + 200
    }
    if (p.mech.condition) addCondition(t, p.mech.condition)
    outcome(`${pre}${name} funciona${p.mech.condition ? `: ${t.name} queda ${p.mech.condition}` : ''}`, r.natural === 20 ? 'critico' : 'exito', 1300)
    addLog(state, `${desc}: ${r.total} contra ${dc} → éxito. ${p.spell?.effect ?? ''}`, 'info')
    return 1500
  }

  if (i.kind === 'objeto' && i.itemId) {
    const it = itemById(i.itemId)
    const use = itemUse(i.itemId)
    const t = target ?? actor
    actor.gear.splice(actor.gear.indexOf(i.itemId), 1) // se consume (deshacer lo devuelve)
    if (i.itemId === 'vendas' && state.combat) (t.uses ??= {})['item:vendas'] = 1
    let text = `${actor.name} usa ${it?.name}`
    if (use?.revive === 'full') {
      if (t.pv === 0) { applyHp(state, fx, t.id, t.pvMax, { delay: 600, quiet: true, revive: true }); text = `${t.name} vuelve a la vida` }
      else text = `${it?.name}: no hay nadie a quien devolver`
    }
    if (use?.heal) {
      const d = roll(use.heal, { label: `${it?.name} → ${t.name}`, actor: actor.name })!
      pushRoll(state, fx, d)
      const healed = applyHp(state, fx, t.id, d.total, { delay: 1400, quiet: true })
      text = healed ? `${t.name} recupera ${healed} PV` : `${it?.name} no surte efecto en ${t.name}`
    }
    if (use?.mana && t.mana !== null && t.manaMax !== null) {
      const d = roll(use.mana, { label: `${it?.name} → ${t.name}`, actor: actor.name })!
      pushRoll(state, fx, d)
      t.mana = Math.min(t.manaMax, t.mana + d.total)
      text = `${t.name} recupera ${d.total} de maná`
    }
    if (use?.cure) for (const c of use.cure) removeCondition(t, c)
    if (use?.selfCondition) addCondition(actor, use.selfCondition)
    if (!use) text += ' (efecto a criterio del DM)'
    const rolled = !!(use?.heal || use?.mana)
    outcome(text, 'exito', rolled ? 1400 : 300)
    addLog(state, `${desc}. ${text}.`, 'heal')
    return rolled ? 1600 : 400
  }

  if (i.kind === 'talento' && i.talentId) {
    const a = talentRule(i.talentId).action!
    const t = target ?? actor
    if (a.uses) (actor.uses ??= {})[i.talentId] = (actor.uses[i.talentId] ?? 0) + 1
    // Prueba previa
    let delay = 300
    if (a.check) {
      const mod = a.check === 'conjuro' ? castModOf(actor) + (actor.conditions.includes('motivado') ? 1 : 0) : checkMod(actor, a.check, ctx)
      const dc = a.vsDef ? effectiveDef(t) : i.dc ?? 11
      const situ = a.vsDef ? attackMode(ctx, actor, t).mode : a.check === 'conjuro' ? 'normal' : checkMode(actor, a.check).mode
      const r = d20(state, actor, mod, { label: `${a.name}${t !== actor ? ` → ${t.name}` : ''}`, target: dc, dm: i.mode, situ })
      pushRoll(state, fx, r)
      delay = 1300
      const ok = r.natural === 20 || (r.natural !== 1 && r.total >= dc)
      if (!ok) {
        outcome(`${a.name}: no lo consigue (${r.total} contra ${dc})`, r.natural === 1 ? 'pifia' : 'fallo', delay)
        addLog(state, `${desc}: ${r.total} contra ${dc} → falla.`, 'info')
        return 1500
      }
      if (a.effect === 'prueba') {
        let extra = ''
        if (a.dice) { const q = roll(a.dice, { label: `${a.name}: calidad`, actor: actor.name })!; pushRoll(state, fx, q, DMG_DELAY); extra = ` · calidad ${r.total + q.total}`; delay = RESULT_DELAY }
        outcome(`${a.name}: ¡lo consigue!${extra}`, r.natural === 20 ? 'critico' : 'exito', delay)
        addLog(state, `${desc}: ${r.total} contra ${dc} → éxito${extra}. El DM narra el efecto.`, 'info')
        return delay + 200
      }
    }
    let text = `${a.name}`
    if (a.effect === 'cura' && a.dice) {
      const d = roll(a.dice, { label: `${a.name}${t !== actor ? ` → ${t.name}` : ''}`, actor: actor.name })!
      pushRoll(state, fx, d, a.check ? DMG_DELAY : undefined)
      const failed = i.talentId === 'reparacion-automatica' && d.dice[0]?.value === 1
      const healed = failed ? 0 : applyHp(state, fx, t.id, d.total, { delay: (a.check ? DMG_DELAY : 0) + 1400, quiet: true })
      text = failed ? `${a.name}: falla (1 natural)` : `${a.name}: ${t.name} recupera ${healed} PV`
      delay = (a.check ? DMG_DELAY : 0) + 1400
    } else if (a.effect === 'escudo') {
      t.shield = (t.shield ?? 0) + 10
      text = `${a.name}: ${t.name} queda protegido (escudo de ${t.shield})`
    } else if (a.effect === 'estado' && a.condition) {
      addCondition(t, a.condition)
      text = `${a.name}: ${t.name} queda ${conditionInfo(a.condition).name.toLowerCase()}`
    } else if (a.effect === 'estado-grupo' && a.condition) {
      const group = alliesOf(ctx, actor).filter((u) => u.pv > 0)
      for (const u of group) addCondition(u, a.condition)
      text = `${a.name}: ${group.length} aliados quedan ${conditionInfo(a.condition).name.toLowerCase()}s`
    } else if (a.effect === 'dar') {
      t.gear.push('vendas')
      text = `${a.name}: ${t.name} recibe unas Vendas`
    } else if (a.effect === 'invocar') {
      const id = `m-${uid()}`
      state.units[id] = {
        id, kind: 'monstruo', name: 'Salamandra gigante', squadId: actor.squadId, summonedBy: actor.id, level: 6, xp: 0,
        attributes: { FUE: 18, DES: 12, CON: 16, INT: 6, SAB: 10, CAR: 8 }, talents: [],
        skills: { alerta: 0, comunicacion: 0, manipulacion: 0, erudicion: 0, subterfugio: 0, supervivencia: 0 },
        pv: 25, pvMax: 25, mana: null, manaMax: null, atq: 10, def: 13, mov: 30, instinto: 0, damage: '1d10',
        conditions: [], gear: [], equipped: {}, spells: [], coins: 0, glyph: '🦎', row: 'vanguardia',
      }
      if (actor.mana !== null) actor.mana = 0
      if (state.combat) { state.combat.init![id] = state.combat.init![actor.id] ?? 0; insertIntoOrder(state, [id], actor.id) }
      text = `${a.name}: una salamandra gigante emerge para luchar junto a ${actor.name}`
    }
    outcome(text, 'exito', delay)
    addLog(state, `${desc}. ${text}.`, a.effect === 'cura' ? 'heal' : 'info')
    return delay + 200
  }

  if (i.kind === 'socorrer' && target) {
    const mod = checkMod(actor, 'supervivencia', ctx)
    const dc = i.dc ?? 11
    if (autoSuccess(actor, 'supervivencia')) {
      addCondition(target, 'estable')
      outcome(`${actor.name} estabiliza a ${target.name} (Superviviente letal)`, 'exito', 300)
      addLog(state, `${desc}: éxito automático. ${target.name} queda estable.`, 'heal')
      return 400
    }
    const r = d20(state, actor, mod, { label: `Socorrer a ${target.name}`, target: dc, dm: i.mode, situ: checkMode(actor, 'supervivencia').mode })
    pushRoll(state, fx, r)
    const ok = r.natural === 20 || (r.natural !== 1 && r.total >= dc)
    if (ok) addCondition(target, 'estable')
    outcome(ok ? `${target.name} queda estable: deja de desangrarse` : `${actor.name} no logra cortar la hemorragia`, ok ? (r.natural === 20 ? 'critico' : 'exito') : r.natural === 1 ? 'pifia' : 'fallo', 1300)
    addLog(state, `${desc}: ${r.total} contra CD ${dc} → ${ok ? 'estable' : 'falla'}.`, ok ? 'heal' : 'info')
    return 1500
  }

  // Prueba
  const check = i.check ?? 'alerta'
  if (autoSuccess(actor, check)) {
    outcome('¡Lo consigue! (Superviviente letal)', 'exito', 300)
    addLog(state, `${desc} → éxito automático (Superviviente letal).`, 'info')
    return 400
  }
  const mod = checkMod(actor, check, ctx)
  const dc = i.dc ?? 11
  const r = d20(state, actor, mod, { label: `${checkName(check)}${i.note ? ` · ${i.note.slice(0, 40)}` : ''}`, target: dc, dm: i.mode, situ: checkMode(actor, check).mode })
  pushRoll(state, fx, r)
  const success = r.natural === 20 || (r.natural !== 1 && r.total >= dc)
  outcome(success ? (r.natural === 20 ? '¡Éxito crítico!' : '¡Lo consigue!') : r.natural === 1 ? '¡Pifia!' : 'No lo consigue', r.natural === 20 ? 'critico' : r.natural === 1 ? 'pifia' : success ? 'exito' : 'fallo', 1300)
  addLog(state, `${desc} → ${r.total} contra CD ${dc}: ${success ? 'éxito' : 'fallo'}.`, 'info')
  return 1500
}

/** Victoria: los tres cristales en el Altar o un único escuadrón en pie. Solo se dispara una vez (meta.winner). */
function checkVictory(state: GameState, fx: Fx[]) {
  if (state.meta.winner) return
  const allAtAltar = CRYSTALS.every((c) => state.crystals[c.id]?.atAltar)
  const alive = state.squads.filter((s) => s.status === 'activo')
  let winner: Squad | undefined
  let how = ''
  if (allAtAltar) {
    const holders = CRYSTALS.map((c) => state.crystals[c.id]?.holder)
    const id = holders.every((h) => h && h === holders[0]) ? holders[0] : undefined
    winner = id ? squadOf(state, id) : undefined
    how = 'Los tres Cristales Primigenios descansan en el Altar.'
    state.meta.winner = winner?.id ?? 'altar'
  } else if (state.squads.length > 1 && alive.length === 1) {
    winner = alive[0]
    how = 'Es el último escuadrón en pie.'
    state.meta.winner = winner.id
  } else return
  state.scene = { ...state.scene, id: 'resultado', outcome: { kind: 'victoria', title: winner ? winner.name : 'El sello responde', sub: `${how} La Criba ha terminado.` } }
  fx.push({ ...banner(state, '👑 Fin de la Criba', winner ? `${winner.name} se enfrentará al Durmiente.` : how, 'oro'), delay: 400 })
  addLog(state, `Fin de la Criba: ${winner?.name ?? 'cristales en el Altar'}. ${how}`, 'event')
}

/** Valida talentos: 2 de raza; 1 de clase (el hechicero según su raza; el elfo ladrón obtiene los tres). */
function validateTalents(raceId: RaceId, classId: ClassId, talents: string[]): string | null {
  const race = raceById(raceId)!
  const cls = classById(classId)!
  const raceIds = new Set(race.talentos.map((t) => t.id))
  const classPool = classId === 'hechicero' && HECHICERO_RACE_TALENTS[raceId] ? HECHICERO_RACE_TALENTS[raceId]! : cls.talentos
  const classIds = new Set(classPool.map((t) => t.id))
  const r = talents.filter((t) => raceIds.has(t))
  const c = talents.filter((t) => classIds.has(t))
  if (r.length + c.length !== talents.length) return 'Hay talentos que no pertenecen a esa raza o clase'
  if (r.length > 2) return 'Solo se eligen 2 talentos de raza'
  if (!(raceId === 'elfo' && classId === 'ladron') && c.length > 1) return 'Solo se elige 1 talento de clase'
  return null
}


/* ═════════════ Proyecciones por rol ═════════════ */

export interface SceneView extends Omit<GameState, 'claims'> { claims: { unitId: string; player: string }[] }
export interface PlayerView extends SceneView { me: Unit | null }

/** Lo que ve la pantalla escénica (y la base de lo que ve un jugador): sin notas del DM, sin salas no descubiertas, sin escuadrones ocultos. */
export function sceneView(state: GameState): SceneView {
  const s = structuredClone(state) as unknown as SceneView & { claims: unknown }
  const inCombat = new Set(state.combat?.order ?? [])
  s.claims = Object.values(state.claims)
  s.log = state.log.filter((l) => !l.secret).slice(0, 40)
  for (const sq of s.squads) {
    if (sq.kind === 'npc' && !sq.visible) {
      sq.hex = { q: -99, r: -99 }
      sq.tactics = undefined
      sq.bonds = {}
    }
    sq.tactics = undefined
  }
  const hiddenSquads = new Set(s.squads.filter((sq) => sq.kind === 'npc' && !sq.visible).map((sq) => sq.id))
  for (const [id, u] of Object.entries(s.units)) {
    if (u.squadId && hiddenSquads.has(u.squadId) && !inCombat.has(id)) { delete s.units[id]; continue }
    u.notesDm = undefined
    u.crime = undefined
    if (u.kind === 'reclamado' && u.squadId && state.squads.find((x) => x.id === u.squadId)?.kind === 'npc') u.background = undefined
  }
  for (const d of s.dungeons) {
    const visible = new Set(d.rooms.filter((r) => r.revealed.room).map((r) => r.id))
    d.rooms = d.rooms.filter((r) => visible.has(r.id)).map((r) => ({
      ...r,
      dmNote: '',
      layers: {
        visible: r.layers.visible,
        oculto: r.revealed.oculto ? r.layers.oculto : undefined,
        arcano: r.revealed.arcano ? r.layers.arcano : undefined,
        secreto: r.revealed.secreto ? r.layers.secreto : undefined,
      },
      loot: r.loot.filter((l) => !l.hidden),
      trapId: r.revealed.oculto ? r.trapId : undefined,
      puzzleId: undefined,
      features: r.features.filter((f) => !f.hidden || (f.kind === 'secreto' ? r.revealed.secreto : r.revealed.oculto)),
    }))
    d.doors = d.doors.filter((x) => (visible.has(x.a) || visible.has(x.b)) && (x.lock !== 'secreta' || x.open))
    d.seed = ''
  }
  return s
}

export function playerView(state: GameState, unitId: string | null): PlayerView {
  const base = sceneView(state)
  const me = unitId && state.units[unitId] ? { ...structuredClone(state.units[unitId]), notesDm: undefined } : null
  return { ...base, me }
}

export function dmView(state: GameState): SceneView {
  return { ...state, claims: Object.values(state.claims) }
}

export { THEMES, CRYSTALS, VENUES, GUILDS, uid }
