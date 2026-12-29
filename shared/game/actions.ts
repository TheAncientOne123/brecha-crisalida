/**
 * Acciones declaradas: lógica pura compartida por la hoja del jugador, la consola del DM, la escena y el motor.
 * El cliente la usa para previsualizar (probabilidad, objetivos válidos, por qué algo no se puede); el servidor
 * vuelve a calcularlo todo al resolver.
 */
import type { CombatState, Intent, Row, Settings, Squad, Stance, Unit } from './types'
import { itemById, canUse, spellMech, itemUse, SPELLS, type Item } from '../catalog/equipment'
import { monsterById } from '../catalog/monsters'
import { attrModifier, deriveStats, ATTRS, ATTR_NAMES, SKILLS, SKILL_NAMES, type AttrKey, type SkillKey } from '../lore/lore'
import { biomeById, type BiomeId } from '../catalog/arena'
import { talentRule, type TalentAction } from './talents'
import { CONDITIONS } from './conditions'
import type { RollMode } from './dice'

export interface Ctx { units: Record<string, Unit>; combat: CombatState | null; squads: Squad[]; settings: Settings; meta?: { phase: string } }

export const STANCES: Record<Stance, { name: string; icon: string; atq: number; dmg: number; desc: string }> = {
  normal: { name: 'Normal', icon: '⚔', atq: 0, dmg: 0, desc: 'Sin modificadores.' },
  poderoso: { name: 'Poderoso', icon: '💥', atq: -2, dmg: 2, desc: '−2 a impactar, +2 de daño.' },
  preciso: { name: 'Preciso', icon: '🎯', atq: 2, dmg: -2, desc: '+2 a impactar, −2 de daño (mín. 1).' },
  defensivo: { name: 'Defensivo', icon: '🛡', atq: -2, dmg: 0, desc: '−2 a impactar; +2 DEF hasta tu próximo turno.' },
}

export const ACTION_KINDS = [
  { id: 'atacar', name: 'Atacar', icon: '⚔' },
  { id: 'hechizo', name: 'Hechizo', icon: '✦' },
  { id: 'objeto', name: 'Objeto', icon: '🧪' },
  { id: 'talento', name: 'Talento', icon: '✧' },
  { id: 'socorrer', name: 'Socorrer', icon: '✚' },
  { id: 'prueba', name: 'Prueba', icon: '🎲' },
] as const

export const ROWS: Record<Row, { name: string; icon: string; desc: string }> = {
  vanguardia: { name: 'Vanguardia', icon: '⚔', desc: 'Al frente: puedes golpear cuerpo a cuerpo y proteges a la retaguardia.' },
  retaguardia: { name: 'Retaguardia', icon: '🏹', desc: 'Detrás: solo te alcanzan armas a distancia, con Alcance o hechizos mientras tu vanguardia aguante.' },
}

/* ───────── Bandos y estado ───────── */
export const isDead = (u: Unit) => u.conditions.includes('muerto')
export const isDown = (u: Unit) => u.pv <= 0
export const rowOf = (u: Unit): Row => u.row ?? 'vanguardia'
export function sideOf(ctx: Pick<Ctx, 'squads'>, u: Unit) {
  const players = new Set(ctx.squads.filter((s) => s.kind === 'jugadores').map((s) => s.id))
  return u.squadId && players.has(u.squadId) ? 'p' : u.squadId ?? 'm'
}
export const sameSide = (ctx: Pick<Ctx, 'squads'>, a: Unit, b: Unit) => sideOf(ctx, a) === sideOf(ctx, b)
export const combatants = (ctx: Ctx) => (ctx.combat ? ctx.combat.order.map((id) => ctx.units[id]).filter(Boolean) : [])

/** Fila efectiva: si tu bando no tiene a nadie en pie en la vanguardia, la retaguardia queda expuesta. */
export function effRow(ctx: Ctx, u: Unit): Row {
  if (rowOf(u) === 'vanguardia') return 'vanguardia'
  const front = combatants(ctx).some((x) => x.id !== u.id && sameSide(ctx, x, u) && x.pv > 0 && rowOf(x) === 'vanguardia')
  return front ? 'retaguardia' : 'vanguardia'
}

