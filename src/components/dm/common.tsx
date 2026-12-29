import { useState } from 'react'
import type { Command } from '../../../shared/game/engine'
import type { Unit } from '../../../shared/game/types'
import type { View } from '../../net/useGame'
import { Bar, Portrait, unitSubtitle, ItemName, signed, CondChips } from '../ui/bits'
import { MANUAL_CONDITIONS } from '../../../shared/game/conditions'
import { talentRule, KIND_LABEL } from '../../../shared/game/talents'
import { itemById, ITEMS, canUse, tierById } from '../../../shared/catalog/equipment'
import { monsterById } from '../../../shared/catalog/monsters'
import { ATTRS, ATTR_NAMES, raceById, classById, HECHICERO_RACE_TALENTS, type AttrKey } from '../../../shared/lore/lore'
import type { RollMode } from '../../../shared/game/dice'

export interface TabProps { view: View; send: (c: Command) => void }


/** Fila compacta de unidad con control de vida inmediato. */
export function UnitRow({ u, send, active, onOpen, extra }: { u: Unit; send: TabProps['send']; active?: boolean; onOpen?: () => void; extra?: React.ReactNode }) {
  const [amt, setAmt] = useState('')
  const apply = (sign: 1 | -1) => {
    const n = Number(amt)
    if (!n) return
    send({ type: 'unit.hp', unitId: u.id, delta: sign * Math.abs(n) })
    setAmt('')
  }
  return (
    <div className={`urow ${active ? 'active' : ''} ${u.pv === 0 ? 'down' : ''}`}>
      <button className="urow-id" onClick={onOpen} title="Ver ficha">
        <Portrait u={u} size={34} />
        <div className="grow">
          <div className="urow-name">{u.name}{u.player && <span className="urow-player"> · {u.player}</span>}</div>
          <div className="urow-sub">{unitSubtitle(u)} · DEF {u.def} · ATQ {signed(u.atq)}{u.damage ? ` · ${u.damage}` : ''}</div>
        </div>
      </button>
      <div className="urow-hp">
        <div className="spread mono"><span>{u.pv}/{u.pvMax}</span>{u.mana !== null && <span className="manatxt">{u.mana}/{u.manaMax}</span>}</div>
        <Bar value={u.pv} max={u.pvMax} height={7} />
      </div>
      <div className="urow-ctl">
        <button className="btn xs danger" onClick={() => send({ type: 'unit.hp', unitId: u.id, delta: -5 })}>−5</button>
        <button className="btn xs danger" onClick={() => send({ type: 'unit.hp', unitId: u.id, delta: -1 })}>−1</button>
        <input className="input amt" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') apply(e.shiftKey ? 1 : -1) }} placeholder="±" title="Enter = daño · Shift+Enter = curar" />
        <button className="btn xs heal" onClick={() => send({ type: 'unit.hp', unitId: u.id, delta: 1 })}>+1</button>
        <button className="btn xs heal" onClick={() => send({ type: 'unit.hp', unitId: u.id, delta: 5 })}>+5</button>
      </div>
      {(u.conditions.length > 0 || !!u.shield) && <div className="urow-conds"><CondChips u={u} small onRemove={(c) => send({ type: 'unit.condition', unitId: u.id, condition: c, on: false })} /></div>}
      {u.conditions.includes('incapacitado') && !u.conditions.includes('estable') && (
        <div className="urow-life">
          <span className="bad small">✚ Se desangra{u.dying ? `: ${u.dying} asaltos` : ''}</span>
          <button className="btn xs heal" onClick={() => send({ type: 'unit.life', unitId: u.id, state: 'estable' })} title="Deja de desangrarse (sigue a 0 PV)">Estabilizar</button>
          <button className="btn xs danger" onClick={() => send({ type: 'unit.life', unitId: u.id, state: 'muerto' })}>Muere</button>
        </div>
      )}
      {u.conditions.includes('muerto') && u.kind === 'reclamado' && <div className="urow-life"><span className="bad small">✝ Muerto</span><button className="btn xs" onClick={() => send({ type: 'unit.life', unitId: u.id, state: 'revivir' })} title="Vuelve con 1 PV (deshacer también sirve)">Revivir</button></div>}
      {extra}
    </div>
  )
}

