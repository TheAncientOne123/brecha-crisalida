import { useEffect, useMemo, useState } from 'react'
import { useGame } from '../net/useGame'
import { sceneView } from '../../shared/game/engine'
import type { GameState } from '../../shared/game/types'
import { SceneStage } from '../components/scene/SceneStage'
import { ConnBadge } from '../components/ui/bits'
import { DiceRoller, type TabProps } from '../components/dm/common'
import { HistoryPanel, IntentsPanel, type HistoryItem } from '../components/dm/HistoryPanel'
import { MesaTab } from '../components/dm/MesaTab'
import { SquadsTab } from '../components/dm/SquadsTab'
import { CombatTab } from '../components/dm/CombatTab'
import { DungeonTab } from '../components/dm/DungeonTab'
import { GuildTab } from '../components/dm/GuildTab'
import { ChemTab } from '../components/dm/ChemTab'
import { ARENA_EVENTS, EVENT_KINDS, VENUES } from '../../shared/catalog/arena'
import { BRAND, DAY_PHASES } from '../../shared/lore/brecha'

const KEY = 'brecha.dmKey'
type Tab = 'mesa' | 'escuadrones' | 'combate' | 'catacumbas' | 'gremios' | 'quimica' | 'eventos' | 'partida'
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'mesa', label: 'Mesa', icon: '⬡' }, { id: 'escuadrones', label: 'Escuadrones', icon: '⚑' }, { id: 'combate', label: 'Combate', icon: '⚔' },
  { id: 'catacumbas', label: 'Catacumbas', icon: '⛩' }, { id: 'gremios', label: 'Representante', icon: '♛' }, { id: 'quimica', label: 'Química', icon: '⟡' },
  { id: 'eventos', label: 'Eventos', icon: '☄' }, { id: 'partida', label: 'Partida', icon: '⚙' },
]

function readKey() {
  const fromUrl = new URLSearchParams(location.search).get('key')
  if (fromUrl) {
    try { localStorage.setItem(KEY, fromUrl) } catch { /* sin almacenamiento */ }
    history.replaceState(null, '', '/dm')
    return fromUrl
  }
  try { return localStorage.getItem(KEY) } catch { return null }
}

export default function DmConsole() {
  const [key, setKey] = useState<string | null>(readKey)
  useEffect(() => { document.title = 'Consola del DM · La Brecha Crisálida' }, [])
  if (!key) return <KeyGate onKey={(k) => { try { localStorage.setItem(KEY, k) } catch { /* */ } setKey(k) }} />
  return <Console dmKey={key} onReject={() => { try { localStorage.removeItem(KEY) } catch { /* */ } setKey(null) }} />
}

function KeyGate({ onKey }: { onKey: (k: string) => void }) {
  const [k, setK] = useState('')
  return (
    <div className="gate">
      <div className="home-mark sm">♛</div>
      <h1>Consola del DM</h1>
      <p className="muted">Pega la clave que el servidor imprime al arrancar (también está en <span className="mono">data/dm-key.txt</span>).</p>
      <div className="row"><input className="input mono" value={k} onChange={(e) => setK(e.target.value.trim())} onKeyDown={(e) => e.key === 'Enter' && k && onKey(k)} placeholder="clave" autoFocus /><button className="btn primary" disabled={!k} onClick={() => onKey(k)}>Entrar</button></div>
    </div>
  )
}