/* ───────── Alcance ───────── */
export type Reach = 'cuerpo' | 'alcance' | 'distancia'
export const REACH_NAME: Record<Reach, string> = { cuerpo: 'cuerpo a cuerpo', alcance: 'con Alcance', distancia: 'a distancia' }
const monsterText = (u: Unit) => { const m = u.monsterId ? monsterById(u.monsterId) : undefined; return m ? m.abilities.map((a) => `${a.name}: ${a.text}`).join(' ') : '' }
export const flies = (u: Unit) => /\bVuelo\b/.test(monsterText(u))

export function weaponReach(u: Unit, weaponId?: string): Reach {
  if (!weaponId || weaponId === 'natural') {
    if (u.kind === 'monstruo') return /a distancia|dispara|escupe|proyectil|lanza (?:púas|dardos|rocas|espinas)/i.test(monsterText(u)) ? 'distancia' : 'cuerpo'
    return 'cuerpo'
  }
  const it = itemById(weaponId)
  if (!it) return 'cuerpo'
  if (it.properties.includes('Distancia') || ['arco', 'ballesta', 'fuego', 'arrojadiza', 'foco'].includes(it.category)) return 'distancia'
  if (it.properties.includes('Alcance') || it.properties.includes('Arrojadiza')) return 'alcance'
  return 'cuerpo'
}

/** Motivo por el que no se puede atacar a ese blanco con esa arma (o null si se puede). */
export function reachBlock(ctx: Ctx, actor: Unit, weaponId: string | undefined, target: Unit): string | null {
  if (!ctx.combat) return null
  const reach = weaponReach(actor, weaponId)
  if (flies(target) && reach === 'cuerpo') return `${target.name} vuela: solo se le alcanza a distancia o con Alcance`
  if (reach === 'distancia') return null
  const dist = (effRow(ctx, actor) === 'retaguardia' ? 1 : 0) + (effRow(ctx, target) === 'retaguardia' ? 1 : 0)
  const max = reach === 'alcance' ? 1 : 0
  if (dist <= max) return null
  if (effRow(ctx, actor) === 'retaguardia') return `Desde la retaguardia no llegas ${REACH_NAME[reach]}: pasa a la vanguardia o usa un arma a distancia`
  return `${target.name} está protegido en la retaguardia: necesitas un arma a distancia${reach === 'cuerpo' ? ' o con Alcance' : ''}`
}

/** Disparar con enemigos encima (los dos en vanguardia) da desventaja. */
export function engaged(ctx: Ctx, actor: Unit, weaponId?: string) {
  if (!ctx.combat || weaponReach(actor, weaponId) !== 'distancia' || effRow(ctx, actor) !== 'vanguardia') return false
  return combatants(ctx).some((x) => !sameSide(ctx, x, actor) && x.pv > 0 && effRow(ctx, x) === 'vanguardia' && weaponReach(x, x.equipped.weapon ?? 'natural') !== 'distancia')
}

/* ───────── Terreno ───────── */
export function terrainMod(ctx: Ctx, u: Unit): number {
  const b = ctx.combat?.biome
  if (!b) return 0
  let m = 0
  if (b === 'pantano' && (u.raceId === 'ranamanos' || u.raceId === 'salamandras')) m += 1
  if ((b === 'pantano' || b === 'lago') && u.talents.includes('adaptacion-anfibia')) m += 3
  return m
}
export const TERRAIN_RULES: Partial<Record<BiomeId, string>> = {
  pantano: 'Ranamanos y salamandras +1 a sus tiradas; Adaptación anfibia +3.',
  lago: 'Adaptación anfibia +3 a sus tiradas.',
  ruinas: 'Cobertura: la retaguardia tiene +2 DEF contra ataques a distancia.',
  toxico: 'Al empezar cada turno: Instinto (CON) contra 13 o queda Envenenado.',
}
export const terrainText = (b?: BiomeId) => (b ? `${biomeById(b).name}: ${TERRAIN_RULES[b] ?? `${biomeById(b).effect} (sin efecto automático en combate)`}` : 'Catacumba: sin efecto de terreno.')

