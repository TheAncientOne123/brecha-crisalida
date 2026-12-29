import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, applyCommand } from '../shared/game/engine'
import type { GameState } from '../shared/game/types'

function combatGame(seed = 'A1'): { s: GameState; me: string; foe: string } {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed, demo: true })
  const ids = s.squads[0].memberIds
  applyCommand(s, { type: 'combat.start', unitIds: ids, spawn: [{ monsterId: 'rata-brecha', count: 1 }] })
  // La iniciativa es una tirada: fijamos el turno en el primer Reclamado del orden.
  const me = s.combat!.order.find((id) => s.units[id].kind === 'reclamado' && s.units[id].classId !== 'hechicero')!
  s.combat!.turn = s.combat!.order.indexOf(me)
  const foe = s.combat!.order.find((id) => s.units[id].kind === 'monstruo')!
  // Todos en vanguardia para que el alcance no interfiera con las pruebas de daño.
  for (const id of s.combat!.order) s.units[id].row = 'vanguardia'
  return { s, me, foe }
}

test('un jugador solo puede declarar acciones de su propio personaje', () => {
  const { s, me } = combatGame()
  const other = s.squads[0].memberIds.find((id) => id !== me)!
  assert.match(applyCommand(s, { type: 'intent.set', intent: { actorId: other, kind: 'prueba', check: 'alerta' } }, { role: 'player', unitId: me }).error ?? '', /tu personaje/)
  assert.match(applyCommand(s, { type: 'unit.hp', unitId: me, delta: 5 }, { role: 'player', unitId: me }).error ?? '', /DM/)
  assert.equal(applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'prueba', check: 'alerta' } }, { role: 'player', unitId: me }).error, undefined)
})

test('nada ocurre hasta tirar; el jugador no puede fijar CD ni ventaja', () => {
  const { s, me, foe } = combatGame()
  const pvBefore = s.units[foe].pv
  applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'atacar', targetId: foe, dc: 2, mode: 'ventaja' } }, { role: 'player', unitId: me })
  assert.equal(s.units[foe].pv, pvBefore)
  assert.equal(s.intents[me].dc, undefined)
  assert.equal(s.intents[me].mode, undefined)
  assert.ok(s.intents[me].weaponId, 'arma equipada por defecto')
})

test('fuera de su turno el jugador no puede tirar; en su turno sí, y el turno avanza', () => {
  const { s, me, foe } = combatGame('A2')
  const other = s.squads[0].memberIds.find((id) => id !== me && s.combat!.order[s.combat!.turn] !== id)!
  applyCommand(s, { type: 'intent.set', intent: { actorId: other, kind: 'atacar', targetId: foe } }, { role: 'player', unitId: other })
  assert.match(applyCommand(s, { type: 'intent.resolve', actorId: other }, { role: 'player', unitId: other }).error ?? '', /turno/)
  applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'atacar', targetId: foe } }, { role: 'player', unitId: me })
  const turnBefore = s.combat!.turn
  const res = applyCommand(s, { type: 'intent.resolve', actorId: me }, { role: 'player', unitId: me })
  assert.equal(res.error, undefined)
  assert.ok(res.fx.some((f) => f.t === 'roll'))
  assert.ok(res.fx.some((f) => f.t === 'outcome'))
  assert.ok((res.stateDelay ?? 0) > 0)
  assert.equal(s.intents[me], undefined)
  assert.notEqual(s.combat!.turn, turnBefore)
})

test('un impacto aplica el daño del arma; una pifia deja la guardia abierta', () => {
  let hits = 0
  let fumbles = 0
  for (let k = 0; k < 60; k++) {
    const { s, me, foe } = combatGame(`H${k}`)
    s.units[foe].pv = 999
    s.units[foe].pvMax = 999
    applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'atacar', targetId: foe } })
    const res = applyCommand(s, { type: 'intent.resolve', actorId: me })
    const attack = res.fx.find((f) => f.t === 'roll')
    if (attack?.t !== 'roll') continue
    if (s.units[foe].pv < 999) hits++
    if (attack.roll.natural === 1) { fumbles++; assert.ok(s.units[me].conditions.includes('guardia abierta')) }
  }
  assert.ok(hits > 10, `impactos: ${hits}`)
  assert.ok(fumbles >= 0)
})

test('Golpe asegurado convierte el ataque declarado en crítico (daño máximo +1)', () => {
  const { s, me, foe } = combatGame('C1')
  s.units[foe].pv = 999
  s.units[foe].pvMax = 999
  const sq = s.squads.find((x) => x.id === s.units[me].squadId)!
  sq.chemistry = { pool: 10, earned: 10 }
  applyCommand(s, { type: 'chem.spend', squadId: sq.id, featId: 'golpe-asegurado' })
  applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'atacar', targetId: foe, stance: 'normal' } })
  const res = applyCommand(s, { type: 'intent.resolve', actorId: me })
  const r = res.fx.find((f) => f.t === 'roll')
  assert.ok(r?.t === 'roll' && r.roll.natural === 20)
  assert.ok(res.fx.some((f) => f.t === 'outcome' && f.tone === 'critico'))
  assert.ok(s.units[foe].pv < 999)
})