function Console({ dmKey, onReject }: { dmKey: string; onReject: () => void }) {
  const [history, setHistory] = useState<HistoryItem[]>([])
  const { view, status, send, raw } = useGame({ role: 'dm', key: dmKey }, (msg) => { if (msg.t === 'history') setHistory(msg.items as HistoryItem[]) })
  const [tab, setTab] = useState<Tab>('mesa')
  const undo = () => raw({ t: 'undo' })
  // Ctrl+Z deshace (salvo mientras se escribe en un campo).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) { e.preventDefault(); raw({ t: 'undo' }) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [raw])
  const [preview, setPreview] = useState(true)
  useEffect(() => { if (status === 'rechazado') onReject() }, [status]) // eslint-disable-line react-hooks/exhaustive-deps
  // Vista previa exacta de lo que ve la pantalla escénica.
  const sv = useMemo(() => (view ? sceneView({ ...(view as unknown as GameState), claims: {} }) : null), [view])
  if (!view || !sv) return <div className="loading"><ConnBadge status={status} />Conectando con la Brecha…</div>
  const props: TabProps = { view, send }
  const phase = DAY_PHASES.find((p) => p.id === view.meta.phase)
  return (
    <div className={`console ${preview ? '' : 'no-preview'}`}>
      <ConnBadge status={status} />
      <header className="console-top">
        <div className="brand"><span>🦋</span>{BRAND.name}</div>
        <div className="top-meta">
          <span>{view.meta.campaign}</span>
          <span className="chip">Día {view.meta.day} · {phase?.icon} {phase?.name}</span>
          <span className="chip">Escena: {view.scene.id}</span>
          <span className="chip">Código <b className="mono">{view.meta.joinCode}</b></span>
          <span className="chip">{view.claims.length} jugadores conectados</span>
        </div>
        <div className="row">
          <button className="btn sm undo-btn" disabled={!history.length} onClick={undo} title={history[0] ? `Deshacer: ${history[0].label} (Ctrl+Z)` : 'Nada que deshacer'}>↶ Deshacer</button>
          <a className="btn sm ghost" href="/escena" target="_blank" rel="noreferrer">Abrir escena ↗</a>
          <a className="btn sm ghost" href="/catalogo" target="_blank" rel="noreferrer">Catálogo ↗</a>
          <button className="btn sm ghost" onClick={() => setPreview((p) => !p)}>{preview ? 'Ocultar vista previa' : 'Vista previa'}</button>
        </div>
      </header>
      <nav className="console-nav">
        {TABS.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><span>{t.icon}</span>{t.label}{t.id === 'combate' && view.combat ? <i className="live-dot" /> : null}</button>)}
      </nav>
      <main className="console-main">
        {tab === 'mesa' && <MesaTab {...props} />}
        {tab === 'escuadrones' && <SquadsTab {...props} />}
        {tab === 'combate' && <CombatTab {...props} />}
        {tab === 'catacumbas' && <DungeonTab {...props} />}
        {tab === 'gremios' && <GuildTab {...props} />}
        {tab === 'quimica' && <ChemTab {...props} />}
        {tab === 'eventos' && <EventsTab {...props} />}
        {tab === 'partida' && <GameTab {...props} dmKey={dmKey} />}
      </main>
      <aside className="console-side">
        {preview && <div className="preview"><div className="preview-label">EN PANTALLA</div><div className="preview-frame"><SceneStage view={sv} embedded /></div></div>}
        <IntentsPanel {...props} />
        <div className="panel"><h3>Dados</h3><DiceRoller {...props} /></div>
        <HistoryPanel items={history} onUndo={undo} onRestore={(id) => raw({ t: 'restore', id })} />
        <div className="panel log">
          <h3>Registro</h3>
          <div className="log-list">
            {view.log.slice(0, 60).map((l) => <div key={l.id} className={`log-entry t-${l.tone ?? 'info'} ${l.secret ? 'secret' : ''}`}><span className="dim mono">{new Date(l.at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</span> {l.secret && '🔒 '}{l.text}</div>)}
          </div>
          <LogNote send={send} />
        </div>
      </aside>
    </div>
  )
}

function LogNote({ send }: Pick<TabProps, 'send'>) {
  const [t, setT] = useState('')
  return <div className="row"><input className="input grow" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && t) { send({ type: 'log.note', text: t, secret: e.shiftKey }); setT('') } }} placeholder="Nota (Enter: pública · Shift+Enter: privada)" /></div>
}

