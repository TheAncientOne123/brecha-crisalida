/**
 * Generador de Reclamados y escuadrones NPC.
 * La dificultad decide nivel, calidad de atributos, tier del equipo, química y vínculos.
 * El trasfondo se genera como punto de partida; el DM puede reescribirlo a mano.
 */
import { makeRng, type Rng } from './rng'
import { ATTRS, CLASSES, RACES, RACE_STYLE, HECHICERO_RACE_TALENTS, deriveStats, type AttrKey, type ClassId, type RaceId } from '../lore/lore'
import { ITEMS, STARTING_KIT, itemById, canUse, type Tier, SPELLS } from '../catalog/equipment'
import { NPC_CHEM_BY_DIFFICULTY } from '../catalog/chemistry'
import type { Difficulty, Squad, Unit, Hex } from '../game/types'

const NAMES: Record<RaceId, { first: string[]; last: string[] }> = {
  enano: { first: ['Bruna', 'Thoral', 'Gerda', 'Durm', 'Hilda', 'Korrin', 'Vorna', 'Balgar'], last: ['Piedrahonda', 'Martillo Roto', 'Doblemoneda', 'Barbagris', 'Hierroviejo', 'Fuelle'] },
  elfo: { first: ['Ilien', 'Saelis', 'Nym', 'Arvel', 'Lirael', 'Theren', 'Yseult', 'Caer'], last: ['sin Casa', 'de la Rama Rota', 'Hojanegra', 'Nieblaluz', 'Vientofrío', 'Marcada'] },
  autonomo: { first: ['Unidad', 'Modelo', 'Serie', 'Sirviente', 'Guardián', 'Núcleo'], last: ['K-7', 'Ámbar-3', 'Siete', 'Ceniza-12', 'Vigía-2', 'Eco-9'] },
  humano: { first: ['Mara', 'Corvin', 'Ilsa', 'Tomas', 'Edda', 'Rurik', 'Selene', 'Bastian', 'Nadia', 'Hugo'], last: ['Vasko', 'del Puerto', 'Cuervo', 'Halloran', 'Sinmadre', 'Ferrán', 'Brasa'] },
  salamandras: { first: ['Ixa', 'Lumo', 'Teshi', 'Oru', 'Nalu', 'Quen'], last: ['de la Fuente Honda', 'Escamaclara', 'Manantial', 'Dos Aguas', 'Corriente'] },
  ranamanos: { first: ['Grub', 'Tlaco', 'Bebo', 'Xochi', 'Croa', 'Mantu', 'Pico'], last: ['Sin Charca', 'Lengualarga', 'del Pantano Bajo', 'Tres Saltos', 'Ojo de Lodo'] },
  aeriano: { first: ['Caelis', 'Auron', 'Vespera', 'Zephyr', 'Lyra', 'Orion'], last: ['Altocielo', 'el Caído', 'Nubeplata', 'Ventoclaro', 'Sin Alas'] },
}

/** Por qué lo reclamaron: ninguno es del todo bueno ni del todo un monstruo. */
const CRIMES = [
  'Envenenó al magistrado que vendió a su familia.', 'Desertó de su legión la noche antes de una masacre.',
  'Robó la corona de un templo para pagar una deuda de juego.', 'Mató a un hombre en un duelo que no quería pelear.',
  'Contrabandeaba elfos fuera del Reino del Sol… cobrando el triple.', 'Quemó un granero con el cobrador de impuestos dentro.',
  'Falsificó cartas del rey durante diez años.', 'Abandonó a su escuadra en una emboscada para salvarse.',
  'Fue el verdugo de la ciudad hasta que se negó a una ejecución.', 'Lideró un motín en una mina enana.',
  'Hizo un pacto con algo que le hablaba desde un pozo.', 'Traicionó a las Sombras y ahora la quieren muerta.',
  'Mintió en un juicio para salvar a su hermano culpable.', 'Desmontó a un autónomo para vender sus piezas.',
  'Vendió información aeriana a los humanos.', 'Asesinó a su amo cuando este iba a venderla.',
  'Saqueó tumbas de la academia buscando el final del Cantar.', 'Dirigió una red de apuestas sobre peleas a muerte.',
]
const PERSONALITY = ['frío y calculador', 'leal hasta el absurdo', 'cínico con buen humor', 'temeroso pero astuto', 'violento cuando lo acorralan', 'carismático y mentiroso', 'callado, observa todo', 'fanático de su propia causa', 'busca redimirse', 'solo piensa en sobrevivir']

