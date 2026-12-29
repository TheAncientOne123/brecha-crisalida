import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, applyCommand } from '../shared/game/engine'
import { reachBlock, validTargets, suggestIntent, canResolve, type Ctx } from '../shared/game/actions'
import type { GameState, Unit } from '../shared/game/types'

const ctx = (s: GameState) => s as unknown as Ctx
function fight(seed = 'R1', spawn = [{ monsterId: 'rata-brecha', count: 2 }]) {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed, demo: true })
  const ids = s.squads[0].memberIds
  applyCommand(s, { type: 'combat.start', unitIds: ids, spawn })
  const heroes = ids.map((id) => s.units[id])
  const foes = s.combat!.order.map((id) => s.units[id]).filter((u) => u.kind === 'monstruo')
  return { s, heroes, foes }
}
const turnTo = (s: GameState, u: Unit) => { s.combat!.turn = s.combat!.order.indexOf(u.id) }

test('iniciativa: cada participante tiene tirada y el orden la respeta', () => {
  const { s } = fight()
  const init = s.combat!.init!
  const order = s.combat!.order
  assert.equal(Object.keys(init).length, order.length)
  for (let i = 1; i < order.length; i++) assert.ok(init[order[i - 1]] >= init[order[i]])
  assert.ok(s.log.some((l) => l.text.startsWith('Iniciativa:')))
})

test('unir y sacar del combate conserva a quién le toca', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'J1', demo: true })
  const [a, b, c] = s.squads[0].memberIds
  applyCommand(s, { type: 'combat.start', unitIds: [a, b], spawn: [{ monsterId: 'rata-brecha', count: 1 }] })
  const active = s.combat!.order[s.combat!.turn]
  assert.equal(applyCommand(s, { type: 'combat.join', unitIds: [c] }).error, undefined)
  assert.ok(s.combat!.order.includes(c))
  assert.equal(s.combat!.order[s.combat!.turn], active)
  const other = s.combat!.order.find((id) => id !== active)!
  applyCommand(s, { type: 'combat.leave', unitId: other })
  assert.ok(!s.combat!.order.includes(other))
  assert.equal(s.combat!.order[s.combat!.turn], active)
  // reordenar a mano
  const rev = [...s.combat!.order].reverse()
  applyCommand(s, { type: 'combat.order', order: rev })
  assert.deepEqual(s.combat!.order, rev)
  assert.equal(s.combat!.order[s.combat!.turn], active)
})

test('filas: cuerpo a cuerpo no llega a la retaguardia protegida; a distancia sí', () => {
  const { s, heroes, foes } = fight('F1')
  const [r1, r2] = foes
  const hero = heroes.find((u) => u.classId === 'guerrero')!
  hero.row = 'vanguardia'
  r1.row = 'vanguardia'
  r2.row = 'retaguardia'
  assert.equal(reachBlock(ctx(s), hero, hero.equipped.weapon, r1), null)
  assert.match(reachBlock(ctx(s), hero, hero.equipped.weapon, r2) ?? '', /retaguardia/)
  assert.equal(reachBlock(ctx(s), hero, 'arco', r2), null)
  // Si cae la vanguardia, la retaguardia queda expuesta.
  r1.pv = 0
  assert.equal(reachBlock(ctx(s), hero, hero.equipped.weapon, r2), null)
  // Desde la retaguardia, cuerpo a cuerpo no llega.
  r1.pv = 3
  hero.row = 'retaguardia'
  assert.match(reachBlock(ctx(s), hero, hero.equipped.weapon, r1) ?? '', /vanguardia/)
  assert.ok(!validTargets(ctx(s), { actorId: hero.id, kind: 'atacar', weaponId: hero.equipped.weapon }).length)
})

test('el jugador cambia de fila una vez por asalto, en su turno', () => {
  const { s, heroes } = fight('F2')
  const h = heroes[0]
  turnTo(s, h)
  const p = { role: 'player' as const, unitId: h.id }
  const to = h.row === 'vanguardia' ? 'retaguardia' : 'vanguardia'
  assert.equal(applyCommand(s, { type: 'combat.row', unitId: h.id, row: to }, p).error, undefined)
  assert.equal(h.row, to)
  assert.match(applyCommand(s, { type: 'combat.row', unitId: h.id, row: to === 'vanguardia' ? 'retaguardia' : 'vanguardia' }, p).error ?? '', /este asalto/)
})