/* ───────── Ataque ───────── */
export function weaponOptions(u: Unit): { id: string; name: string; item?: Item }[] {
  if (u.kind === 'monstruo') return [{ id: 'natural', name: 'Ataque natural' }]
  const ids = [...new Set(u.gear)].filter((id) => {
    const it = itemById(id)
    return it && it.slot === 'arma' && (it.damage || it.category === 'foco') && (!u.classId || canUse(it, u.classId))
  })
  const opts = ids.map((id) => ({ id, name: itemById(id)!.name, item: itemById(id)! }))
  return opts.length ? opts : [{ id: 'natural', name: 'Puños' }]
}

export function attackProfile(u: Unit, weaponId: string | undefined, stance: Stance = 'normal', ctx?: Ctx) {
  const st = STANCES[stance]
  const equipped = u.equipped.weapon ? itemById(u.equipped.weapon) : undefined
  const w = weaponId && weaponId !== 'natural' ? itemById(weaponId) : undefined
  // u.atq ya incluye el arma equipada: se cambia por la del arma elegida.
  const motivado = u.conditions.includes('motivado') ? 1 : 0
  const atq = u.atq - (equipped?.atq ?? 0) + (w?.atq ?? 0) + st.atq + motivado + (ctx ? terrainMod(ctx, u) : 0)
  const dice = w?.damage ?? (u.kind === 'monstruo' ? (u.damage ?? '1d4').split(' ')[0] : '1d2')
  const dmgBonus = (w?.dmgBonus ?? 0) + st.dmg + (u.talents.includes('maestria-armas') ? 1 : 0)
  return { atq, dice, dmgBonus, weaponName: w?.name ?? (u.kind === 'monstruo' ? 'ataque natural' : 'puños'), critFrom: u.talents.includes('protocolo-combate') ? 18 : 20 }
}

/** DEF efectiva: en guardia +2, formación +2, escudo rúnico +3, envenenado −2. */
export function effectiveDef(t: Unit) {
  let def = t.def
  if (t.conditions.includes('en guardia')) def += 2
  if (t.conditions.includes('formación')) def += 2
  if (t.conditions.includes('escudo rúnico')) def += 3
  if (t.conditions.includes('envenenado')) def -= 2
  return def
}
/** DEF contra un ataque concreto (añade la cobertura de las ruinas). */
export function defAgainst(ctx: Ctx, attacker: Unit, target: Unit, weaponId?: string) {
  let def = effectiveDef(target)
  if (ctx.combat?.biome === 'ruinas' && effRow(ctx, target) === 'retaguardia' && weaponReach(attacker, weaponId) === 'distancia') def += 2
  return def
}

/** Combina ventajas y desventajas: si hay de las dos, se anulan. */
export function combineMode(adv: string[], dis: string[]): RollMode {
  if (adv.length && !dis.length) return 'ventaja'
  if (dis.length && !adv.length) return 'desventaja'
  return 'normal'
}
const ADV_TARGET = ['guardia abierta', 'dormido', 'aturdido', 'derribado']

/** Ventaja y desventaja de un ataque, con sus motivos para mostrarlos. */
export function attackMode(ctx: Ctx | undefined, actor: Unit, target?: Unit, weaponId?: string) {
  const adv: string[] = []
  const dis: string[] = []
  if (actor.conditions.includes('oculto')) adv.push('estás oculto')
  if (actor.conditions.includes('formación')) adv.push('formación')
  if (actor.talents.includes('protocolo-combate')) adv.push('Protocolo de combate')
  const tc = target ? ADV_TARGET.find((c) => target.conditions.includes(c)) : undefined
  if (tc) adv.push(`${target!.name}: ${tc}`)
  for (const c of ['cegado', 'aterrado', 'maldito']) if (actor.conditions.includes(c)) dis.push(c)
  if (ctx && engaged(ctx, actor, weaponId)) dis.push('disparas con enemigos encima')
  return { mode: combineMode(adv, dis), adv, dis }
}
export function situationalMode(actor: Unit, target?: Unit): RollMode {
  return attackMode(undefined, actor, target).mode
}