function EventsTab({ send }: TabProps) {
  return (
    <div className="events-tab">
      <section className="panel">
        <div className="spread"><h3>Eventos de la arena</h3><button className="btn primary" onClick={() => send({ type: 'event.trigger' })}>☄ Evento aleatorio</button></div>
        <p className="muted small">El evento se muestra a pantalla completa en la escena. Su mecánica la aplicas tú (combate, bioma, cofres…).</p>
      </section>
      <div className="auto-grid">
        {ARENA_EVENTS.map((e) => {
          const k = EVENT_KINDS[e.kind]
          return (
            <div key={e.id} className="panel event-mini" style={{ ['--k' as string]: k.color }}>
              <div className="spread"><b>{e.icon} {e.name}</b><span className="chip" style={{ color: k.color }}>{k.name}</span></div>
              <p className="small">{e.text}</p>
              <p className="small muted">{e.mechanics}</p>
              <button className="btn sm" onClick={() => send({ type: 'event.trigger', eventId: e.id })}>Lanzar</button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function GameTab({ view, send, dmKey }: TabProps & { dmKey: string }) {
  const [importing, setImporting] = useState(false)
  const doImport = async (file: File) => {
    setImporting(true)
    try {
      const res = await fetch('/api/import', { method: 'POST', headers: { 'x-dm-key': dmKey, 'content-type': 'application/json' }, body: await file.text() })
      const data = await res.json()
      if (!res.ok) alert(data.error ?? 'No se pudo importar')
    } finally { setImporting(false) }
  }
  const [campaign, setCampaign] = useState(view.meta.campaign)
  const [venue, setVenue] = useState(view.meta.venueId)
  const [seed, setSeed] = useState('')
  const [demo, setDemo] = useState(true)
  return (
    <div className="game-tab">
      <section className="panel">
        <h3>Accesos</h3>
        <p>Pantalla escénica: <span className="mono">{location.origin}/escena</span> (doble clic = pantalla completa).</p>
        <p>Jugadores: <span className="mono">{location.origin}/jugar?codigo={view.meta.joinCode}</span> · código <b className="mono">{view.meta.joinCode}</b>.</p>
        <p className="muted small">Desde los celulares usa la IP de esta máquina en la red local (el servidor la imprime al arrancar).</p>
        <h3 style={{ marginTop: 12 }}>Jugadores conectados</h3>
        {view.claims.length === 0 && <p className="muted">Nadie ha elegido personaje todavía.</p>}
        {view.claims.map((c) => <div key={c.unitId} className="spread"><span>{c.player} → {view.units[c.unitId]?.name}</span><button className="btn xs ghost" onClick={() => send({ type: 'claim.release', unitId: c.unitId })}>Liberar</button></div>)}
      </section>
      <section className="panel">
        <h3>Reglas de la mesa</h3>
        <label className="toggle"><input type="checkbox" checked={view.settings.playerActions} onChange={(e) => send({ type: 'settings.set', patch: { playerActions: e.target.checked } })} /> Los jugadores declaran y tiran sus acciones desde su panel</label>
        <label className="toggle"><input type="checkbox" checked={view.settings.freeActions} onChange={(e) => send({ type: 'settings.set', patch: { freeActions: e.target.checked } })} /> En combate pueden tirar fuera de su turno</label>
        <label className="toggle"><input type="checkbox" checked={view.settings.autoAdvance} onChange={(e) => send({ type: 'settings.set', patch: { autoAdvance: e.target.checked } })} /> Pasar al siguiente turno al resolver la acción del turno</label>
      </section>
      <section className="panel">
        <h3>Respaldos</h3>
        <p className="muted small">Cada cambio queda en el historial (deshacer hasta {60} pasos, también tras reiniciar el servidor). Además se guarda una copia automática cada 10 minutos en <span className="mono">data/backups</span>.</p>
        <div className="row">
          <a className="btn sm" href={`/api/export?key=${encodeURIComponent(dmKey)}`}>⬇ Exportar partida</a>
          <label className="btn sm">{importing ? 'Importando…' : '⬆ Importar partida'}<input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f && confirm('¿Reemplazar la partida actual? Podrás deshacerlo.')) doImport(f); e.target.value = '' }} /></label>
        </div>
      </section>
      <section className="panel">
        <h3>Nueva partida</h3>
        <p className="muted small">Reemplaza la partida actual (se puede deshacer desde el historial). Los jugadores tendrán que volver a entrar.</p>
        <div className="gen-grid">
          <label className="field">Campaña<input className="input" value={campaign} onChange={(e) => setCampaign(e.target.value)} /></label>
          <label className="field">Sede<select className="input" value={venue} onChange={(e) => setVenue(e.target.value)}>{VENUES.map((v) => <option key={v.id} value={v.id}>{v.name} (Ed. {v.edition})</option>)}</select></label>
          <label className="field">Semilla<input className="input mono" value={seed} onChange={(e) => setSeed(e.target.value.toUpperCase())} placeholder="aleatoria" /></label>
          <label className="row"><input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} /> Con contenido de ejemplo</label>
          <button className="btn danger" onClick={() => { if (confirm('¿Empezar una partida nueva? Se perderá la actual.')) send({ type: 'game.new', campaign, venueId: venue, seed: seed || undefined, demo }) }}>Crear partida</button>
        </div>
        <p className="muted small">{VENUES.find((v) => v.id === venue)?.desc} {VENUES.find((v) => v.id === venue)?.signature}</p>
      </section>
    </div>
  )
}