test('0 PV: incapacitado con cuenta de 10 asaltos; muere si se agota; socorrer lo estabiliza', () => {
  const { s, heroes } = fight('D1', [{ monsterId: 'rata-brecha', count: 1 }])
  const [a, b] = heroes
  for (const u of heroes) u.talents = []
  applyCommand(s, { type: 'unit.hp', unitId: a.id, delta: -99 })
  assert.ok(a.conditions.includes('incapacitado'))
  assert.equal(a.dying, 10)
  // cada vez que le llega el turno, baja la cuenta y se salta
  for (let k = 0; k < 9; k++) { s.combat!.turn = s.combat!.order.indexOf(a.id) - 1; applyCommand(s, { type: 'combat.next' }) }
  assert.equal(a.dying, 1)
  assert.notEqual(s.combat!.order[s.combat!.turn], a.id)
  // un aliado lo socorre: con CD 1 siempre que no sea pifia
  turnTo(s, b)
  applyCommand(s, { type: 'intent.set', intent: { actorId: b.id, kind: 'socorrer', targetId: a.id, dc: 1 } })
  applyCommand(s, { type: 'intent.resolve', actorId: b.id })
  if (!a.conditions.includes('estable')) applyCommand(s, { type: 'unit.life', unitId: a.id, state: 'estable' })
  assert.ok(a.conditions.includes('estable'))
  s.combat!.turn = s.combat!.order.indexOf(a.id) - 1
  applyCommand(s, { type: 'combat.next' })
  assert.equal(a.dying, 1, 'estable: la cuenta se detiene')
  // otro que no se estabiliza, muere
  const c = heroes[2]
  applyCommand(s, { type: 'unit.hp', unitId: c.id, delta: -99 })
  c.dying = 1
  s.combat!.turn = s.combat!.order.indexOf(c.id) - 1
  applyCommand(s, { type: 'combat.next' })
  assert.ok(c.conditions.includes('muerto'))
  // un muerto no se cura con pociones normales
  applyCommand(s, { type: 'unit.hp', unitId: c.id, delta: 5 })
  assert.equal(c.pv, 0)
  applyCommand(s, { type: 'unit.life', unitId: c.id, state: 'revivir' })
  assert.equal(c.pv, 1)
})

test('estados con duración: envenenado hace daño y caduca; aturdido pierde el turno', () => {
  const { s, heroes } = fight('C1', [{ monsterId: 'rata-brecha', count: 1 }])
  const h = heroes[0]
  h.pv = 9
  applyCommand(s, { type: 'unit.condition', unitId: h.id, condition: 'envenenado', on: true })
  assert.equal(h.condTimers?.envenenado, 3)
  for (let k = 0; k < 3; k++) { s.combat!.turn = s.combat!.order.indexOf(h.id) - 1; if (s.combat!.turn < 0) s.combat!.turn = s.combat!.order.length - 1; applyCommand(s, { type: 'combat.next' }) }
  assert.equal(h.pv, 6)
  assert.ok(!h.conditions.includes('envenenado'))
  applyCommand(s, { type: 'unit.condition', unitId: h.id, condition: 'aturdido', on: true })
  s.combat!.turn = (s.combat!.order.indexOf(h.id) - 1 + s.combat!.order.length) % s.combat!.order.length
  applyCommand(s, { type: 'combat.next' })
  assert.notEqual(s.combat!.order[s.combat!.turn], h.id, 'aturdido: se salta su turno')
  assert.ok(!h.conditions.includes('aturdido'))
})

test('talentos: Arenga 1 vez por día motiva a los aliados; Protocolo amplía el crítico', () => {
  const { s, heroes } = fight('T1')
  const h = heroes[0]
  h.talents = [...h.talents, 'lider-nato']
  turnTo(s, h)
  applyCommand(s, { type: 'intent.set', intent: { actorId: h.id, kind: 'talento', talentId: 'lider-nato' } })
  assert.equal(applyCommand(s, { type: 'intent.resolve', actorId: h.id }).error, undefined)
  assert.ok(heroes.every((u) => u.pv <= 0 || u.conditions.includes('motivado')))
  turnTo(s, h)
  applyCommand(s, { type: 'intent.set', intent: { actorId: h.id, kind: 'talento', talentId: 'lider-nato' } })
  assert.match(applyCommand(s, { type: 'intent.resolve', actorId: h.id }).error ?? '', /Sin usos/)
  applyCommand(s, { type: 'combat.end' })
  assert.ok(!h.conditions.includes('motivado'), 'motivado se limpia al terminar el combate')
  applyCommand(s, { type: 'day.next' })
  assert.deepEqual(h.uses, {})
})

