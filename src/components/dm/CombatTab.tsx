import { useState } from 'react'
import { UnitRow, UnitDetail, type TabProps } from './common'
import { MONSTERS, type Rank } from '../../../shared/catalog/monsters'
import { BIOMES, biomeById, type BiomeId } from '../../../shared/catalog/arena'
import { ActionComposer } from '../action/ActionComposer'
import { ItemName, Hint } from '../ui/bits'
import { ROWS, rowOf, terrainText, actBlock } from '../../../shared/game/actions'
import type { Row } from '../../../shared/game/types'

const RANKS: { id: Rank | 'todos'; label: string }[] = [
  { id: 'todos', label: 'Todas' }, { id: 'minion', label: 'Minions (débiles, en grupo)' }, { id: 'medio', label: 'Medios (rival serio)' }, { id: 'jefe', label: 'Jefes' },
]

/** Selector de criaturas: rango → criatura → cantidad. */
function MonsterPicker({ onAdd, label = '+ Añadir' }: { onAdd: (monsterId: string, count: number) => void; label?: string }) {
  const [rank, setRank] = useState<Rank | 'todos'>('todos')
  const [mon, setMon] = useState(MONSTERS[0].id)
  const [count, setCount] = useState(1)
  const options = MONSTERS.filter((m) => rank === 'todos' || m.rank === rank)
  const monId = options.some((m) => m.id === mon) ? mon : options[0]?.id
  return (
    <>
      <div className="row wrap">
        {RANKS.map((r) => <button key={r.id} className={`btn xs ${rank === r.id ? 'on' : 'ghost'}`} onClick={() => setRank(r.id)}>{r.label}</button>)}
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <select className="input grow" value={monId} onChange={(e) => setMon(e.target.value)} aria-label="Criatura">{options.map((m) => <option key={m.id} value={m.id}>{m.glyph} {m.name} · PV {m.pv} · DEF {m.def} · ATQ +{m.atq}</option>)}</select>
        <input className="input" type="number" min={1} max={12} value={count} onChange={(e) => setCount(Math.max(1, Math.min(12, Number(e.target.value) || 1)))} style={{ width: 60 }} aria-label="Cantidad" />
        <button className="btn sm" onClick={() => monId && onAdd(monId, count)}>{label}</button>
      </div>
    </>
  )
}

