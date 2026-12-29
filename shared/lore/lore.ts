/**
 * Capa tipada sobre el lore original de Meridyan (razas, clases, facciones, reglas).
 * Las fórmulas replican las del reglamento y de meridian-site (statBreakdown.ts):
 *   PV = 10 + mod(CON) · DEF = 10 + armadura + raza + talentos · MOV = base raza + clase − coste armadura
 *   ATQ = progresión por nivel + talentos · Maná (hechicero) = 10 + POD de nivel + talentos
 */
import { meridianData } from './meridian-data'

export type AttrKey = 'FUE' | 'DES' | 'CON' | 'INT' | 'SAB' | 'CAR'
export const ATTRS: AttrKey[] = ['FUE', 'DES', 'CON', 'INT', 'SAB', 'CAR']
export const ATTR_NAMES: Record<AttrKey, string> = {
  FUE: 'Fuerza', DES: 'Destreza', CON: 'Constitución', INT: 'Inteligencia', SAB: 'Sabiduría', CAR: 'Carisma',
}
export type SkillKey = 'alerta' | 'comunicacion' | 'manipulacion' | 'erudicion' | 'subterfugio' | 'supervivencia'
export const SKILLS: SkillKey[] = ['alerta', 'comunicacion', 'manipulacion', 'erudicion', 'subterfugio', 'supervivencia']
export const SKILL_NAMES: Record<SkillKey, string> = {
  alerta: 'Alerta', comunicacion: 'Comunicación', manipulacion: 'Manipulación',
  erudicion: 'Erudición', subterfugio: 'Subterfugio', supervivencia: 'Supervivencia',
}

export type RaceId = 'enano' | 'elfo' | 'autonomo' | 'humano' | 'salamandras' | 'ranamanos' | 'aeriano'
export type ClassId = 'guerrero' | 'ladron' | 'bardo' | 'hechicero' | 'cazarecompensas' | 'aventurero'

export interface Talent { id: string; name: string; description: string }
export interface Race {
  id: RaceId; name: string; description: string; movBase: number
  modifiers: Partial<Record<string, number>>; dadoAguante: string; talentos: readonly Talent[]
}
export interface ClassDef {
  id: ClassId; name: string; description: string; movBonus: number
  allowedRaces: readonly RaceId[]; specialRules: string | null; talentos: readonly Talent[]
}

export const RACES = meridianData.races as unknown as readonly Race[]
export const CLASSES = meridianData.classes as unknown as readonly ClassDef[]
export const FACTIONS = meridianData.factions as readonly { id: string; name: string; description: string }[]
export const HECHICERO_RACE_TALENTS = meridianData.hechiceroSpecialTalents as unknown as Partial<Record<RaceId, readonly Talent[]>>
export const LEVEL_TABLE = meridianData.levelTable
export const SKILL_USES = meridianData.skillUses
export const INSTINTOS = meridianData.instintos

export const raceById = (id: string) => RACES.find((r) => r.id === id)
export const classById = (id: string) => CLASSES.find((c) => c.id === id)

/** Iconografía y color por raza/clase para fichas y tokens. */
export const RACE_STYLE: Record<RaceId, { glyph: string; hue: number }> = {
  enano: { glyph: '⚒', hue: 28 }, elfo: { glyph: '❦', hue: 140 }, autonomo: { glyph: '⚙', hue: 200 },
  humano: { glyph: '☀', hue: 45 }, salamandras: { glyph: '≋', hue: 180 }, ranamanos: { glyph: '◉', hue: 95 },
  aeriano: { glyph: '✧', hue: 260 },
}
export const CLASS_STYLE: Record<ClassId, { glyph: string; role: string }> = {
  guerrero: { glyph: '⚔', role: 'Vanguardia' }, ladron: { glyph: '🗝', role: 'Infiltración' },
  bardo: { glyph: '♫', role: 'Apoyo' }, hechicero: { glyph: '✦', role: 'Arcano' },
  cazarecompensas: { glyph: '➶', role: 'Rastreo' }, aventurero: { glyph: '✪', role: 'Versátil' },
}

/** Modificadores numéricos explícitos de talentos (de meridian-site/talent-modifiers.ts). */
export const TALENT_MODIFIERS: Record<string, Partial<Record<AttrKey | SkillKey | 'DEF' | 'ATQ' | 'mana' | 'instinto', number>>> = {
  'diplomacia-dorada': { CAR: 1 }, 'sentido-subterraneo': { instinto: 1, alerta: 1 },
  'ojos-halcon': { alerta: 1 }, 'sabiduria-ancestral': { SAB: 1, manipulacion: 1 },
  'espiritu-inquebrantable': { FUE: 1, CON: 1, DEF: 1, DES: 1 }, 'lider-nato': { comunicacion: 2, CAR: 2, INT: 1 },
  'todo-terreno': { supervivencia: 2, instinto: 1 }, 'genio-cuna': { INT: 2, SAB: 1 },
  'adaptacion-anfibia': { FUE: 1, DES: 1, CON: 1, INT: 1, SAB: 1, CAR: 1 }, 'sanacion-acuatica': { SAB: 1, INT: 1 },
  'agilidad-anfibia': { DES: 1 }, 'superviviente-pantano': { supervivencia: 2, alerta: 1, instinto: 1 },
  'aura-autoridad': { CAR: 1, comunicacion: 1, manipulacion: 1 }, 'dominacion-aerea': { ATQ: 1, FUE: 1, DES: 1 },
  'maestria-armas': { ATQ: 1 }, 'escudo-protector': { DEF: 1, CON: 1 }, 'furia-batalla': { FUE: 1, DES: 1 },
  'maestro-sigilo': { subterfugio: 2 }, 'encanto-melodico': { manipulacion: 2, CAR: 2 }, 'mente-aguda': { instinto: 1, INT: 1 },
  'sabiduria-magica': { alerta: 1, instinto: 1 }, 'reserva-esencia': { mana: 5 },
  'rastreador-incansable': { CON: 1, DES: 1, supervivencia: 2 }, 'negociador-contratos': { CAR: 2, comunicacion: 1 },
}