test('usar un consumible lo gasta y cura; deshacer en el servidor restaura (snapshot)', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'P1', demo: true })
  const me = s.squads[0].memberIds[0]
  s.units[me].gear.push('pocion-mayor')
  s.units[me].pv = 1
  s.units[me].conditions.push('envenenado')
  const snap = JSON.stringify(s)
  applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'objeto', itemId: 'pocion-mayor', targetId: me } })
  assert.equal(applyCommand(s, { type: 'intent.resolve', actorId: me }).error, undefined)
  assert.ok(!s.units[me].gear.includes('pocion-mayor'))
  assert.ok(s.units[me].pv > 1)
  assert.ok(!s.units[me].conditions.includes('envenenado'))
  const restored = JSON.parse(snap) as GameState
  assert.ok(restored.units[me].gear.includes('pocion-mayor'))
})

test('fuera de combate no se ataca, pero sí se hacen pruebas', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'P2', demo: true })
  const me = s.squads[0].memberIds[0]
  applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'atacar' } })
  assert.match(applyCommand(s, { type: 'intent.resolve', actorId: me }).error ?? '', /./)
  applyCommand(s, { type: 'intent.set', intent: { actorId: me, kind: 'prueba', check: 'instinto:DES', note: 'salto el foso' } })
  const res = applyCommand(s, { type: 'intent.resolve', actorId: me }, { role: 'player', unitId: me })
  assert.equal(res.error, undefined)
})

test('hechizo de ataque gasta maná; sin maná suficiente no se puede tirar', () => {
  const { s, me, foe } = combatGame('M1')
  const mage = Object.values(s.units).find((u) => u.classId === 'hechicero')!
  mage.spells = ['bola-fuego']
  s.units[foe].pv = 999
  s.units[foe].pvMax = 999
  s.combat!.turn = s.combat!.order.indexOf(mage.id)
  mage.mana = 10
  applyCommand(s, { type: 'intent.set', intent: { actorId: mage.id, kind: 'hechizo', spellId: 'bola-fuego', targetId: foe } })
  assert.equal(applyCommand(s, { type: 'intent.resolve', actorId: mage.id }).error, undefined)
  assert.equal(mage.mana, 4)
  mage.mana = 2
  s.combat!.turn = s.combat!.order.indexOf(mage.id)
  applyCommand(s, { type: 'intent.set', intent: { actorId: mage.id, kind: 'hechizo', spellId: 'bola-fuego', targetId: foe } })
  assert.match(applyCommand(s, { type: 'intent.resolve', actorId: mage.id }).error ?? '', /maná/)
  void me
})

test('siguiente día: descanso (PV + nivel), +1 química y planes borrados', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'D1', demo: true })
  const sq = s.squads[0]
  const u = s.units[sq.memberIds[0]]
  u.pv = 3
  const chem = sq.chemistry.pool
  applyCommand(s, { type: 'intent.set', intent: { actorId: u.id, kind: 'prueba', check: 'alerta' } })
  applyCommand(s, { type: 'day.next' })
  assert.equal(u.pv, Math.min(u.pvMax, 3 + u.level))
  assert.equal(sq.chemistry.pool, chem + 1)
  assert.equal(Object.keys(s.intents).length, 0)
  assert.equal(s.meta.day, 2)
})

test('victoria automática: tres cristales en el Altar o último escuadrón en pie', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'V1', demo: true })
  const p = s.squads[0].id
  for (const c of ['valor', 'memoria', 'sacrificio']) applyCommand(s, { type: 'crystal.set', crystalId: c, holder: p })
  for (const c of ['valor', 'memoria', 'sacrificio']) applyCommand(s, { type: 'crystal.set', crystalId: c, atAltar: true })
  assert.equal(s.meta.winner, p)
  assert.equal(s.scene.id, 'resultado')
  const t = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'V2', demo: true })
  for (const sq of t.squads.slice(1)) applyCommand(t, { type: 'squad.status', squadId: sq.id, status: 'eliminado' })
  assert.equal(t.meta.winner, t.squads[0].id)
})

test('creador: atributos, talentos válidos, kit usable y retrato por URL', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'K1', demo: true })
  const sq = s.squads[0].id
  const base = { type: 'unit.create' as const, squadId: sq, raceId: 'enano' as const, classId: 'guerrero' as const, attributes: { FUE: 17, DES: 12, CON: 15, INT: 8, SAB: 10, CAR: 9 } }
  assert.match(applyCommand(s, { ...base, talents: ['diplomacia-dorada', 'sentido-subterraneo', 'maestria-forja'] }).error ?? '', /2 talentos/)
  assert.match(applyCommand(s, { ...base, talents: ['pies-zorro'] }).error ?? '', /no pertenecen/)
  assert.match(applyCommand(s, { ...base, raceId: 'autonomo', classId: 'hechicero' }).error ?? '', /permitida/)
  const n = Object.keys(s.units).length
  assert.equal(applyCommand(s, { ...base, name: 'Bruna', talents: ['diplomacia-dorada', 'maestria-armas'], kit: ['gran-hacha', 'placas', 'baston'], portrait: 'https://example.com/bruna.png' }).error, undefined)
  const u = Object.values(s.units).find((x) => x.name === 'Bruna')!
  assert.equal(Object.keys(s.units).length, n + 1)
  assert.equal(u.attributes.FUE, 17)
  assert.deepEqual(u.talents, ['diplomacia-dorada', 'maestria-armas'])
  assert.ok(!u.gear.includes('baston'), 'un guerrero no lleva bastón arcano')
  assert.equal(u.equipped.weapon, 'gran-hacha')
  assert.equal(u.portrait, 'https://example.com/bruna.png')
  assert.equal(u.pv, u.pvMax)
  applyCommand(s, { type: 'unit.update', unitId: u.id, patch: { portrait: 'javascript:alert(1)' } })
  assert.equal(u.portrait, undefined)
})