/** Ficha completa editable de una unidad. */
export function UnitDetail({ u, view, send, onClose }: { u: Unit; view: View; send: TabProps['send']; onClose: () => void }) {
  const [give, setGive] = useState('')
  const [q, setQ] = useState('')
  const m = u.monsterId ? monsterById(u.monsterId) : undefined
  const options = ITEMS.filter((i) => (!u.classId || canUse(i, u.classId)) && i.name.toLowerCase().includes(q.toLowerCase())).slice(0, 60)
  const equipped = new Set(Object.values(u.equipped).filter(Boolean))
  return (
    <div className="drawer" role="dialog" aria-label={u.name}>
      <div className="drawer-head">
        <Portrait u={u} size={56} />
        <div className="grow">
          <input key={u.name} className="input title-input" defaultValue={u.name} onBlur={(e) => e.target.value !== u.name && send({ type: 'unit.update', unitId: u.id, patch: { name: e.target.value } })} />
          <div className="muted">{unitSubtitle(u)}{u.player ? ` · jugador: ${u.player}` : ''}</div>
        </div>
        <button className="btn ghost" onClick={onClose}>Cerrar</button>
      </div>
      <div className="drawer-body">
        <div className="grid3 statbox">
          <div><small>PV</small><b>{u.pv}/{u.pvMax}</b></div><div><small>DEF</small><b>{u.def}</b></div><div><small>ATQ</small><b>{signed(u.atq)}</b></div>
          <div><small>MOV</small><b>{u.mov}</b></div><div><small>Instinto</small><b>{signed(u.instinto)}</b></div><div><small>Maná</small><b>{u.mana ?? '—'}{u.manaMax ? `/${u.manaMax}` : ''}</b></div>
        </div>
        <label className="field">Retrato (URL de imagen)
          <input key={u.portrait ?? "sin"} className="input" defaultValue={u.portrait ?? ''} placeholder="https://…/retrato.png" onBlur={(e) => e.target.value.trim() !== (u.portrait ?? '') && send({ type: 'unit.update', unitId: u.id, patch: { portrait: e.target.value.trim() } })} />
        </label>
        {u.kind === 'reclamado' && (
          <div className="attr-edit">
            {ATTRS.map((a) => (
              <div key={a} className="attr-cell">
                <small>{ATTR_NAMES[a]}</small>
                <input key={`${u.id}${a}${u.attributes[a]}`} className="input" type="number" min={3} max={18} defaultValue={u.attributes[a]} onBlur={(e) => {
                  const v = Math.max(3, Math.min(18, Number(e.target.value) || 3))
                  if (v !== u.attributes[a]) send({ type: 'unit.update', unitId: u.id, patch: { attributes: { ...u.attributes, [a]: v } as Record<AttrKey, number> } })
                }} />
              </div>
            ))}
          </div>
        )}
        {u.kind === 'reclamado' && u.raceId && u.classId && (
          <div className="row wrap">
            <span className="muted">Talentos</span>
            {[...(raceById(u.raceId)?.talentos ?? []), ...((u.classId === 'hechicero' && HECHICERO_RACE_TALENTS[u.raceId]) || classById(u.classId)?.talentos || [])].map((t) => (
              <button key={t.id} className={`btn xs ${u.talents.includes(t.id) ? 'on' : 'ghost'}`} title={`${t.description}

${KIND_LABEL[talentRule(t.id).kind].icon} ${KIND_LABEL[talentRule(t.id).kind].label}: ${talentRule(t.id).engine}`}
                onClick={() => send({ type: 'unit.update', unitId: u.id, patch: { talents: u.talents.includes(t.id) ? u.talents.filter((x) => x !== t.id) : [...u.talents, t.id] } })}>{KIND_LABEL[talentRule(t.id).kind].icon} {t.name}</button>
            ))}
          </div>
        )}
        {u.mana !== null && <div className="row"><span className="muted">Maná</span>{[-5, -1, 1, 5].map((d) => <button key={d} className="btn xs" onClick={() => send({ type: 'unit.mana', unitId: u.id, delta: d })}>{signed(d)}</button>)}</div>}
        <div className="row wrap">
          <span className="muted">Estados</span>
          {MANUAL_CONDITIONS.map((c) => <button key={c.id} className={`btn xs ${u.conditions.includes(c.id) ? 'on' : 'ghost'}`} title={`${c.desc}${c.rounds ? ` Dura ${c.rounds} turno${c.rounds > 1 ? 's' : ''}.` : ''}`} onClick={() => send({ type: 'unit.condition', unitId: u.id, condition: c.id, on: !u.conditions.includes(c.id) })}>{c.icon} {c.name}{u.condTimers?.[c.id] ? ` · ${u.condTimers[c.id]}` : ''}</button>)}
        </div>
        <p className="hint"><span aria-hidden>ℹ</span> Los números indican los turnos que le quedan al estado; caducan solos en combate. ⚙ = talento automático · ▶ = acción del panel · ✎ = lo decide el DM.</p>
        {(u.conditions.includes('incapacitado') || u.conditions.includes('muerto')) && (
          <div className="row">
            <span className="bad">{u.conditions.includes('muerto') ? '✝ Muerto' : `✚ Incapacitado${u.conditions.includes('estable') ? ' · estable' : u.dying ? ` · muere en ${u.dying} asaltos` : ''}`}</span>
            {u.conditions.includes('incapacitado') && !u.conditions.includes('estable') && <button className="btn xs heal" onClick={() => send({ type: 'unit.life', unitId: u.id, state: 'estable' })}>Estabilizar</button>}
            {!u.conditions.includes('muerto') && <button className="btn xs danger" onClick={() => send({ type: 'unit.life', unitId: u.id, state: 'muerto' })}>Muere</button>}
            <button className="btn xs" onClick={() => send({ type: 'unit.life', unitId: u.id, state: 'revivir' })}>Revivir con 1 PV</button>
          </div>
        )}
        {u.kind === 'reclamado' && (
          <div className="row wrap">
            <label className="field">Nivel<input key={`lv${u.level}`} className="input" type="number" min={1} max={14} defaultValue={u.level} onBlur={(e) => send({ type: 'unit.update', unitId: u.id, patch: { level: Math.max(1, Math.min(14, Number(e.target.value) || 1)) } })} style={{ width: 70 }} /></label>
            <div className="field">PE {u.xp}/10
              <span className="row"><button className="btn xs" onClick={() => send({ type: 'xp.award', unitIds: [u.id], amount: 1 })}>+1 PE</button><button className="btn xs ghost" onClick={() => send({ type: 'xp.award', unitIds: [u.id], amount: -1 })} disabled={!u.xp}>−1</button></span>
            </div>
            <label className="field">Coronas<input className="input" type="number" min={0} defaultValue={u.coins} onBlur={(e) => send({ type: 'unit.update', unitId: u.id, patch: { coins: Number(e.target.value) || 0 } })} style={{ width: 90 }} /></label>
            {u.player && <button className="btn sm ghost" onClick={() => send({ type: 'claim.release', unitId: u.id })}>Liberar del jugador</button>}
          </div>
        )}
        {m && (
          <div className="card-dm">
            <b>{m.glyph} {m.name}</b> <span className="muted">· {m.family} · {m.rank}</span>
            {m.abilities.map((a) => <p key={a.name}><b>{a.name}</b>{a.recharge ? ` (${a.recharge})` : ''}: {a.text}</p>)}
            {m.phases?.map((p) => <p key={p.name} className="phase"><b>Fase {p.at} · {p.name}:</b> {p.text}</p>)}
            {m.weakness && <p><b>Debilidad:</b> {m.weakness}</p>}
            {m.resist && <p><b>Resiste:</b> {m.resist}</p>}
          </div>
        )}
        {u.kind === 'reclamado' && (
          <>
            <h4>Equipo</h4>
            <div className="col">
              {[...new Set(u.gear)].map((id) => {
                const it = itemById(id)
                const equipable = it && ['arma', 'armadura', 'escudo', 'accesorio'].includes(it.slot)
                return (
                  <div key={id} className="spread gear-row">
                    <span><ItemName id={id} showTier /> {u.gear.filter((g) => g === id).length > 1 && `×${u.gear.filter((g) => g === id).length}`}</span>
                    <span className="row">
                      {equipable && <button className={`btn xs ${equipped.has(id) ? 'on' : ''}`} onClick={() => send({ type: 'unit.equip', unitId: u.id, itemId: id })}>{equipped.has(id) ? 'Equipado' : 'Equipar'}</button>}
                      <button className="btn xs ghost" onClick={() => send({ type: 'unit.drop', unitId: u.id, itemId: id })}>Quitar</button>
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="row">
              <input className="input grow" placeholder="Buscar objeto que puede usar…" value={q} onChange={(e) => setQ(e.target.value)} />
              <select className="input grow" value={give} onChange={(e) => setGive(e.target.value)}>
                <option value="">Elegir…</option>
                {options.map((i) => <option key={i.id} value={i.id} style={{ color: tierById(i.tier).color }}>{i.name} · {tierById(i.tier).name}</option>)}
              </select>
              <button className="btn sm" disabled={!give} onClick={() => { send({ type: 'unit.give', unitId: u.id, itemId: give }); setGive('') }}>Dar</button>
            </div>
            <label className="field">Por qué lo reclamaron<textarea className="input" defaultValue={u.crime} onBlur={(e) => send({ type: 'unit.update', unitId: u.id, patch: { crime: e.target.value } })} /></label>
            <label className="field">Trasfondo<textarea className="input" defaultValue={u.background} onBlur={(e) => send({ type: 'unit.update', unitId: u.id, patch: { background: e.target.value } })} /></label>
          </>
        )}
        <label className="field">Notas privadas del DM<textarea className="input" defaultValue={u.notesDm} onBlur={(e) => send({ type: 'unit.update', unitId: u.id, patch: { notesDm: e.target.value } })} /></label>
        <div className="row">
          <button className="btn sm danger" onClick={() => { if (confirm(`¿Eliminar a ${u.name}?`)) { send({ type: 'unit.remove', unitId: u.id }); onClose() } }}>Eliminar unidad</button>
          <span className="dim">{view.combat?.order.includes(u.id) ? 'En combate' : ''}</span>
        </div>
      </div>
    </div>
  )
}

/** Tirador de dados del DM: el resultado vuela sobre la pantalla escénica. */
export function DiceRoller({ view, send }: TabProps) {
  const [formula, setFormula] = useState('1d20')
  const [mode, setMode] = useState<RollMode>('normal')
  const [actor, setActor] = useState('')
  const [target, setTarget] = useState('')
  const [label, setLabel] = useState('')
  const units = Object.values(view.units)
  const go = (f = formula) => send({ type: 'roll', formula: f, mode, actorId: actor || undefined, target: target ? Number(target) : undefined, label: label || undefined })
  const a = actor ? view.units[actor] : undefined
  const w = a?.equipped.weapon ? itemById(a.equipped.weapon) : undefined
  return (
    <div className="dice-roller">
      <div className="row wrap">
        {['1d20', '1d4', '1d6', '1d8', '1d10', '1d12', '2d6'].map((f) => <button key={f} className="btn xs" onClick={() => go(f)}>{f}</button>)}
      </div>
      <div className="row">
        <input className="input grow mono" value={formula} onChange={(e) => setFormula(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} aria-label="Fórmula" />
        <button className="btn primary" onClick={() => go()}>Tirar</button>
      </div>
      <div className="row">
        {(['normal', 'ventaja', 'desventaja', 'enfatizado'] as RollMode[]).map((m) => <button key={m} className={`btn xs ${mode === m ? 'on' : 'ghost'}`} onClick={() => setMode(m)}>{m}</button>)}
      </div>
      <div className="row">
        <select className="input grow" value={actor} onChange={(e) => setActor(e.target.value)} aria-label="Quién tira">
          <option value="">Sin actor</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <input className="input" style={{ width: 64 }} value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d]/g, ''))} placeholder="CD" aria-label="Dificultad" />
      </div>
      <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Etiqueta (opcional): Ataque, Alerta…" />
      {a && (
        <div className="row wrap">
          <button className="btn xs" onClick={() => go(`1d20${a.atq >= 0 ? '+' : ''}${a.atq}`)}>Ataque 1d20{signed(a.atq)}</button>
          {(w?.damage || a.damage) && <button className="btn xs" onClick={() => go(`${w?.damage ?? a.damage!.split(' ')[0]}${w?.dmgBonus ? `+${w.dmgBonus}` : ''}`)}>Daño {w?.damage ?? a.damage}</button>}
          <button className="btn xs" onClick={() => go(`1d20${a.instinto >= 0 ? '+' : ''}${a.instinto}`)}>Instinto</button>
        </div>
      )}
    </div>
  )
}