const SQUAD_NAMES = ['Los Sin Nombre', 'La Mano Rota', 'Hijos del Barro', 'Los Últimos', 'Ceniza y Hueso', 'La Cuadrilla Gris', 'Los Ahorcados', 'Perros del Alba', 'Las Siete Deudas', 'El Coro Mudo', 'Los Marcados', 'Colmillos de Sal']
const SQUAD_SIGILS = ['☠', '⚔', '♞', '✠', '☾', '✦', '⚑', '♜', '❂', '⚚']
const SQUAD_COLORS = ['#e05a47', '#3fa7d6', '#e0b33a', '#59c26b', '#c25fd6', '#e07b39', '#47c2b0', '#d64f8a']

export const DIFF_PROFILE: Record<Difficulty, { level: [number, number]; attr: '3d6' | '4d6' | 'heroico'; tiers: [Tier, number][]; size: [number, number]; tactics: string }> = {
  facil: { level: [1, 1], attr: '3d6', tiers: [['comun', 1]], size: [3, 4], tactics: 'Desorganizados. Huyen al perder a uno. No usan química.' },
  normal: { level: [1, 2], attr: '3d6', tiers: [['comun', 3], ['refinado', 1]], size: [3, 4], tactics: 'Atacan al más débil. Usan Respaldo y Sincronía.' },
  dificil: { level: [3, 4], attr: '4d6', tiers: [['refinado', 3], ['raro', 1]], size: [4, 4], tactics: 'Emboscan desde cobertura. Usan Combos y Escudo humano.' },
  elite: { level: [5, 7], attr: '4d6', tiers: [['refinado', 1], ['raro', 3], ['epico', 1]], size: [4, 5], tactics: 'Coordinados. Focalizan al sanador. Usan Golpe asegurado y Último aliento.' },
  legendario: { level: [8, 10], attr: 'heroico', tiers: [['raro', 2], ['epico', 3], ['legendario', 1]], size: [4, 5], tactics: 'Juegan como una Leyenda: Evento Especial en el momento justo. Tienen un plan para cada escuadrón.' },
}

function rollAttr(rng: Rng, mode: '3d6' | '4d6' | 'heroico'): number {
  if (mode === '3d6') return rng.int(1, 6) + rng.int(1, 6) + rng.int(1, 6)
  const d = [rng.int(1, 6), rng.int(1, 6), rng.int(1, 6), rng.int(1, 6)].sort((a, b) => b - a)
  const v = d[0] + d[1] + d[2]
  return mode === 'heroico' ? Math.max(v, 10) : v
}

/** Atributo principal por clase, para asignar el mejor resultado. */
const CLASS_PRIORITY: Record<ClassId, AttrKey[]> = {
  guerrero: ['FUE', 'CON', 'DES', 'SAB', 'CAR', 'INT'],
  ladron: ['DES', 'INT', 'CAR', 'CON', 'SAB', 'FUE'],
  bardo: ['CAR', 'DES', 'SAB', 'INT', 'CON', 'FUE'],
  hechicero: ['INT', 'SAB', 'CON', 'DES', 'CAR', 'FUE'],
  cazarecompensas: ['DES', 'CON', 'SAB', 'FUE', 'INT', 'CAR'],
  aventurero: ['DES', 'CON', 'FUE', 'SAB', 'CAR', 'INT'],
}

function upgradeItem(rng: Rng, baseId: string, tier: Tier, classId: ClassId): string {
  if (tier === 'comun') return baseId
  const base = itemById(baseId)
  if (!base) return baseId
  if (tier === 'refinado' || tier === 'raro') {
    const id = `${baseId}-${tier}`
    if (itemById(id)) return id
  }
  // Épico / legendario: pieza única de la misma categoría si existe; si no, cualquier pieza usable de ese tier y slot.
  const same = ITEMS.filter((i) => i.tier === tier && i.category === base.category && canUse(i, classId))
  const slot = ITEMS.filter((i) => i.tier === tier && i.slot === base.slot && canUse(i, classId))
  const pool = same.length ? same : slot
  return pool.length ? rng.pick(pool).id : `${baseId}-raro`
}

export interface ReclamadoOpts { raceId?: RaceId; classId?: ClassId; level?: number; difficulty?: Difficulty; name?: string; squadId?: string }