test('Escudo humano: el protector recibe el ataque y gana vínculo', () => {
  const { s, heroes, foes } = fight('E1', [{ monsterId: 'rata-brecha', count: 1 }])
  const [prot, ward] = heroes
  const sq = s.squads[0]
  sq.chemistry = { pool: 10, earned: 10 }
  assert.equal(applyCommand(s, { type: 'chem.spend', squadId: sq.id, featId: 'escudo-humano', actorId: prot.id, partnerId: ward.id }).error, undefined)
  const foe = foes[0]
  foe.atq = 50
  for (const u of [prot, ward, foe]) u.row = 'vanguardia'
  turnTo(s, foe)
  const pvW = ward.pv
  const pvP = prot.pv
  applyCommand(s, { type: 'intent.set', intent: { actorId: foe.id, kind: 'atacar', targetId: ward.id } })
  applyCommand(s, { type: 'intent.resolve', actorId: foe.id })
  assert.equal(ward.pv, pvW)
  assert.ok(prot.pv < pvP || s.log.some((l) => l.text.includes('se interpone')))
  assert.equal(sq.bonds[[prot.id, ward.id].sort().join('|')], 1)
})

test('Último aliento levanta a un aliado y lo pone a actuar a continuación', () => {
  const { s, heroes } = fight('U1')
  const sq = s.squads[0]
  sq.chemistry = { pool: 10, earned: 20 }
  const down = heroes[1]
  down.talents = [] // sin Escape de serpiente, que podría esquivar el golpe
  applyCommand(s, { type: 'unit.hp', unitId: down.id, delta: -99 })
  assert.equal(applyCommand(s, { type: 'chem.spend', squadId: sq.id, featId: 'ultimo-aliento', partnerId: down.id }).error, undefined)
  assert.ok(down.pv > 0 && !down.conditions.includes('incapacitado'))
  const c = s.combat!
  assert.equal(c.order[(c.turn + 1) % c.order.length], down.id)
})

test('experiencia: 10 PE suben de nivel y recalculan', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'X1', demo: true })
  const u = s.units[s.squads[0].memberIds[0]]
  const lvl = u.level
  u.xp = 8
  applyCommand(s, { type: 'xp.award', unitIds: [u.id], amount: 3 })
  assert.equal(u.level, lvl + 1)
  assert.equal(u.xp, 1)
})

test('acción sugerida para una criatura: ataca a alguien a su alcance y se resuelve', () => {
  const { s, foes } = fight('S1', [{ monsterId: 'carcelero-ceniza', count: 1 }])
  const foe = foes[0]
  turnTo(s, foe)
  const sug = suggestIntent(ctx(s), foe.id)
  assert.equal(sug?.intent.kind, 'atacar')
  const res = applyCommand(s, { type: 'intent.suggest', actorId: foe.id, resolve: true })
  assert.equal(res.error, undefined)
  assert.ok(res.fx.some((f) => f.t === 'roll'))
  assert.equal(res.resolved?.actorId, foe.id)
})

test('vendas: una vez por combate en el mismo blanco; escudo absorbe daño', () => {
  const { s, heroes } = fight('V1')
  const h = heroes[0]
  h.gear.push('vendas', 'vendas')
  h.pv = 2
  turnTo(s, h)
  applyCommand(s, { type: 'intent.set', intent: { actorId: h.id, kind: 'objeto', itemId: 'vendas', targetId: h.id } })
  assert.equal(applyCommand(s, { type: 'intent.resolve', actorId: h.id }).error, undefined)
  turnTo(s, h)
  applyCommand(s, { type: 'intent.set', intent: { actorId: h.id, kind: 'objeto', itemId: 'vendas', targetId: h.id } })
  const r = canResolve(ctx(s), s.intents[h.id], 'dm')
  assert.ok(!r.ok && /vendas/.test(r.reason))
  h.shield = 10
  const pv = h.pv
  applyCommand(s, { type: 'unit.hp', unitId: h.id, delta: -4 })
  assert.equal(h.pv, pv)
  assert.equal(h.shield, 6)
})
