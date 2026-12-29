import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, applyCommand, sceneView, playerView } from '../shared/game/engine'
import { generateDungeon } from '../shared/gen/dungeon'
import { generateSquad } from '../shared/gen/squad'
import { roll } from '../shared/game/dice'
import { ITEMS, canUse, itemById } from '../shared/catalog/equipment'
import { THEMES } from '../shared/catalog/dungeons'

test('la misma semilla genera la misma catacumba', () => {
  const a = generateDungeon({ seed: 'ABC', theme: 'forja', crystalId: 'valor', difficulty: 2, size: 'media' })
  const b = generateDungeon({ seed: 'ABC', theme: 'forja', crystalId: 'valor', difficulty: 2, size: 'media' })
  assert.deepEqual(a, b)
})

test('toda catacumba tiene entrada, jefe, relicario, puzzle y guardián; las puertas forman un árbol conexo', () => {
  for (const t of THEMES) for (const size of ['pequeña', 'media', 'grande'] as const) for (let i = 0; i < 15; i++) {
    const d = generateDungeon({ seed: `S${i}`, theme: t.id, crystalId: 'valor', difficulty: ((i % 3) + 1) as 1 | 2 | 3, size })
    const kinds = d.rooms.map((r) => r.kind)
    for (const k of ['entrada', 'jefe', 'cristal', 'puzzle', 'medio'] as const) assert.ok(kinds.includes(k), `${t.id}/${size}/S${i} sin ${k}`)
    assert.equal(d.doors.length, d.rooms.length - 1)
    const seen = new Set([d.rooms[0].id]); let grew = true
    while (grew) { grew = false; for (const x of d.doors) { if (seen.has(x.a) && !seen.has(x.b)) { seen.add(x.b); grew = true } if (seen.has(x.b) && !seen.has(x.a)) { seen.add(x.a); grew = true } } }
    assert.equal(seen.size, d.rooms.length)
    const boss = d.rooms.find((r) => r.kind === 'jefe')!
    assert.equal(boss.enemies[0].monsterId, t.bossId)
  }
})

test('escuadrones NPC respetan clases permitidas y competencias de equipo', () => {
  for (const diff of ['facil', 'normal', 'dificil', 'elite', 'legendario'] as const) for (let i = 0; i < 20; i++) {
    const { squad, units } = generateSquad({ seed: `X${i}`, difficulty: diff })
    assert.equal(squad.memberIds.length, units.length)
    for (const u of units) {
      assert.ok(!(u.classId === 'hechicero' && u.raceId === 'autonomo'), 'autónomo hechicero')
      assert.ok(u.pvMax >= 1 && u.def >= 10)
      for (const id of [u.equipped.weapon, u.equipped.armor, u.equipped.offhand].filter(Boolean) as string[]) {
        const it = itemById(id); assert.ok(it, `objeto ${id} inexistente`); assert.ok(canUse(it!, u.classId!), `${u.classId} no puede usar ${id}`)
      }
    }
  }
})

test('dados: ventaja conserva el mayor, enfatizado el más lejano a 10, crítico y pifia', () => {
  let i = 0; const seq = [0.1, 0.9]; const rand = () => seq[i++ % 2]
  const v = roll('1d20+2', { mode: 'ventaja', rand })!
  assert.equal(v.natural, 19); assert.equal(v.total, 21); assert.equal(v.dice.filter((d) => d.kept).length, 1)
  i = 0; const d = roll('1d20', { mode: 'desventaja', rand })!
  assert.equal(d.natural, 3)
  assert.equal(roll('1d20', { forceD20: 20 })!.outcome, 'critico')
  assert.equal(roll('2d6+1x'), null)
})

test('química: Golpe asegurado fuerza un 20 en la siguiente tirada del escuadrón', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'T1', demo: true })
  const sq = s.squads.find((x) => x.kind === 'jugadores')!
  sq.chemistry = { pool: 10, earned: 10 }
  assert.equal(applyCommand(s, { type: 'chem.spend', squadId: sq.id, featId: 'golpe-asegurado' }).error, undefined)
  assert.equal(sq.chemistry.pool, 6)
  const r = applyCommand(s, { type: 'roll', formula: '1d20+1', actorId: sq.memberIds[0] })
  const fx = r.fx.find((f) => f.t === 'roll'); assert.ok(fx && fx.t === 'roll' && fx.roll.natural === 20)
  assert.equal(sq.pending, undefined)
  assert.match(applyCommand(s, { type: 'chem.spend', squadId: sq.id, featId: 'leyenda' }).error ?? '', /Sintonía/)
})

test('gremios: la reputación con un gremio arrastra a sus rivales', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'T2', demo: true })
  const id = s.squads.find((x) => x.kind === 'jugadores')!.id
  applyCommand(s, { type: 'rep.adjust', squadId: id, guild: 'verde', rep: 20 })
  assert.equal(s.reps[id].rep.verde, 20); assert.equal(s.reps[id].rep.rojo, -10)
  applyCommand(s, { type: 'rep.adjust', squadId: id, guild: 'morado', favors: 5 })
  assert.equal(applyCommand(s, { type: 'rep.boon', squadId: id, boonId: 'm-pacto' }).error, undefined)
  assert.equal(s.reps[id].macula, 2); assert.equal(s.reps[id].favors.morado, 1)
})

test('la pantalla escénica no recibe secretos', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'T3', demo: true })
  s.claims['TOKEN-zq81xx'] = { unitId: Object.keys(s.units)[0], player: 'Ana' }
  const v = sceneView(s)
  const json = JSON.stringify(v)
  assert.ok(!json.includes('TOKEN-zq81xx'), 'token de jugador filtrado')
  for (const d of v.dungeons) { assert.equal(d.rooms.length, 1); assert.equal(d.rooms[0].dmNote, '') }
  assert.ok(v.squads.filter((q) => q.kind === 'npc').every((q) => q.hex.q === -99))
  assert.ok(Object.values(v.units).every((u) => u.crime === undefined && u.notesDm === undefined))
  const me = s.squads[0].memberIds[0]
  assert.equal(playerView(s, me).me?.id, me)
})

test('combate: orden por iniciativa, daño, incapacitado y fin limpia monstruos', () => {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'T4', demo: true })
  const ids = s.squads[0].memberIds
  applyCommand(s, { type: 'combat.start', unitIds: ids, spawn: [{ monsterId: 'rata-brecha', count: 3 }] })
  assert.equal(s.combat!.order.length, ids.length + 3)
  applyCommand(s, { type: 'unit.hp', unitId: ids[0], delta: -999 })
  assert.equal(s.units[ids[0]].pv, 0); assert.ok(s.units[ids[0]].conditions.includes('incapacitado'))
  applyCommand(s, { type: 'combat.end', outcome: 'victoria' })
  assert.equal(Object.values(s.units).filter((u) => u.kind === 'monstruo').length, 0)
  assert.equal(s.scene.id, 'resultado')
})

test('catálogo: ids únicos', () => {
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length)
})