/** Escuadrones con casilla «Escuadrón completo» y selección individual. */
function SquadPicker({ view, picked, setPicked, exclude }: Pick<TabProps, 'view'> & { picked: Set<string>; setPicked: (f: (p: Set<string>) => Set<string>) => void; exclude?: Set<string> }) {
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  return (
    <div className="pick-squads">
      {view.squads.filter((s) => s.status === 'activo').map((s) => {
        const members = s.memberIds.map((id) => view.units[id]).filter((u) => u && !exclude?.has(u.id))
        if (!members.length) return null
        const able = members.filter((u) => u.pv > 0 && !u.conditions.includes('muerto'))
        const n = able.filter((u) => picked.has(u.id)).length
        const all = able.length > 0 && n === able.length
        const some = n > 0 && !all
        const setAll = (on: boolean) => setPicked((p) => { const x = new Set(p); able.forEach((u) => (on ? x.add(u.id) : x.delete(u.id))); return x })
        return (
          <div key={s.id} className={`pick-squad ${n ? 'has' : ''}`} style={{ ['--sq' as string]: s.color }}>
            <label className="pick-squad-head">
              <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = some }} disabled={!able.length} onChange={() => setAll(!all)} />
              <span className="psq-name">{s.sigil} {s.name}</span>
              <span className="psq-tag">{s.kind === 'jugadores' ? 'Jugadores' : 'NPC'}</span>
              <span className="psq-all">Escuadrón completo</span>
              <span className="psq-count">{all ? `Los ${able.length}` : n ? `${n} de ${able.length}` : 'Nadie'}</span>
            </label>
            <div className="pick-members">
              {members.map((u) => {
                const on = picked.has(u.id)
                const out = u.pv === 0 || u.conditions.includes('muerto')
                return (
                  <button key={u.id} type="button" className={`pick-member ${on ? 'on' : ''}`} disabled={out} aria-pressed={on} onClick={() => toggle(u.id)} title={out ? 'No puede combatir (0 PV)' : on ? 'Quitar' : 'Añadir'}>
                    <span className="pm-check">{on ? '✓' : ''}</span>
                    <span className="pm-glyph">{u.glyph}</span>
                    <span className="pm-text"><b>{u.name}</b><small>{u.conditions.includes('muerto') ? 'Muerto' : u.pv === 0 ? 'Incapacitado' : `PV ${u.pv}/${u.pvMax}`}{u.player ? ` · ${u.player}` : ''}</small></span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function CombatTab({ view, send }: TabProps) {
  const [open, setOpen] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [joining, setJoining] = useState(false)
  const [spawn, setSpawn] = useState<{ monsterId: string; count: number }[]>([])
  const [label, setLabel] = useState('')
  const [place, setPlace] = useState<'auto' | BiomeId | 'catacumba'>('auto')
  const c = view.combat
  const openUnit = open ? view.units[open] : undefined

  if (c) {
    const active = c.order[c.turn]
    const activeU = view.units[active]
    const move = (id: string, dir: -1 | 1) => {
      const order = [...c.order]
      const i = order.indexOf(id)
      const j = i + dir
      if (j < 0 || j >= order.length) return
      ;[order[i], order[j]] = [order[j], order[i]]
      send({ type: 'combat.order', order })
    }
    const inCombat = new Set(c.order)
    return (
      <div className="combat-tab">
        <section className="panel">
          <div className="spread wrap">
            <h3>{c.label} · Asalto {c.round}</h3>
            <div className="row wrap">
              <button className="btn primary" onClick={() => send({ type: 'combat.next' })} title="Termina el turno actual sin tirar (los estados corren al empezar el siguiente)">Siguiente turno ▶</button>
              <button className="btn heal sm" onClick={() => send({ type: 'combat.end', outcome: 'victoria' })} title="Cierra el combate, reparte botín y muestra VICTORIA en pantalla">Victoria</button>
              <button className="btn danger sm" onClick={() => send({ type: 'combat.end', outcome: 'derrota' })} title="Cierra el combate y muestra DERROTA">Derrota</button>
              <button className="btn ghost sm" onClick={() => send({ type: 'combat.end' })} title="Cierra el combate sin pantalla de resultado ni botín">Terminar sin escena</button>
            </div>
          </div>
          <div className="terrain-chip" style={{ ['--b' as string]: c.biome ? biomeById(c.biome).color : '#6b3fc2' }}>{c.biome ? biomeById(c.biome).glyph || '⬡' : '⛩'} {terrainText(c.biome)}</div>
          <Hint>El orden es la iniciativa (1d20 + DES). ▲▼ reordena, «Turno» se lo da a esa unidad. ⚔/🏹 cambia su fila: desde la retaguardia solo se ataca a distancia, y la retaguardia está protegida mientras su vanguardia aguante. Los estados descuentan un turno al empezar el turno de cada uno.</Hint>
          <div className="unit-list">
            {c.order.map((id) => view.units[id]).filter(Boolean).map((u, i) => {
              const r = rowOf(u)
              const blocked = actBlock(u)
              return (
                <div key={u.id} className={`init-row ${u.id === active ? 'active' : ''}`}>
                  <div className="init-ctl">
                    <span className="init-num mono" title="Tirada de iniciativa">{Math.floor(c.init?.[u.id] ?? 0)}</span>
                    <button className="btn xs ghost" disabled={i === 0} onClick={() => move(u.id, -1)} aria-label="Subir">▲</button>
                    <button className="btn xs ghost" disabled={i === c.order.length - 1} onClick={() => move(u.id, 1)} aria-label="Bajar">▼</button>
                  </div>
                  <UnitRow u={u} send={send} active={u.id === active} onOpen={() => setOpen(u.id)} />
                  <div className="init-actions">
                    <button className={`btn xs row-btn ${r}`} onClick={() => send({ type: 'combat.row', unitId: u.id, row: (r === 'vanguardia' ? 'retaguardia' : 'vanguardia') as Row })} title={`${ROWS[r].name}: ${ROWS[r].desc} Clic para cambiar.`}>{ROWS[r].icon} {ROWS[r].name}</button>
                    {u.id !== active && <button className="btn xs ghost" onClick={() => send({ type: 'combat.turn', unitId: u.id })} title={blocked ?? 'Darle el turno ahora'}>Turno</button>}
                    <button className="btn xs ghost" onClick={() => { if (u.kind === 'reclamado' || confirm(`¿Sacar a ${u.name}? Las criaturas desaparecen.`)) send({ type: 'combat.leave', unitId: u.id }) }} title="Sacar del combate (huye, se retira…)">Sacar</button>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="join-box">
            <button className="btn sm" onClick={() => setJoining((j) => !j)}>{joining ? 'Cerrar' : '+ Unir participantes'}</button>
            <span className="muted small">Personajes que llegan tarde o criaturas de refuerzo. Tiran iniciativa y entran en su puesto sin cambiar a quién le toca.</span>
          </div>
          {joining && (
            <div className="join-panel">
              <SquadPicker view={view} picked={picked} setPicked={setPicked} exclude={inCombat} />
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn sm primary" disabled={!picked.size} onClick={() => { send({ type: 'combat.join', unitIds: [...picked] }); setPicked(new Set()) }}>Unir {picked.size || ''} al combate</button>
              </div>
              <h4 style={{ marginTop: 10 }}>Refuerzos de criaturas</h4>
              <MonsterPicker label="Traer" onAdd={(monsterId, count) => send({ type: 'combat.spawn', monsterId, count })} />
            </div>
          )}
        </section>
        {activeU && (
          <section className="panel">
            <h3>Turno de {activeU.name}{activeU.player ? ` · lo juega ${activeU.player}` : ''}</h3>
            <p className="muted small">{activeU.player ? 'El jugador declara y tira desde su celular. Puedes ajustar la CD o la ventaja, o tirar tú por él.' : 'Criatura o NPC: «⚡ Jugar turno» elige el mejor ataque a su alcance y tira. «✨ Sugerir» solo rellena el plan para que lo revises.'}</p>
            <ActionComposer view={view} actorId={active} role="dm" send={send} compact />
          </section>
        )}
        {openUnit && <UnitDetail u={openUnit} view={view} send={send} onClose={() => setOpen(null)} />}
      </div>
    )
  }

  const pickedUnits = [...picked].map((id) => view.units[id]).filter(Boolean)
  const creatureCount = spawn.reduce((a, s) => a + s.count, 0)
  const canStart = pickedUnits.length > 0 || creatureCount > 0
  const startLabel = [pickedUnits.length && `${pickedUnits.length} combatiente${pickedUnits.length > 1 ? 's' : ''}`, creatureCount && `${creatureCount} criatura${creatureCount > 1 ? 's' : ''}`].filter(Boolean).join(' + ')
  const firstSq = view.squads.find((s) => pickedUnits.some((u) => u.squadId === s.id))
  const autoCell = firstSq ? view.arena.cells.find((x) => x.q === firstSq.hex.q && x.r === firstSq.hex.r) : undefined
  const inDungeon = view.scene.id === 'dungeon'
  const autoBiome: BiomeId | undefined = inDungeon ? undefined : autoCell?.biome
  const chosenBiome = place === 'auto' ? autoBiome : place === 'catacumba' ? undefined : place
  return (
    <div className="combat-tab">
      <SpoilsPanel view={view} send={send} />
      <section className="panel">
        <h3>Preparar combate</h3>
        <p className="muted small">Al iniciar, cada participante tira iniciativa (1d20 + DES) y se coloca en su fila: armas a distancia y lanzadores detrás, el resto delante. Todo se puede cambiar después.</p>

        <div className="setup-step"><span className="step-n">1</span><div><b>¿Quién pelea?</b><p className="muted small">Marca <b>Escuadrón completo</b> para meter a todos sus miembros, o toca a cada personaje por separado.</p></div></div>
        <SquadPicker view={view} picked={picked} setPicked={setPicked} />

        <div className="setup-step"><span className="step-n">2</span><div><b>Criaturas (opcional)</b><p className="muted small">Filtra por rango, elige cuántas y pulsa Añadir.</p></div></div>
        <MonsterPicker onAdd={(monsterId, count) => setSpawn((s) => [...s, { monsterId, count }])} />

        <div className="setup-step"><span className="step-n">3</span><div><b>¿Dónde?</b><p className="muted small">El terreno puede dar bonos (pantano, ruinas, bioma tóxico). Por defecto, la zona del mapa donde está el primer escuadrón.</p></div></div>
        <div className="row wrap">
          <select className="input" value={place} onChange={(e) => setPlace(e.target.value as typeof place)} aria-label="Terreno">
            <option value="auto">Automático · {inDungeon ? 'catacumba' : autoBiome ? biomeById(autoBiome).name : 'elige combatientes'}</option>
            <option value="catacumba">Catacumba</option>
            {BIOMES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <span className="small muted">{terrainText(chosenBiome)}</span>
        </div>

        <div className="setup-step"><span className="step-n">4</span><div><b>Revisar e iniciar</b><p className="muted small">Toca cualquier nombre para quitarlo.</p></div></div>
        <div className="setup-summary">
          {!canStart && <p className="muted small" style={{ margin: 0 }}>Aún no hay nadie en el combate.</p>}
          {pickedUnits.length > 0 && (
            <div className="row wrap">
              <span className="dim small">Combatientes:</span>
              {pickedUnits.map((u) => <button key={u.id} className="chip" onClick={() => setPicked((p) => { const n = new Set(p); n.delete(u.id); return n })} title="Quitar">{u.glyph} {u.name} ✕</button>)}
              <button className="btn xs ghost" onClick={() => setPicked(new Set())}>Quitar todos</button>
            </div>
          )}
          {spawn.length > 0 && (
            <div className="row wrap">
              <span className="dim small">Criaturas:</span>
              {spawn.map((s, i) => { const m = MONSTERS.find((x) => x.id === s.monsterId); return <button key={i} className="chip" onClick={() => setSpawn((sp) => sp.filter((_, j) => j !== i))} title="Quitar">{m?.glyph} {m?.name} ×{s.count} ✕</button> })}
            </div>
          )}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <input className="input grow" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nombre del combate (opcional): «Emboscada en las salinas»" />
          <button className="btn primary" disabled={!canStart} onClick={() => { send({ type: 'combat.start', unitIds: [...picked], spawn, label: label || undefined, biome: place === 'auto' ? undefined : place }); setPicked(new Set()); setSpawn([]); setLabel('') }}>⚔ Iniciar combate{startLabel ? ` · ${startLabel}` : ''}</button>
        </div>
      </section>
    </div>
  )
}

/** Botín de las criaturas derrotadas, pendiente de repartir. Se puede dar a cualquier Reclamado vivo. */
function SpoilsPanel({ view, send }: TabProps) {
  const [to, setTo] = useState('')
  if (!view.spoils?.length) return null
  const groups = view.squads.map((s) => ({ s, units: s.memberIds.map((id) => view.units[id]).filter((u) => u && !u.conditions.includes('muerto')) })).filter((g) => g.units.length)
  const target = to || groups[0]?.units[0]?.id
  return (
    <section className="panel">
      <div className="spread"><h3>Botín por repartir</h3>
        <select className="input" value={target} onChange={(e) => setTo(e.target.value)} aria-label="Para quién">
          {groups.map((g) => <optgroup key={g.s.id} label={g.s.name}>{g.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</optgroup>)}
        </select>
      </div>
      <Hint>Elige a quién y pulsa Entregar. Descartar lo pierde (se puede deshacer).</Hint>
      {view.spoils.map((sp, i) => (
        <div key={i} className="spread gear-row">
          <span><ItemName id={sp.itemId} showTier /> <span className="dim small">· de {sp.from}</span></span>
          <span className="row">
            <button className="btn xs" disabled={!target} onClick={() => send({ type: 'spoils.give', index: i, unitId: target })}>Entregar</button>
            <button className="btn xs ghost" onClick={() => send({ type: 'spoils.discard', index: i })}>Descartar</button>
          </span>
        </div>
      ))}
    </section>
  )
}
