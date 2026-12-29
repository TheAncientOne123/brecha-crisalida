/**
 * Prueba de humo de la interfaz: renderiza las pantallas principales en el servidor con partidas reales
 * (combate en curso, caídos, estados, filas) para detectar errores de ejecución sin abrir un navegador.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { createGame, applyCommand, dmView, sceneView } from '../shared/game/engine'
import { SceneStage } from '../src/components/scene/SceneStage'
import { CombatTab } from '../src/components/dm/CombatTab'
import { ChemTab } from '../src/components/dm/ChemTab'
import { MesaTab } from '../src/components/dm/MesaTab'
import { GuildTab } from '../src/components/dm/GuildTab'
import { SquadsTab } from '../src/components/dm/SquadsTab'
import { DungeonTab } from '../src/components/dm/DungeonTab'
import { UnitDetail } from '../src/components/dm/common'
import { ActionComposer } from '../src/components/action/ActionComposer'
import type { View } from '../src/net/useGame'

;(globalThis as Record<string, unknown>).location ??= { host: 'localhost:5175', origin: 'http://localhost:5175', search: '' }
const send = () => {}

function battle() {
  const s = createGame({ campaign: 't', venueId: 'valle-ceniza', seed: 'UI1', demo: true })
  const ids = s.squads[0].memberIds
  applyCommand(s, { type: 'combat.start', unitIds: ids, spawn: [{ monsterId: 'carcelero-ceniza', count: 1 }, { monsterId: 'rata-brecha', count: 2 }], label: 'Prueba', biome: 'ruinas' })
  const [a, b] = ids.map((id) => s.units[id])
  a.talents = []
  applyCommand(s, { type: 'unit.hp', unitId: a.id, delta: -99 })
  applyCommand(s, { type: 'unit.condition', unitId: b.id, condition: 'envenenado', on: true })
  b.talents = [...b.talents, 'lider-nato']
  s.squads[0].chemistry = { pool: 12, earned: 20 }
  return { s, a, b }
}

test('la escena de combate se dibuja con filas, caídos, estados y terreno', () => {
  const { s } = battle()
  const html = renderToString(h(SceneStage, { view: sceneView(s) as unknown as View }))
  assert.match(html, /Vanguardia/)
  assert.match(html, /ccard-dying/)
  assert.match(html, /Envenenado/)
  assert.match(html, /Ruinas/)
})

test('la consola: combate en curso, preparar combate y demás pestañas', () => {
  const { s, b } = battle()
  const view = dmView(s) as unknown as View
  const live = renderToString(h(CombatTab, { view, send }))
  assert.match(live, /Unir participantes/)
  assert.match(live, /Turno automático|Ayuda del DM/)
  for (const Tab of [ChemTab, MesaTab, GuildTab, SquadsTab, DungeonTab]) assert.ok(renderToString(h(Tab, { view, send })).length > 200)
  assert.match(renderToString(h(UnitDetail, { u: s.units[b.id], view, send, onClose: send })), /Envenenado/)
  applyCommand(s, { type: 'combat.end' })
  const setup = renderToString(h(CombatTab, { view: dmView(s) as unknown as View, send }))
  assert.match(setup, /Escuadrón completo/)
  assert.match(setup, /¿Dónde\?/)
})

test('el panel de acción explica alcance, talentos y bloqueos', () => {
  const { s, a, b } = battle()
  const foe = Object.values(s.units).find((u) => u.monsterId === 'carcelero-ceniza')!
  s.combat!.turn = s.combat!.order.indexOf(b.id)
  applyCommand(s, { type: 'intent.set', intent: { actorId: b.id, kind: 'atacar', targetId: foe.id } })
  const view = dmView(s) as unknown as View
  const html = renderToString(h(ActionComposer, { view, actorId: b.id, role: 'player', send }))
  assert.match(html, /Posición/)
  assert.match(html, /Talento/)
  assert.match(html, /Socorrer/)
  const downHtml = renderToString(h(ActionComposer, { view, actorId: a.id, role: 'player', send }))
  assert.match(downHtml, /incapacitado/)
  const dmHtml = renderToString(h(ActionComposer, { view, actorId: foe.id, role: 'dm', send }))
  assert.match(dmHtml, /Jugar turno/)
})