/** Probabilidad de que 1d20 + mod ≥ objetivo (el 20 siempre impacta, el 1 siempre falla). */
export function hitChance(mod: number, target: number, mode: string = 'normal') {
  let p = 0
  for (let r = 1; r <= 20; r++) if (r === 20 || (r !== 1 && r + mod >= target)) p++
  p /= 20
  if (mode === 'ventaja') return 1 - (1 - p) ** 2
  if (mode === 'desventaja') return p ** 2
  return p
}
/** Daño medio de una fórmula «XdY+Z». */
export function avgOf(formula: string): number {
  let total = 0
  for (const m of formula.matchAll(/([+-]?)\s*(\d*)d(\d+)|([+-]?\s*\d+)/g)) {
    if (m[3]) total += (m[1] === '-' ? -1 : 1) * (Number(m[2] || 1) * (Number(m[3]) + 1)) / 2
    else if (m[4]) total += Number(m[4].replace(/\s/g, ''))
  }
  return total
}

/* ───────── Hechizo ───────── */
export function podOf(u: Unit) {
  return Object.values(u.equipped).reduce((s, id) => s + (id ? itemById(id)?.pod ?? 0 : 0), 0)
}
const effMods = (u: Unit) => (u.raceId && u.classId ? deriveStats({ raceId: u.raceId, classId: u.classId, level: u.level, attributes: u.attributes, talents: u.talents }).mods : (Object.fromEntries(ATTRS.map((a) => [a, attrModifier(u.attributes[a])])) as Record<AttrKey, number>))
export function castModOf(u: Unit) {
  const eff = effMods(u)
  return Math.max(eff.INT ?? 0, eff.SAB ?? 0, u.classId === 'bardo' ? eff.CAR ?? 0 : -9)
}
export function spellProfile(u: Unit, spellId: string) {
  const s = SPELLS.find((x) => x.id === spellId)
  const mech = spellMech(spellId)
  const concentrated = u.conditions.includes('concentrado')
  const pod = podOf(u) * (concentrated ? 2 : 1)
  const affinity = Object.values(u.equipped).some((id) => id && s && itemById(id)?.spellAffinity?.includes(s.school))
  const usesMana = u.mana !== null && u.manaMax !== null
  return { spell: s, mech, castMod: castModOf(u) + (u.conditions.includes('motivado') ? 1 : 0), pod, affinity, concentrated, power: affinity ? pod * 2 : pod, cost: usesMana ? s?.cost ?? 0 : 0 }
}

/* ───────── Prueba ───────── */
export const CHECK_OPTIONS: { id: string; name: string }[] = [
  ...SKILLS.map((k) => ({ id: k, name: SKILL_NAMES[k] })),
  ...ATTRS.map((k) => ({ id: k, name: ATTR_NAMES[k] })),
  ...(['FUE', 'DES', 'CON', 'INT', 'SAB', 'CAR'] as AttrKey[]).map((k) => ({ id: `instinto:${k}`, name: `Instinto (${k})` })),
]
export function checkMod(u: Unit, check: string, ctx?: Ctx): number {
  const mods = effMods(u)
  const extra = (u.conditions.includes('motivado') ? 1 : 0) + (ctx ? terrainMod(ctx, u) : 0)
  if (check.startsWith('instinto:')) return u.instinto + (mods[check.split(':')[1] as AttrKey] ?? 0) + extra
  if ((SKILLS as string[]).includes(check)) return (u.skills[check as SkillKey] ?? 0) + extra
  return (mods[check as AttrKey] ?? 0) + extra
}
export function checkMode(u: Unit, check: string) {
  const adv: string[] = []
  const dis: string[] = []
  if (check === 'FUE' && u.talents.includes('estirpe-legendaria')) adv.push('Estirpe legendaria')
  if (u.conditions.includes('formación')) adv.push('formación')
  for (const c of ['aterrado', 'maldito']) if (u.conditions.includes(c)) dis.push(c)
  return { mode: combineMode(adv, dis), adv, dis }
}
export const autoSuccess = (u: Unit, check: string) => check === 'supervivencia' && u.talents.includes('superviviente-letal')
export const checkName = (check?: string) => CHECK_OPTIONS.find((c) => c.id === check)?.name ?? check ?? ''