export function attrModifier(value: number): number {
  if (value <= 3) return -2
  if (value <= 6) return -1
  if (value <= 14) return 0
  if (value <= 17) return 1
  return 2
}

export function levelProgression(level: number, classId: string): { atq: number; pod: number; ins: number } {
  const row = LEVEL_TABLE.find((r) => r.level === Math.max(1, Math.min(14, level)))
  const p = row ? (row as unknown as Record<string, { atq: number; pod: number; ins: number }>)[classId] : undefined
  return p ?? { atq: 0, pod: 0, ins: 0 }
}

export interface BuildInput {
  raceId: RaceId; classId: ClassId; level: number
  attributes: Record<AttrKey, number>; talents: string[]
  armorDef?: number; armorMovCost?: number; gearAtq?: number; gearDef?: number; gearMana?: number
}
export interface DerivedStats {
  attributes: Record<AttrKey, number>; mods: Record<AttrKey, number>; skills: Record<SkillKey, number>
  pvMax: number; def: number; mov: number; atq: number; manaMax: number | null; instinto: number
}

export function deriveStats(b: BuildInput): DerivedStats {
  const race = raceById(b.raceId)
  const cls = classById(b.classId)
  const tm = (key: string) => b.talents.reduce((s, t) => s + ((TALENT_MODIFIERS[t] as Record<string, number> | undefined)?.[key] ?? 0), 0)
  const rm = (key: string) => race?.modifiers?.[key] ?? 0
  const attributes = Object.fromEntries(ATTRS.map((a) => [a, b.attributes[a] + rm(a) + tm(a)])) as Record<AttrKey, number>
  const mods = Object.fromEntries(ATTRS.map((a) => [a, attrModifier(attributes[a])])) as Record<AttrKey, number>
  const skills = Object.fromEntries(SKILLS.map((s) => [s, rm(s) + tm(s)])) as Record<SkillKey, number>
  const prog = levelProgression(b.level, b.classId)
  return {
    attributes, mods, skills,
    pvMax: Math.max(1, 10 + mods.CON - (b.talents.includes('reserva-esencia') ? 1 : 0)),
    def: 10 + (b.armorDef ?? 0) + rm('DEF') + tm('DEF') + (b.gearDef ?? 0),
    mov: Math.max(0, (race?.movBase ?? 50) + (cls?.movBonus ?? 0) - (b.armorMovCost ?? 0)),
    atq: prog.atq + tm('ATQ') + (b.gearAtq ?? 0),
    manaMax: b.classId === 'hechicero' ? 10 + prog.pod + tm('mana') + (b.gearMana ?? 0) : null,
    instinto: prog.ins + rm('instinto') + tm('instinto'),
  }
}

export const CORE_RULES = [
  { id: 'acciones', title: 'Resolver acciones', text: '1d20 + habilidad o modificador de atributo. 11+ suele ser éxito; el DM sube la dificultad a 14+, 17+…' },
  { id: 'ventaja', title: 'Ventaja y desventaja', text: 'Se tiran 2d20. Ventaja: el más alto. Desventaja: el más bajo.' },
  { id: 'enfatizado', title: 'Rol enfatizado', text: 'Para hazañas excepcionales: 2d20 y se elige el resultado más lejano a 10.' },
  { id: 'combate', title: 'Combate', text: 'Orden por DES. 1d20 + ATQ ≥ DEF del blanco = impacto. Se tira el daño del arma.' },
  { id: 'pifia', title: 'Pifia (1 natural)', text: 'Guardia abierta: todos los ataques contra él tienen ventaja hasta su próximo asalto.' },
  { id: 'critico', title: 'Crítico (20 natural)', text: 'El atacante propone una consecuencia; siempre puede elegir daño máximo +1.' },
  { id: 'muerte', title: 'Muerte y curación', text: '0 PV = incapacitado. Si no supera 0 PV en 10 asaltos, muere. Descanso de un día: recupera PV = nivel. Vendas: 1d4, una vez por combate.' },
  { id: 'instintos', title: 'Peligros e instintos', text: '1d20 + Instintos + atributo. Veneno=CON · Trampas=DES · Control mental=CAR · Ilusiones=SAB.' },
  { id: 'locura', title: 'Salud mental', text: 'Ante un horror o magia prohibida: dado de aguante de raza vs 1d20 de locura. Los autónomos no enloquecen.' },
  { id: 'nivel', title: 'Subida de nivel', text: '0–3 PE por sesión; 10 PE por nivel. Hechicero nivel 6: magia prohibida (Necromancia, Invocación, Maleficencia).' },
] as const
