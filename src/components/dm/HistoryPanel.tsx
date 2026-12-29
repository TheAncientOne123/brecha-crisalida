import type { TabProps } from './common'
import { describeIntent, canResolve, type Ctx } from '../../../shared/game/actions'
import { Portrait } from '../ui/bits'

export interface HistoryItem { id: string; label: string; at: number; by: 'dm' | 'player' }

/** Historial de la partida: cada cambio se puede deshacer, o volver directamente a un punto anterior. */
export function HistoryPanel({ items, onUndo, onRestore }: { items: HistoryItem[]; onUndo: () => void; onRestore: (id: string) => void }) {
  return (
    <div className="panel history">
      <div className="spread">
        <h3>Historial</h3>
        <button className="btn sm" disabled={!items.length} onClick={onUndo} title="Ctrl+Z">↶ Deshacer</button>
      </div>
      {!items.length && <p className="muted small">Aún no hay cambios que deshacer.</p>}
      <div className="history-list">
        {items.map((h, i) => (
          <div key={h.id} className={`hist ${i === 0 ? 'last' : ''}`}>
            <span className="dim mono">{new Date(h.at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</span>
            <span className="grow">{h.by === 'player' && <span className="chip xs-chip">jugador</span>} {h.label}</span>
            <button className="btn xs ghost" onClick={() => {
              if (i === 0 || confirm(`¿Volver a antes de «${h.label}»? Se desharán ${i + 1} cambios.`)) onRestore(h.id)
            }} title="Volver a antes de este cambio">{i === 0 ? '↶' : `↶ ${i + 1}`}</button>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Planes que los jugadores están preparando: el DM puede fijar CD o ventaja, tirar por ellos o cancelarlos. */
export function IntentsPanel({ view, send }: TabProps) {
  const ctx = view as unknown as Ctx
  const list = Object.values(view.intents ?? {}).filter((i) => view.units[i.actorId])
  if (!list.length) return null
  return (
    <div className="panel intents">
      <h3>Acciones declaradas</h3>
      {list.map((i) => {
        const u = view.units[i.actorId]
        const st = canResolve(ctx, i, 'dm')
        return (
          <div key={i.actorId} className="intent-row">
            <div className="row">
              <Portrait u={u} size={28} />
              <span className="grow small">{describeIntent(ctx, i)}</span>
            </div>
            <div className="row wrap">
              <label className="row small">CD <input className="input" style={{ width: 52 }} type="number" value={i.dc ?? ''} placeholder="11" onChange={(e) => send({ type: 'intent.set', intent: { actorId: i.actorId, dc: e.target.value ? Number(e.target.value) : undefined } })} /></label>
              {(['normal', 'ventaja', 'desventaja'] as const).map((m) => <button key={m} className={`btn xs ${(i.mode ?? 'normal') === m ? 'on' : 'ghost'}`} onClick={() => send({ type: 'intent.set', intent: { actorId: i.actorId, mode: m } })}>{m}</button>)}
              <button className="btn xs primary" disabled={!st.ok} title={st.ok ? '' : st.reason} onClick={() => send({ type: 'intent.resolve', actorId: i.actorId })}>Tirar por él</button>
              <button className="btn xs ghost" onClick={() => send({ type: 'intent.clear', actorId: i.actorId })}>✕</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