/* ───────── Talentos ───────── */
export function actionTalents(u: Unit): { id: string; action: TalentAction }[] {
  return u.talents.map((id) => ({ id, rule: talentRule(id) })).filter((t) => t.rule.kind === 'accion' && t.rule.action).map((t) => ({ id: t.id, action: t.rule.action! }))
}
export function talentUsesLeft(u: Unit, id: string): number | null {
  const a = talentRule(id).action
  if (!a?.uses) return null
  return Math.max(0, a.uses.n - (u.uses?.[id] ?? 0))
}
export function talentBlock(ctx: Ctx, u: Unit, id: string): string | null {
  const a = talentRule(id).action
  if (!a) return 'Ese talento no es una acción'
  if (!u.talents.includes(id)) return 'No tienes ese talento'
  const left = talentUsesLeft(u, id)
  if (left === 0) return `Sin usos: ${a.uses!.n} por ${a.uses!.per === 'dia' ? 'día' : 'combate'}`
  if (a.requires === 'mitad-pv' && u.pv > u.pvMax / 2) return 'Solo con la mitad de PV o menos'
  if (a.requires === 'mana' && !(u.mana && u.mana > 0)) return 'Necesitas maná'
  if (a.requires === 'noche' && ctx.meta && ctx.meta.phase !== 'noche') return 'Solo de noche'
  if ((a.target === 'enemigo' || a.effect === 'invocar') && !ctx.combat) return 'Solo en combate'
  return null
}

/* ───────── Objetivos ───────── */
function pool(ctx: Ctx, actor: Unit): Unit[] {
  if (ctx.combat) return combatants(ctx)
  const sq = actor.squadId ? ctx.squads.find((s) => s.id === actor.squadId) : undefined
  return sq ? sq.memberIds.map((id) => ctx.units[id]).filter(Boolean) : [actor]
}
/** Enemigos atacables (en pie), sin mirar el alcance. */
export function enemiesOf(ctx: Ctx, actor: Unit) {
  return pool(ctx, actor).filter((u) => !sameSide(ctx, actor, u) && u.pv > 0)
}
export function alliesOf(ctx: Ctx, actor: Unit) {
  return pool(ctx, actor).filter((u) => sameSide(ctx, actor, u))
}

export function validTargets(ctx: Ctx, intent: Pick<Intent, 'actorId' | 'kind' | 'spellId' | 'itemId' | 'talentId' | 'weaponId'>): Unit[] {
  const actor = ctx.units[intent.actorId]
  if (!actor) return []
  const allies = alliesOf(ctx, actor)
  const enemies = enemiesOf(ctx, actor)
  const living = allies.filter((u) => !isDead(u))
  if (intent.kind === 'atacar') return enemies.filter((t) => !reachBlock(ctx, actor, intent.weaponId, t))
  if (intent.kind === 'hechizo' && intent.spellId) {
    const m = spellMech(intent.spellId)
    if (m.target === 'enemigo') return enemies
    if (m.target === 'aliado') return m.revive ? allies : living
    return [actor]
  }
  if (intent.kind === 'objeto' && intent.itemId) {
    const use = itemUse(intent.itemId)
    if (use?.target === 'propio') return [actor]
    return use?.revive ? allies : living
  }
  if (intent.kind === 'talento' && intent.talentId) {
    const a = talentRule(intent.talentId).action
    if (!a) return []
    if (a.target === 'enemigo') return enemies
    if (a.target === 'aliado') return living
    return [actor]
  }
  if (intent.kind === 'socorrer') return allies.filter((u) => u.id !== actor.id && u.conditions.includes('incapacitado') && !u.conditions.includes('estable') && !isDead(u))
  return []
}

export const needsTarget = (i: Pick<Intent, 'kind' | 'spellId' | 'itemId' | 'talentId'>) =>
  i.kind === 'atacar' || i.kind === 'socorrer' ||
  (i.kind === 'hechizo' && !!i.spellId && spellMech(i.spellId).target !== 'propio') ||
  (i.kind === 'objeto' && !!i.itemId && itemUse(i.itemId)?.target !== 'propio') ||
  (i.kind === 'talento' && !!i.talentId && ['aliado', 'enemigo'].includes(talentRule(i.talentId).action?.target ?? ''))

export function intentComplete(i: Intent): boolean {
  if (i.kind === 'atacar') return !!i.weaponId && !!i.targetId
  if (i.kind === 'hechizo') return !!i.spellId && (!needsTarget(i) || !!i.targetId)
  if (i.kind === 'objeto') return !!i.itemId && (!needsTarget(i) || !!i.targetId)
  if (i.kind === 'talento') return !!i.talentId && (!needsTarget(i) || !!i.targetId)
  if (i.kind === 'socorrer') return !!i.targetId
  return !!i.check
}

