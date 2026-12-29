import { useState } from 'react'
import type { TabProps } from './common'
import { Hint } from '../ui/bits'
import { ArenaMap } from '../scene/ArenaMap'
import { DAY_PHASES } from '../../../shared/lore/brecha'
import { biomeById } from '../../../shared/catalog/arena'
import { CRYSTALS } from '../../../shared/catalog/dungeons'
import type { SceneId, Banner } from '../../../shared/game/types'

const SCENES: { id: SceneId; label: string; icon: string }[] = [
  { id: 'titulo', label: 'Título', icon: '🦋' }, { id: 'arena', label: 'Mapa global', icon: '⬡' },
  { id: 'dungeon', label: 'Catacumba', icon: '⛩' }, { id: 'combate', label: 'Combate', icon: '⚔' },
  { id: 'gremios', label: 'Gremios', icon: '♛' }, { id: 'evento', label: 'Evento', icon: '☄' },
]

export function MesaTab({ view, send }: TabProps) {
  const [sel, setSel] = useState<string | null>(view.squads[0]?.id ?? null)
  const [bTitle, setBTitle] = useState('')
  const [bSub, setBSub] = useState('')
  const [bTone, setBTone] = useState<Banner['tone']>('oro')
  const [timerLabel, setTimerLabel] = useState('¡La sala se cierra!')
  const [timerTotal, setTimerTotal] = useState(5)
  const [dayOpts, setDayOpts] = useState({ rest: true, chemistry: true, event: false })
  const selSquad = view.squads.find((s) => s.id === sel)
  const selCell = selSquad ? view.arena.cells.find((c) => c.q === selSquad.hex.q && c.r === selSquad.hex.r) : undefined
  const players = view.squads.filter((s) => s.kind === 'jugadores')
  return (
    <div className="mesa">
      <section className="panel">
        <h3>Escena en pantalla</h3>
        <Hint>Cambia lo que ve la pantalla escénica (TV). No altera la partida: solo la vista. Victoria y Derrota muestran la pantalla de resultado.</Hint>
        <div className="scene-buttons">
          {SCENES.map((s) => (
            <button key={s.id} className={`scene-btn ${view.scene.id === s.id ? 'on' : ''}`} onClick={() => send({ type: 'scene.set', scene: s.id })}>
              <span>{s.icon}</span>{s.label}
            </button>
          ))}
          <button className="scene-btn win" onClick={() => send({ type: 'scene.outcome', kind: 'victoria', title: 'Victoria' })} title="Muestra la pantalla de VICTORIA (no termina la Criba)"><span>🏆</span>Victoria</button>
          <button className="scene-btn lose" onClick={() => send({ type: 'scene.outcome', kind: 'derrota', title: 'Derrota' })} title="Muestra la pantalla de DERROTA"><span>☠</span>Derrota</button>
        </div>
      </section>

      <section className="panel">
        <div className="spread"><h3>Día {view.meta.day}</h3><button className="btn sm" disabled={!!view.combat} title={view.combat ? 'Termina el combate antes de pasar el día' : 'Cierra la noche y empieza el día siguiente'} onClick={() => send({ type: 'day.next', ...dayOpts })}>Siguiente día ☼</button></div>
        <Hint>«Siguiente día» aplica lo marcado, recarga los talentos «por día», borra los estados temporales y abre el Alba. Las fases solo cambian el banner y el HUD.</Hint>
        <div className="row wrap small day-opts">
          <label className="row"><input type="checkbox" checked={dayOpts.rest} onChange={(e) => setDayOpts({ ...dayOpts, rest: e.target.checked })} /> Descanso (PV + nivel, maná lleno)</label>
          <label className="row"><input type="checkbox" checked={dayOpts.chemistry} onChange={(e) => setDayOpts({ ...dayOpts, chemistry: e.target.checked })} /> +1 Química por sobrevivir</label>
          <label className="row"><input type="checkbox" checked={dayOpts.event} onChange={(e) => setDayOpts({ ...dayOpts, event: e.target.checked })} /> Evento del alba al azar</label>
        </div>
        <div className="phase-row">
          {DAY_PHASES.map((p) => <button key={p.id} className={`btn sm ${view.meta.phase === p.id ? 'on' : 'ghost'}`} onClick={() => send({ type: 'day.phase', phase: p.id })}>{p.icon} {p.name}</button>)}
        </div>
        <h3 style={{ marginTop: 12 }}>¿De quién es el turno?</h3>
        <Hint>Informativo: anuncia en la escena a quién le toca fuera de combate. No bloquea a nadie; en combate manda la iniciativa.</Hint>
        <div className="row wrap">
          {view.squads.filter((s) => s.status === 'activo').map((s) => (
            <button key={s.id} className={`btn sm ${view.turn.kind === 'escuadron' && view.turn.squadId === s.id ? 'on' : 'ghost'}`} style={{ color: s.color }} onClick={() => send({ type: 'turn.set', kind: 'escuadron', squadId: s.id })}>⚔ {s.name}</button>
          ))}
        </div>
        <div className="row wrap" style={{ marginTop: 6 }}>
          {players.map((s) => (
            <button key={s.id} className={`btn sm ${view.turn.kind === 'representante' && view.turn.squadId === s.id ? 'on' : 'ghost'}`} onClick={() => { send({ type: 'turn.set', kind: 'representante', squadId: s.id }); send({ type: 'scene.set', scene: 'gremios', focusSquadId: s.id }) }}>♛ Representante de {s.name}</button>
          ))}
          <button className={`btn sm ${view.turn.kind === 'dm' ? 'on' : 'ghost'}`} onClick={() => send({ type: 'turn.set', kind: 'dm' })}>☾ El DM narra</button>
        </div>
      </section>

      <section className="panel mesa-map">
        <div className="spread">
          <h3>Mapa global</h3>
          <span className="muted">{selSquad ? <>Seleccionado: <b style={{ color: selSquad.color }}>{selSquad.sigil} {selSquad.name}</b> · {selCell ? biomeById(selCell.biome).name : ''} · clic en una zona para moverlo</> : 'Selecciona un escuadrón'}</span>
        </div>
        <div className="mesa-map-frame">
          <ArenaMap view={view} dm selectedSquadId={sel} onSquadClick={setSel} onHexClick={(h) => sel && send({ type: 'squad.move', squadId: sel, hex: h })} />
        </div>
        {selCell && <div className="biome-note">{biomeById(selCell.biome).effect}</div>}
        <Hint>Clic en un escuadrón (ficha o chip) y luego en una zona para moverlo. 👁 muestra u oculta un escuadrón NPC en la TV. ☠ lo elimina de la Criba (si queda uno solo, gana).</Hint>
        <div className="squad-chips">
          {view.squads.map((s) => (
            <div key={s.id} className={`squad-chip ${sel === s.id ? 'on' : ''} ${s.status}`} style={{ ['--c' as string]: s.color }}>
              <button className="grow" onClick={() => setSel(s.id)}>{s.sigil} {s.name}</button>
              {s.kind === 'npc' && <button className="btn xs ghost" onClick={() => send({ type: 'squad.visible', squadId: s.id, visible: !s.visible })} title="Visible en pantalla">{s.visible ? '👁' : '🚫'}</button>}
              <button className="btn xs ghost" onClick={() => send({ type: 'squad.status', squadId: s.id, status: s.status === 'activo' ? 'eliminado' : 'activo' })} title="Eliminar / revivir escuadrón">{s.status === 'activo' ? '☠' : '↺'}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h3>Cristales</h3>
        <Hint>Quién lleva cada cristal y si está en el Altar. Con los tres en el Altar termina la Criba automáticamente.</Hint>
        {CRYSTALS.map((c) => {
          const st = view.crystals[c.id]
          return (
            <div key={c.id} className="crystal-row">
              <span style={{ color: c.color }}>◆ {c.name}</span>
              <select className="input" value={st?.holder ?? ''} onChange={(e) => send({ type: 'crystal.set', crystalId: c.id, holder: e.target.value || null })}>
                <option value="">En su catacumba</option>
                {view.squads.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <button className={`btn xs ${st?.atAltar ? 'on' : 'ghost'}`} onClick={() => send({ type: 'crystal.set', crystalId: c.id, atAltar: !st?.atAltar })}>Altar</button>
            </div>
          )
        })}
      </section>

      <section className="panel">
        <h3>Banner cinemático</h3>
        <input className="input" value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Título: «El Cónclave ha hablado»" />
        <input className="input" value={bSub} onChange={(e) => setBSub(e.target.value)} placeholder="Subtítulo (opcional)" style={{ marginTop: 6 }} />
        <div className="row" style={{ marginTop: 6 }}>
          {(['oro', 'sangre', 'brecha', 'savia', 'azur'] as Banner['tone'][]).map((t) => <button key={t} className={`btn xs tone-btn t-${t} ${bTone === t ? 'on' : ''}`} onClick={() => setBTone(t)}>{t}</button>)}
          <button className="btn sm primary" disabled={!bTitle} onClick={() => { send({ type: 'banner', title: bTitle, sub: bSub || undefined, tone: bTone }); setBTitle(''); setBSub('') }}>Mostrar</button>
        </div>
      </section>

      <section className="panel">
        <h3>Cuenta atrás (sala trampa)</h3>
        <Hint>Se ve en grande en la TV. Bájala un asalto cada vez que termine una ronda.</Hint>
        {view.scene.timer ? (
          <div className="row">
            <b>{view.scene.timer.label}</b><span className="mono">{view.scene.timer.left}/{view.scene.timer.total}</span>
            <button className="btn sm danger" onClick={() => send({ type: 'timer.tick', delta: -1 })}>−1 asalto</button>
            <button className="btn sm" onClick={() => send({ type: 'timer.tick', delta: 1 })}>+1</button>
            <button className="btn sm ghost" onClick={() => send({ type: 'timer.clear' })}>Quitar</button>
          </div>
        ) : (
          <div className="row">
            <input className="input grow" value={timerLabel} onChange={(e) => setTimerLabel(e.target.value)} />
            <input className="input" type="number" min={1} max={12} value={timerTotal} onChange={(e) => setTimerTotal(Number(e.target.value))} style={{ width: 60 }} />
            <button className="btn sm" onClick={() => send({ type: 'timer.set', label: timerLabel, total: timerTotal })}>Iniciar</button>
          </div>
        )}
      </section>
    </div>
  )
}
