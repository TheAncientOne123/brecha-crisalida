import { useState } from 'react'
import type { TabProps } from './common'
import { DungeonMap, RoomTiles } from '../scene/DungeonMap'
import { ItemName, Hint } from '../ui/bits'
import { THEMES, CRYSTALS, roomKind, themeById, TRAPS, PUZZLES, TIMED_ROOMS, MERCHANTS, LOCKS } from '../../../shared/catalog/dungeons'
import { monsterById, type DungeonTheme } from '../../../shared/catalog/monsters'
import type { DungeonSize } from '../../../shared/gen/dungeon'
import { randomSeed } from '../../../shared/gen/rng'
import type { Room } from '../../../shared/game/types'

export function DungeonTab({ view, send }: TabProps) {
  const [theme, setTheme] = useState<DungeonTheme>('forja')
  const [crystal, setCrystal] = useState(CRYSTALS[0].id)
  const [diff, setDiff] = useState<1 | 2 | 3>(2)
  const [size, setSize] = useState<DungeonSize>('media')
  const [seed, setSeed] = useState(randomSeed())
  const [dId, setDId] = useState<string | null>(view.dungeons[0]?.id ?? null)
  const [roomId, setRoomId] = useState<string | null>(null)
  const d = view.dungeons.find((x) => x.id === dId) ?? view.dungeons[0]
  const room = d?.rooms.find((r) => r.id === (roomId ?? d.partyRoomId))
  const players = view.squads.filter((s) => s.kind === 'jugadores')
  const partySquad = view.squads.find((s) => s.id === d?.partySquadId) ?? players[0]
  const partyUnits = partySquad ? partySquad.memberIds.map((id) => view.units[id]).filter(Boolean) : []

  return (
    <div className="dungeon-tab">
      <section className="panel">
        <h3>Generador de catacumbas</h3>
        <div className="gen-grid">
          <label className="field">Tema<select className="input" value={theme} onChange={(e) => setTheme(e.target.value as DungeonTheme)}>{THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="field">Cristal<select className="input" value={crystal} onChange={(e) => setCrystal(e.target.value)}>{CRYSTALS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field">Dificultad<select className="input" value={diff} onChange={(e) => setDiff(Number(e.target.value) as 1 | 2 | 3)}><option value={1}>1 · Iniciación</option><option value={2}>2 · Peligro</option><option value={3}>3 · Matadero</option></select></label>
          <label className="field">Tamaño<select className="input" value={size} onChange={(e) => setSize(e.target.value as DungeonSize)}><option value="pequeña">Pequeña (≈9 salas)</option><option value="media">Media (≈14)</option><option value="grande">Grande (≈18)</option></select></label>
          <label className="field">Semilla<div className="row"><input className="input mono" value={seed} onChange={(e) => setSeed(e.target.value.toUpperCase())} style={{ width: 90 }} /><button className="btn xs ghost" onClick={() => setSeed(randomSeed())} title="Nueva semilla">🎲</button></div></label>
          <button className="btn primary" onClick={() => { send({ type: 'dungeon.generate', theme, crystalId: crystal, difficulty: diff, size, seed }); setSeed(randomSeed()) }}>Generar</button>
        </div>
        <p className="muted small">{themeById(theme).desc} Jefe: {monsterById(themeById(theme).bossId)?.name}. La misma semilla genera la misma catacumba.</p>
        <Hint>Generar crea una catacumba nueva y la ata a una entrada del mapa. Abajo eliges cuál editar. Los jugadores no ven ninguna sala hasta que el escuadrón entra o tú la revelas.</Hint>
        <div className="row wrap">
          {view.dungeons.map((x) => (
            <button key={x.id} className={`btn sm ${d?.id === x.id ? 'on' : 'ghost'}`} onClick={() => { setDId(x.id); setRoomId(null) }} style={{ color: themeById(x.theme).palette[1] }}>
              ⛩ {x.name} · {CRYSTALS.find((c) => c.id === x.crystalId)?.virtue} · D{x.difficulty}
            </button>
          ))}
        </div>
      </section>

      {d && (
        <div className="dungeon-work">
          <section className="panel dmap">
            <div className="spread">
              <h3>{d.name} <span className="dim mono small">#{d.seed}</span></h3>
              <div className="row">
                <select className="input" value={d.partySquadId ?? ''} onChange={(e) => e.target.value && send({ type: 'dungeon.enter', dungeonId: d.id, squadId: e.target.value })} title="El escuadrón entra por la sala de entrada y la escena cambia a la catacumba">
                  <option value="">{d.partySquadId ? 'Cambiar escuadrón…' : 'Hacer entrar a…'}</option>
                  {view.squads.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <button className="btn sm" onClick={() => send({ type: 'scene.set', scene: 'dungeon', dungeonId: d.id })}>Mostrar en escena</button>
                <button className="btn xs ghost" onClick={() => { if (confirm('¿Borrar catacumba?')) send({ type: 'dungeon.remove', dungeonId: d.id }) }}>Borrar</button>
              </div>
            </div>
            <Hint>Clic en una sala para inspeccionarla. «Mover aquí» lleva al escuadrón, abre la puerta y la revela en la escena. Las capas Oculto, Arcano y Secreto se revelan cuando los jugadores las descubren (prueba de Alerta o Erudición contra la CD indicada).</Hint>
            <div className="dmap-frame"><DungeonMap dungeon={d} dm selectedRoomId={room?.id} onRoomClick={(r) => setRoomId(r.id)} /></div>
          </section>
          {room && <RoomInspector room={room} d={d} view={view} send={send} partyUnits={partyUnits} />}
        </div>
      )}
    </div>
  )
}

function RoomInspector({ room, d, view, send, partyUnits }: TabProps & { room: Room; d: NonNullable<TabProps['view']['dungeons'][number]>; partyUnits: TabProps['view']['units'][string][] }) {
  const [lootTo, setLootTo] = useState(partyUnits[0]?.id ?? '')
  const k = roomKind(room.kind)
  const theme = themeById(d.theme)
  const trap = TRAPS.find((t) => t.id === room.trapId)
  const puzzle = PUZZLES.find((p) => p.id === room.puzzleId)
  const timed = TIMED_ROOMS.find((t) => t.id === room.timedRoomId)
  const merchant = MERCHANTS.find((m) => m.id === room.merchantId)
  const doors = d.doors.filter((x) => x.a === room.id || x.b === room.id)
  const here = d.partyRoomId === room.id
  const adjacentToParty = d.doors.some((x) => (x.a === d.partyRoomId && x.b === room.id) || (x.b === d.partyRoomId && x.a === room.id))
  const layerBtn = (layer: 'oculto' | 'arcano' | 'secreto', label: string, text?: string, dc?: number) =>
    text ? (
      <div className={`layer-dm ${room.revealed[layer] ? 'on' : ''}`}>
        <div className="spread"><b>{label}{dc ? ` · CD ${dc}` : ''}</b><button className={`btn xs ${room.revealed[layer] ? 'on' : ''}`} onClick={() => send({ type: 'dungeon.reveal', dungeonId: d.id, roomId: room.id, layer, value: !room.revealed[layer] })}>{room.revealed[layer] ? 'Revelado' : 'Revelar'}</button></div>
        <p>{text}</p>
      </div>
    ) : null
  return (
    <section className="panel inspector" style={{ ['--k' as string]: k.color }}>
      <div className="room-kind">{k.icon} {k.name}{room.cleared ? ' · ✓ despejada' : ''}{here ? ' · ⚑ escuadrón aquí' : ''}</div>
      <h3 className="insp-name">{room.name}</h3>
      <div className="row wrap">
        {!here && <button className="btn sm primary" onClick={() => send({ type: 'dungeon.move', dungeonId: d.id, roomId: room.id })}>{adjacentToParty ? 'Mover aquí' : 'Teletransportar aquí'}</button>}
        {!room.revealed.room && <button className="btn sm" onClick={() => send({ type: 'dungeon.reveal', dungeonId: d.id, roomId: room.id, layer: 'room' })}>Revelar sala</button>}
        <button className="btn sm ghost" onClick={() => send({ type: 'dungeon.clear', dungeonId: d.id, roomId: room.id, value: !room.cleared })}>{room.cleared ? 'Marcar pendiente' : 'Marcar despejada'}</button>
      </div>
      <div className="dm-note">🎭 {room.dmNote}</div>
      <p className="muted"><i>«{room.ambience}»</i> · {room.layers.visible}</p>
      <RoomTiles room={room} palette={theme.palette} />
      {layerBtn('oculto', '👁 Oculto (Alerta)', room.layers.oculto?.text, room.layers.oculto?.dc)}
      {layerBtn('arcano', '✦ Arcano (Erudición)', room.layers.arcano?.text, room.layers.arcano?.dc)}
      {layerBtn('secreto', '◌ Secreto (acción concreta)', room.layers.secreto)}
      {room.enemies.length > 0 && (
        <div className="insp-block">
          <b>Enemigos</b>
          {room.enemies.map((e) => { const m = monsterById(e.monsterId); return <div key={e.monsterId} className="muted">{m?.glyph} {m?.name} ×{e.count} · PV {m?.pv} · DEF {m?.def} · ATQ +{m?.atq} · {m?.damage}</div> })}
          {!room.cleared && <button className="btn sm danger" disabled={!!view.combat || !partyUnits.some((u) => u.pv > 0)} title={view.combat ? 'Ya hay un combate en curso' : !partyUnits.some((u) => u.pv > 0) ? 'Ningún miembro del escuadrón puede pelear' : 'Todo el escuadrón contra los enemigos de esta sala'} onClick={() => send({ type: 'combat.start', unitIds: partyUnits.filter((u) => u.pv > 0).map((u) => u.id), spawn: room.enemies, label: room.name })}>⚔ Iniciar combate con el escuadrón</button>}
        </div>
      )}
      {trap && <div className="insp-block"><b>✸ Trampa: {trap.name}</b><div className="muted">Detectar CD {trap.detect} · Desactivar CD {trap.disarm} · Salvación {trap.save}. {trap.effect}</div></div>}
      {puzzle && <div className="insp-block"><b>🧩 {puzzle.name}{puzzle.legendary ? ' · LEGENDARIO' : ''}</b><div className="muted">{puzzle.setup}</div><div><b>Solución:</b> {puzzle.solution}</div><div className="muted">Pistas: {puzzle.hints.join(' / ')}</div><div className="muted">Fallo: {puzzle.failure}</div></div>}
      {timed && <div className="insp-block"><b>⏳ {timed.name} · {timed.rounds} asaltos</b><div className="muted">{timed.setup} Escape: {timed.escape} Fallo: {timed.failure}</div><button className="btn sm danger" onClick={() => send({ type: 'timer.set', label: timed.name, total: timed.rounds })}>Iniciar cuenta atrás</button></div>}
      {merchant && <div className="insp-block"><b>⚖ {merchant.name}</b> <span className="muted">({merchant.race})</span><div className="muted">{merchant.quirk} {merchant.discount}</div></div>}
      {room.loot.length > 0 && (
        <div className="insp-block">
          <div className="spread"><b>Botín</b>
            <select className="input" value={lootTo} onChange={(e) => setLootTo(e.target.value)}>{partyUnits.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          </div>
          {room.loot.map((l, i) => (
            <div key={i} className="spread">
              <span className={l.taken ? 'dim' : ''}><ItemName id={l.itemId} showTier />{l.hidden ? ' · oculto' : ''}</span>
              <button className="btn xs" disabled={l.taken || !lootTo} onClick={() => send({ type: 'dungeon.loot', dungeonId: d.id, roomId: room.id, index: i, unitId: lootTo })}>{l.taken ? 'Tomado' : 'Entregar'}</button>
            </div>
          ))}
        </div>
      )}
      {doors.length > 0 && (
        <div className="insp-block">
          <b>Puertas</b>
          {doors.map((x) => {
            const other = d.rooms.find((r) => r.id === (x.a === room.id ? x.b : x.a))
            return (
              <div key={x.a + x.b} className="spread">
                <span>{LOCKS[x.lock].icon} {LOCKS[x.lock].name} → {other?.name}</span>
                <button className={`btn xs ${x.open ? 'on' : ''}`} onClick={() => send({ type: 'dungeon.door', dungeonId: d.id, a: x.a, b: x.b, open: !x.open })}>{x.open ? 'Abierta' : 'Cerrada'}</button>
              </div>
            )
          })}
        </div>
      )}
      <span className="dim small">{view.combat ? 'Hay un combate activo.' : ''}</span>
    </section>
  )
}