export function generateReclamado(rng: Rng, opts: ReclamadoOpts = {}): Unit {
  const difficulty = opts.difficulty ?? 'normal'
  const prof = DIFF_PROFILE[difficulty]
  const classId = opts.classId ?? rng.pick(CLASSES).id
  const cls = CLASSES.find((c) => c.id === classId)!
  const raceId = opts.raceId ?? rng.pick(cls.allowedRaces)
  const race = RACES.find((r) => r.id === raceId)!
  const level = opts.level ?? rng.int(prof.level[0], prof.level[1])

  const rolls = ATTRS.map(() => rollAttr(rng, prof.attr)).sort((a, b) => b - a)
  const attributes = Object.fromEntries(CLASS_PRIORITY[classId].map((k, i) => [k, rolls[i]])) as Record<AttrKey, number>

  const raceTalents = rng.shuffle(race.talentos).slice(0, 2).map((t) => t.id)
  const special = classId === 'hechicero' ? HECHICERO_RACE_TALENTS[raceId] : undefined
  const classPool = special ?? cls.talentos
  const classTalents = raceId === 'elfo' && classId === 'ladron' ? cls.talentos.map((t) => t.id) : classPool.length ? [rng.pick(classPool).id] : []
  const talents = [...raceTalents, ...classTalents]

  const tier = () => rng.weighted(prof.tiers)
  const kit = STARTING_KIT[classId].map((id) => {
    const it = itemById(id)
    return it && it.slot !== 'consumible' && it.slot !== 'herramienta' ? upgradeItem(rng, id, tier(), classId) : id
  })
  const weapon = kit.find((id) => itemById(id)?.slot === 'arma')
  const armor = kit.find((id) => itemById(id)?.slot === 'armadura')
  const offhand = kit.find((id) => itemById(id)?.slot === 'escudo')
  const w = weapon ? itemById(weapon) : undefined
  const a = armor ? itemById(armor) : undefined
  const o = offhand ? itemById(offhand) : undefined

  const stats = deriveStats({
    raceId, classId, level, attributes, talents,
    armorDef: (a?.def ?? 0) + (o?.def ?? 0), armorMovCost: (a?.movCost ?? 0) + (o?.movCost ?? 0),
    gearAtq: w?.atq ?? 0, gearMana: (w?.mana ?? 0) + (a?.mana ?? 0),
  })
  const spellPool = SPELLS.filter((s) => !s.forbidden && (classId === 'bardo' ? s.school === 'cancion' || s.school === 'sanacion' : true))
  const spells = classId === 'hechicero' || classId === 'bardo' ? rng.shuffle(spellPool).slice(0, Math.min(4, 2 + Math.floor(level / 3))).map((s) => s.id) : []
  const n = NAMES[raceId]
  const name = opts.name ?? `${rng.pick(n.first)} ${rng.pick(n.last)}`

  return {
    id: `u-${rng.seed}-${Math.floor(rng.next() * 1e9).toString(36)}`,
    kind: 'reclamado', name, squadId: opts.squadId, raceId, classId, level, xp: 0,
    attributes, talents, skills: stats.skills,
    pv: stats.pvMax, pvMax: stats.pvMax, mana: stats.manaMax, manaMax: stats.manaMax,
    atq: stats.atq, def: stats.def, mov: stats.mov, instinto: stats.instinto,
    conditions: [], gear: kit, equipped: { weapon, armor, offhand }, spells, coins: rng.int(2, 12) * (level + 1),
    glyph: RACE_STYLE[raceId].glyph,
    crime: rng.pick(CRIMES),
    background: `${race.name} ${cls.name.toLowerCase()}, ${rng.pick(PERSONALITY)}.`,
  }
}

export interface SquadOpts { seed: string; difficulty: Difficulty; size?: number; name?: string; hex?: Hex; kind?: 'jugadores' | 'npc' }

export function generateSquad(opts: SquadOpts): { squad: Squad; units: Unit[] } {
  const rng = makeRng(`squad:${opts.seed}:${opts.difficulty}`)
  const prof = DIFF_PROFILE[opts.difficulty]
  const size = opts.size ?? rng.int(prof.size[0], prof.size[1])
  const id = `s-${opts.seed}`
  // Composición: asegurar una vanguardia y, desde Difícil, un apoyo.
  const roles: ClassId[] = ['guerrero']
  if (opts.difficulty !== 'facil' && opts.difficulty !== 'normal') roles.push(rng.pick(['hechicero', 'bardo'] as ClassId[]))
  while (roles.length < size) roles.push(rng.pick(CLASSES).id)
  const units = rng.shuffle(roles).map((classId) => generateReclamado(rng, { classId, difficulty: opts.difficulty, squadId: id }))
  const chem = NPC_CHEM_BY_DIFFICULTY[opts.difficulty]
  const bonds: Record<string, number> = {}
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) {
      const pts = Math.max(0, Math.round(chem / 3 + rng.int(-2, 2)))
      if (pts > 0) bonds[`${units[i].id}|${units[j].id}`] = pts
    }
  return {
    units,
    squad: {
      id, name: opts.name ?? rng.pick(SQUAD_NAMES), kind: opts.kind ?? 'npc', color: rng.pick(SQUAD_COLORS), sigil: rng.pick(SQUAD_SIGILS),
      difficulty: opts.difficulty, memberIds: units.map((u) => u.id), hex: opts.hex ?? { q: 0, r: 0 },
      visible: false, status: 'activo', chemistry: { pool: chem, earned: chem }, bonds, crystals: [],
      representative: null, tactics: prof.tactics,
    },
  }
}