/** Estado que impide actuar (o null). */
export function actBlock(u: Unit): string | null {
  if (isDead(u)) return `${u.name} está muerto`
  if (u.pv <= 0) return `${u.name} está incapacitado`
  const skip = u.conditions.find((c) => CONDITIONS[c]?.skipsTurn)
  if (skip) return `${u.name} pierde el turno (${skip})`
  return null
}

/** ¿Puede tirarse ya? Devuelve el motivo si no. */
export function canResolve(ctx: Ctx, i: Intent, role: 'dm' | 'player'): { ok: true } | { ok: false; reason: string } {
  const actor = ctx.units[i.actorId]
  if (!actor) return { ok: false, reason: 'Personaje no encontrado' }
  const blocked = actBlock(actor)
  if (blocked) return { ok: false, reason: blocked }
  if (!intentComplete(i)) return { ok: false, reason: i.kind === 'atacar' && !i.targetId ? 'Elige a quién atacar' : 'Completa la acción' }
  if (role === 'player') {
    if (!ctx.settings.playerActions) return { ok: false, reason: 'El DM ha pausado las acciones' }
    if (ctx.combat && !ctx.settings.freeActions && ctx.combat.order[ctx.combat.turn] !== i.actorId) return { ok: false, reason: 'Espera tu turno' }
  }
  if (i.kind === 'atacar') {
    if (!ctx.combat) return { ok: false, reason: 'Solo se ataca en combate' }
    const t = i.targetId ? ctx.units[i.targetId] : undefined
    const block = t ? reachBlock(ctx, actor, i.weaponId, t) : null
    if (block) return { ok: false, reason: block }
  }
  if (i.targetId && !validTargets(ctx, i).some((u) => u.id === i.targetId)) return { ok: false, reason: 'Objetivo no válido' }
  if (i.kind === 'hechizo' && i.spellId) {
    if (!actor.spells.includes(i.spellId)) return { ok: false, reason: 'No conoces ese hechizo' }
    const p = spellProfile(actor, i.spellId)
    if (p.cost && (actor.mana ?? 0) < p.cost) return { ok: false, reason: `Necesitas ${p.cost} de maná` }
  }
  if (i.kind === 'objeto' && i.itemId) {
    if (!actor.gear.includes(i.itemId)) return { ok: false, reason: 'Ya no tienes ese objeto' }
    const t = i.targetId ? ctx.units[i.targetId] : actor
    if (i.itemId === 'vendas' && ctx.combat && t?.uses?.['item:vendas']) return { ok: false, reason: `${t.name} ya recibió vendas en este combate` }
  }
  if (i.kind === 'talento' && i.talentId) {
    const b = talentBlock(ctx, actor, i.talentId)
    if (b) return { ok: false, reason: b }
  }
  return { ok: true }
}

/** Frase legible del plan, para la escena y el registro. */
export function describeIntent(ctx: Ctx, i: Intent): string {
  const a = ctx.units[i.actorId]?.name ?? '¿?'
  const t = i.targetId ? ctx.units[i.targetId]?.name : undefined
  if (i.kind === 'atacar') {
    const w = i.weaponId === 'natural' ? 'su ataque natural' : itemById(i.weaponId ?? '')?.name ?? '…'
    return `${a} ataca${t ? ` a ${t}` : ''} con ${w}${i.stance && i.stance !== 'normal' ? ` (${STANCES[i.stance].name.toLowerCase()})` : ''}`
  }
  if (i.kind === 'hechizo') return `${a} lanza ${SPELLS.find((s) => s.id === i.spellId)?.name ?? '…'}${t && t !== a ? ` sobre ${t}` : ''}`
  if (i.kind === 'objeto') return `${a} usa ${itemById(i.itemId ?? '')?.name ?? '…'}${t && t !== a ? ` en ${t}` : ''}`
  if (i.kind === 'talento') return `${a} usa ${i.talentId ? talentRule(i.talentId).action?.name ?? i.talentId : 'un talento'}${t && t !== a ? ` sobre ${t}` : ''}`
  if (i.kind === 'socorrer') return `${a} intenta estabilizar a ${t ?? '…'}`
  return `${a} intenta una prueba de ${checkName(i.check)}${i.note ? `: «${i.note}»` : ''}`
}

