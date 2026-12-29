import { useState } from 'react'
import { UnitRow, UnitDetail, type TabProps } from './common'
import { Hint } from '../ui/bits'
import { CharacterCreator } from './CharacterCreator'
import { DIFFICULTIES, type Difficulty } from '../../../shared/game/types'
import { RACES, CLASSES, type ClassId, type RaceId } from '../../../shared/lore/lore'
import { syncLevel } from '../../../shared/catalog/chemistry'
import { DIFF_PROFILE } from '../../../shared/gen/squad'

export function SquadsTab({ view, send }: TabProps) {
  const [open, setOpen] = useState<string | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const [diff, setDiff] = useState<Difficulty>('normal')
  const [size, setSize] = useState(4)
  const [newSquad, setNewSquad] = useState('')
  const [addTo, setAddTo] = useState<string | null>(null)
  const [race, setRace] = useState<RaceId>('humano')
  const [cls, setCls] = useState<ClassId>('guerrero')
  const [uname, setUname] = useState('')
  const allowed = CLASSES.find((c) => c.id === cls)?.allowedRaces ?? []
  const openUnit = open ? view.units[open] : undefined
  return (
    <div className="squads">
      <section className="panel">
        <h3>Generar escuadrón NPC</h3>
        <Hint>La dificultad decide nivel, atributos, equipo, química inicial y tácticas. «+ Crear Reclamado» abre el creador completo; «+ Rápido» genera uno al azar. Clic en un personaje para editar su ficha.</Hint>
        <div className="row wrap">
          {DIFFICULTIES.map((d) => <button key={d.id} className={`btn sm ${diff === d.id ? 'on' : 'ghost'}`} style={{ color: d.color }} onClick={() => setDiff(d.id)}>{d.name}</button>)}
          <label className="row">Tamaño <input className="input" type="number" min={2} max={6} value={size} onChange={(e) => setSize(Number(e.target.value))} style={{ width: 56 }} /></label>
          <button className="btn primary sm" onClick={() => send({ type: 'squad.generate', difficulty: diff, size })}>Generar</button>
        </div>
        <p className="muted small">Nivel {DIFF_PROFILE[diff].level.join('–')} · atributos {DIFF_PROFILE[diff].attr} · equipo {DIFF_PROFILE[diff].tiers.map(([t]) => t).join('/')} · {DIFF_PROFILE[diff].tactics}</p>
        <div className="row" style={{ marginTop: 8 }}>
          <input className="input grow" value={newSquad} onChange={(e) => setNewSquad(e.target.value)} placeholder="Nuevo escuadrón de jugadores…" />
          <button className="btn sm" disabled={!newSquad} onClick={() => { send({ type: 'squad.create', name: newSquad, representative: 'Representante' }); setNewSquad('') }}>Crear</button>
        </div>
      </section>

      {view.squads.map((s) => {
        const lvl = syncLevel(s.chemistry.earned)
        const d = DIFFICULTIES.find((x) => x.id === s.difficulty)
        return (
          <section key={s.id} className={`panel squad-panel ${s.status}`} style={{ ['--c' as string]: s.color }}>
            <div className="spread">
              <div className="row">
                <input className="input sigil-input" defaultValue={s.sigil} maxLength={2} onBlur={(e) => send({ type: 'squad.update', squadId: s.id, patch: { sigil: e.target.value } })} />
                <input className="input name-input" defaultValue={s.name} onBlur={(e) => send({ type: 'squad.update', squadId: s.id, patch: { name: e.target.value } })} />
                <input type="color" className="color-input" defaultValue={s.color} onBlur={(e) => send({ type: 'squad.update', squadId: s.id, patch: { color: e.target.value } })} />
                {s.kind === 'npc' ? <span className="chip" style={{ color: d?.color }}>NPC · {d?.name}</span> : <span className="chip">Jugadores</span>}
                <span className="chip">⟡ {s.chemistry.pool} · {lvl.name}</span>
                {s.status === 'eliminado' && <span className="chip danger-chip">Eliminado</span>}
              </div>
              <div className="row">
                <button className="btn xs primary" onClick={() => setCreating(s.id)}>+ Crear Reclamado</button>
                <button className="btn xs" onClick={() => setAddTo(addTo === s.id ? null : s.id)} title="Generar uno rápido al azar">+ Rápido</button>
                <button className="btn xs ghost" onClick={() => { if (confirm(`¿Borrar ${s.name} y sus miembros?`)) send({ type: 'squad.remove', squadId: s.id }) }}>Borrar</button>
              </div>
            </div>
            {s.kind === 'jugadores' && (
              <div className="row" style={{ marginTop: 6 }}>
                <span className="muted">Representante</span>
                <input className="input" defaultValue={s.representative?.name ?? ''} placeholder="Nombre del mago" onBlur={(e) => send({ type: 'squad.update', squadId: s.id, patch: { representative: { name: e.target.value, mod: s.representative?.mod ?? 0, player: s.representative?.player } } })} />
                <label className="row muted">Mod. social <input className="input" type="number" defaultValue={s.representative?.mod ?? 0} style={{ width: 56 }} onBlur={(e) => send({ type: 'squad.update', squadId: s.id, patch: { representative: { name: s.representative?.name ?? 'Representante', mod: Number(e.target.value) || 0 } } })} /></label>
              </div>
            )}
            {s.tactics && <p className="muted small">Tácticas: {s.tactics}</p>}
            <XpBar squadId={s.id} names={s.memberIds.map((id) => view.units[id]).filter((u) => u && !u.conditions.includes('muerto')).map((u) => u.id)} send={send} />
            {addTo === s.id && (
              <div className="add-unit row wrap">
                <select className="input" value={cls} onChange={(e) => setCls(e.target.value as ClassId)}>{CLASSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <select className="input" value={race} onChange={(e) => setRace(e.target.value as RaceId)}>{RACES.map((r) => <option key={r.id} value={r.id} disabled={!allowed.includes(r.id)}>{r.name}</option>)}</select>
                <input className="input" value={uname} onChange={(e) => setUname(e.target.value)} placeholder="Nombre (vacío = generado)" />
                <button className="btn sm primary" disabled={!allowed.includes(race)} onClick={() => { send({ type: 'unit.create', squadId: s.id, raceId: race, classId: cls, name: uname }); setUname('') }}>Crear</button>
                <span className="dim small">Atributos 3d6 asignados según la clase, 2 talentos de raza y 1 de clase y equipo inicial. Después todo es editable.</span>
              </div>
            )}
            <div className="unit-list">
              {s.memberIds.map((id) => view.units[id]).filter(Boolean).map((u) => <UnitRow key={u.id} u={u} send={send} onOpen={() => setOpen(u.id)} />)}
            </div>
          </section>
        )
      })}
      {openUnit && <UnitDetail u={openUnit} view={view} send={send} onClose={() => setOpen(null)} />}
      {creating && <CharacterCreator squadId={creating} send={send} onClose={() => setCreating(null)} />}
    </div>
  )
}

/** Experiencia de fin de sesión: 0–3 PE por sesión; 10 PE = 1 nivel. */
function XpBar({ squadId, names, send }: { squadId: string; names: string[]; send: TabProps['send'] }) {
  if (!names.length) return null
  return (
    <div className="xp-bar row wrap" data-squad={squadId}>
      <span className="muted small">Experiencia al escuadrón:</span>
      {[1, 2, 3].map((n) => <button key={n} className="btn xs" onClick={() => send({ type: 'xp.award', unitIds: names, amount: n, reason: 'fin de sesión' })}>+{n} PE a todos</button>)}
      <span className="dim small">Regla: 0–3 PE por sesión, 10 PE = 1 nivel (sube solo y recalcula ATQ, maná e instinto). Para uno solo: abre su ficha.</span>
    </div>
  )
}