/* ───────── Acción sugerida (criaturas y NPC) ───────── */
export interface Suggestion { intent: Partial<Intent> & { kind: Intent['kind'] }; row?: Row; why: string }

export function suggestIntent(ctx: Ctx, actorId: string): Suggestion | null {
  const actor = ctx.units[actorId]
  if (!actor || actBlock(actor)) return null
  const enemies = enemiesOf(ctx, actor)
  const allies = alliesOf(ctx, actor)

  // 1. Curarse si está muy herido y tiene con qué.
  const heals = [...new Set(actor.gear)].filter((id) => itemUse(id)?.heal)
  if (actor.pv <= actor.pvMax * 0.35 && heals.length && enemies.length) {
    const best = heals.sort((a, b) => avgOf(itemUse(b)!.heal!) - avgOf(itemUse(a)!.heal!))[0]
    return { intent: { kind: 'objeto', itemId: best, targetId: actor.id }, why: `PV bajos (${actor.pv}/${actor.pvMax}): bebe ${itemById(best)?.name}` }
  }
  // 2. Socorrer a un aliado que se desangra (solo Reclamados).
  if (actor.kind === 'reclamado') {
    const down = allies.find((u) => u.id !== actor.id && u.conditions.includes('incapacitado') && !u.conditions.includes('estable') && !isDead(u))
    if (down && (down.dying ?? 10) <= 4) return { intent: { kind: 'socorrer', targetId: down.id }, why: `${down.name} muere en ${down.dying} asaltos` }
  }
  if (!enemies.length) return null

  // 3. Mejor ataque: hechizo de daño o arma, al blanco que más rinde (rematar primero).
  type Opt = { score: number; s: Suggestion }
  const opts: Opt[] = []
  const scoreFor = (chance: number, avg: number, t: Unit) => chance * avg + (avg >= t.pv ? 4 : 0) + (t.kind === 'reclamado' ? 0.2 : 0)
  for (const sp of actor.spells) {
    const p = spellProfile(actor, sp)
    if (p.mech.kind !== 'ataque' || !p.mech.dice || (p.cost && (actor.mana ?? 0) < p.cost)) continue
    for (const t of enemies) {
      const ch = hitChance(p.castMod + p.pod, effectiveDef(t), attackMode(ctx, actor, t).mode)
      opts.push({ score: scoreFor(ch, avgOf(p.mech.dice) + p.power, t), s: { intent: { kind: 'hechizo', spellId: sp, targetId: t.id }, why: `${p.spell?.name} contra ${t.name}: ${Math.round(ch * 100)}%` } })
    }
  }
  const tryWeapons = (u: Unit, row?: Row) => {
    for (const w of weaponOptions(u)) {
      for (const t of enemies) {
        if (reachBlock(ctx, u, w.id, t)) continue
        const prof = attackProfile(u, w.id, 'normal', ctx)
        const mode = attackMode(ctx, u, t, w.id).mode
        const def = defAgainst(ctx, u, t, w.id)
        const ch = hitChance(prof.atq, def, mode)
        let stance: Stance = 'normal'
        if (hitChance(prof.atq - 2, def, mode) >= 0.7) stance = 'poderoso'
        else if (ch <= 0.4) stance = 'preciso'
        const st = STANCES[stance]
        const ch2 = hitChance(prof.atq + st.atq, def, mode)
        opts.push({ score: scoreFor(ch2, Math.max(1, avgOf(prof.dice) + prof.dmgBonus + st.dmg), t) - (row ? 0.5 : 0), s: { intent: { kind: 'atacar', weaponId: w.id, targetId: t.id, stance }, row, why: `${row ? 'Avanza a la vanguardia y ' : ''}${w.name.toLowerCase()} contra ${t.name} (${t.pv} PV): ${Math.round(ch2 * 100)}%${stance !== 'normal' ? `, golpe ${st.name.toLowerCase()}` : ''}` } })
      }
    }
  }
  tryWeapons(actor)
  if (!opts.some((o) => o.s.intent.kind === 'atacar') && rowOf(actor) === 'retaguardia' && ctx.combat && !actor.conditions.includes('enraizado')) {
    tryWeapons({ ...actor, row: 'vanguardia' }, 'vanguardia')
  }
  if (!opts.length) return null
  opts.sort((a, b) => b.score - a.score)
  return opts[0].s
}
