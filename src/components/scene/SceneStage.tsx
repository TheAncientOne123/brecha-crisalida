import type { View } from '../../net/useGame'
import { ArenaMap } from './ArenaMap'
import { DungeonMap, RoomTiles } from './DungeonMap'
import { BannerLayer, DiceLayer, FeatFlash, OutcomeLayer, useHitFlash, useHpFloaters } from './FxLayers'
import { describeIntent, type Ctx } from '../../../shared/game/actions'
import { itemById, SPELLS } from '../../../shared/catalog/equipment'
import { ACTION_KINDS } from '../../../shared/game/actions'
import { Bar, Portrait, unitSubtitle, Counter, CondChips } from '../ui/bits'
import { rowOf, terrainText } from '../../../shared/game/actions'
import { biomeById } from '../../../shared/catalog/arena'
import { BRAND, DAY_PHASES } from '../../../shared/lore/brecha'
import { venueById, ARENA_EVENTS, EVENT_KINDS } from '../../../shared/catalog/arena'
import { CRYSTALS, roomKind, themeById, TIMED_ROOMS } from '../../../shared/catalog/dungeons'
import { GUILDS, MAGES, repTier, MACULA_TIERS } from '../../../shared/catalog/guilds'
import { syncLevel } from '../../../shared/catalog/chemistry'
import { monsterById } from '../../../shared/catalog/monsters'
import type { Unit } from '../../../shared/game/types'

/* ───────── HUD superior ───────── */
function Hud({ view }: { view: View }) {
  const phase = DAY_PHASES.find((p) => p.id === view.meta.phase)!
  const turnSquad = view.squads.find((s) => s.id === view.turn.squadId)
  const alive = view.squads.filter((s) => s.status === 'activo').length
  return (
    <div className="hud">
      <div className="hud-day">
        <span className="hud-daynum">Día {view.meta.day}</span>
        <span className="hud-phase">{phase.icon} {phase.name}</span>
      </div>
      <div className={`hud-turn k-${view.turn.kind}`}>
        {view.turn.kind === 'escuadron' && <>⚔ Turno de <b style={{ color: turnSquad?.color }}>{turnSquad?.name ?? 'los escuadrones'}</b></>}
        {view.turn.kind === 'representante' && <>♛ Turno del representante <b>{turnSquad?.representative?.name ?? ''}</b></>}
        {view.turn.kind === 'evento' && <>☄ Evento en curso</>}
        {view.turn.kind === 'dm' && <>☾ El DM narra</>}
      </div>
      <div className="hud-right">
        <div className="hud-crystals" title="Cristales primigenios">
          {CRYSTALS.map((c) => {
            const st = view.crystals[c.id]
            const holder = view.squads.find((s) => s.id === st?.holder)
            return (
              <div key={c.id} className={`hud-crystal ${st?.atAltar ? 'altar' : holder ? 'held' : ''}`} style={{ ['--c' as string]: c.color }} title={`${c.name}${holder ? ` · ${holder.name}` : st?.atAltar ? ' · en el Altar' : ''}`}>
                <span>◆</span>
                {holder && <em style={{ background: holder.color }}>{holder.sigil}</em>}
              </div>
            )
          })}
        </div>
        <div className="hud-alive"><b>{alive}</b> escuadrones en pie</div>
      </div>
    </div>
  )
}

/* ───────── Título ───────── */
function TitleScene({ view }: { view: View }) {
  const venue = venueById(view.meta.venueId)
  return (
    <div className="scene-title">
      <div className="title-chrysalis" aria-hidden>
        <div className="cr-ring r1" /><div className="cr-ring r2" /><div className="cr-ring r3" />
        <div className="cr-core">🦋</div>
      </div>
      <div className="title-kicker">{view.meta.campaign} · Edición {view.meta.edition}</div>
      <h1 className="title-brand">{BRAND.name}</h1>
      <div className="title-tagline">{BRAND.tagline}</div>
      <div className="title-venue">{venue?.name}<span>{venue?.desc}</span></div>
      <div className="title-join">
        <span>Entra desde tu dispositivo</span>
        <b className="mono">{location.host}/jugar</b>
        <span>Código</span>
        <b className="mono code">{view.meta.joinCode}</b>
      </div>
    </div>
  )
}

/* ───────── Arena ───────── */
function ArenaScene({ view }: { view: View }) {
  const venue = venueById(view.meta.venueId)
  const players = view.squads.filter((s) => s.kind === 'jugadores')
  return (
    <div className="scene-arena">
      <div className="arena-frame"><ArenaMap view={view} /></div>
      <aside className="arena-side">
        <div className="side-title">{venue?.name}</div>
        <div className="side-sub">{venue?.signature}</div>
        {players.map((s) => {
          const lvl = syncLevel(s.chemistry.earned)
          return (
            <div key={s.id} className="side-squad" style={{ ['--c' as string]: s.color }}>
              <div className="spread"><b>{s.sigil} {s.name}</b><span className="chip">Química {s.chemistry.pool}</span></div>
              <div className="side-sync">{lvl.name} · Sintonía {lvl.level}</div>
              {s.memberIds.map((id) => view.units[id]).filter(Boolean).map((u) => (
                <div key={u.id} className={`side-unit ${u.pv === 0 ? 'down' : ''}`}>
                  <Portrait u={u} size={26} />
                  <div className="grow"><div className="side-uname">{u.name}</div><Bar value={u.pv} max={u.pvMax} height={6} /></div>
                  <span className="mono side-hp">{u.pv}</span>
                </div>
              ))}
            </div>
          )
        })}
        <div className="side-legend">
          {view.squads.filter((s) => s.kind === 'npc' && s.status === 'activo' && s.visible).map((s) => (
            <span key={s.id} className="chip" style={{ borderColor: s.color, color: s.color }}>{s.sigil} {s.name}</span>
          ))}
        </div>
      </aside>
    </div>
  )
}

/* ───────── Catacumba ───────── */
function DungeonScene({ view }: { view: View }) {
  const d = view.dungeons.find((x) => x.id === view.scene.dungeonId) ?? view.dungeons[0]
  if (!d) return <div className="scene-empty">No hay catacumba activa</div>
  const theme = themeById(d.theme)
  const room = d.rooms.find((r) => r.id === d.partyRoomId)
  const k = room ? roomKind(room.kind) : null
  const timed = room?.timedRoomId ? TIMED_ROOMS.find((t) => t.id === room.timedRoomId) : undefined
  const crystal = CRYSTALS.find((c) => c.id === d.crystalId)
  return (
    <div className="scene-dungeon" style={{ ['--t1' as string]: theme.palette[0], ['--t2' as string]: theme.palette[1] }}>
      <div className="dungeon-left">
        <div className="dungeon-head">
          <h2>{theme.name}</h2>
          <span className="muted">{theme.desc}</span>
          {crystal && <span className="chip" style={{ color: crystal.color, borderColor: crystal.color }}>◆ {crystal.name}</span>}
        </div>
        <div className="dungeon-frame"><DungeonMap dungeon={d} /></div>
      </div>
      {room && k && (
        <aside className="room-card" style={{ ['--k' as string]: k.color }}>
          <div className="room-kind">{k.icon} {k.name}</div>
          <h2 className="room-name">{room.name}</h2>
          <p className="room-amb">«{room.ambience}»</p>
          <RoomTiles room={room} palette={theme.palette} />
          <div className="layers">
            <div className="layer"><b>Visible</b>{room.layers.visible}</div>
            {room.layers.oculto && <div className="layer l-oculto"><b>👁 Oculto</b>{room.layers.oculto.text}</div>}
            {room.layers.arcano && <div className="layer l-arcano"><b>✦ Arcano</b>{room.layers.arcano.text}</div>}
            {room.layers.secreto && <div className="layer l-secreto"><b>◌ Secreto</b>{room.layers.secreto}</div>}
          </div>
          {room.enemies.length > 0 && !room.cleared && (
            <div className="room-enemies">{room.enemies.map((e) => { const m = monsterById(e.monsterId); return <span key={e.monsterId} className="chip">{m?.glyph} {m?.name}{e.count > 1 ? ` ×${e.count}` : ''}</span> })}</div>
          )}
          {timed && <div className="room-timed">⏳ {timed.name}: {timed.setup}</div>}
        </aside>
      )}
    </div>
  )
}

/* ───────── Combate ───────── */
function CombatCard({ u, active, floats, hitAt, aimedBy, planning }: { u: Unit; active: boolean; floats: { key: number; delta: number; crit?: boolean }[]; hitAt?: number; aimedBy: string[]; planning: boolean }) {
  const shaking = hitAt && Date.now() - hitAt < 600
  const dead = u.conditions.includes('muerto')
  const bleeding = u.conditions.includes('incapacitado') && !u.conditions.includes('estable')
  return (
    <div key={shaking ? hitAt : 'idle'} className={`ccard ${u.kind} ${active ? 'active' : ''} ${u.pv === 0 ? 'down' : ''} ${dead ? 'dead' : ''} ${shaking ? 'hit' : ''} ${aimedBy.length ? 'aimed' : ''} ${planning ? 'planning' : ''}`}>
      {dead && <div className="ccard-dead">✝</div>}
      {bleeding && <div className="ccard-dying" title="Asaltos para salvarlo">✚ {u.dying ?? '?'}</div>}
      {aimedBy.length > 0 && <div className="reticle" aria-hidden><i /><i /><i /><i /></div>}
      {aimedBy.length > 0 && <div className="aimed-by">🎯 {aimedBy.join(', ')}</div>}
      {planning && <div className="planning-chip">planeando…</div>}
      {floats.map((f) => <div key={f.key} className={`floater ${f.delta < 0 ? 'dmg' : 'heal'} ${f.crit ? 'crit' : ''}`}>{f.delta > 0 ? `+${f.delta}` : f.delta}</div>)}
      <Portrait u={u} size={64} />
      <div className="ccard-name">{u.name}</div>
      <div className="ccard-sub">{unitSubtitle(u)}</div>
      <Bar value={u.pv} max={u.pvMax} height={12} />
      <div className="ccard-nums mono"><b><Counter value={u.pv} /></b>/{u.pvMax} PV{u.mana !== null && u.manaMax ? <span className="mana"> · {u.mana} MN</span> : null}</div>
      <div className="ccard-stats mono"><span>DEF {u.def}</span><span>ATQ {u.atq >= 0 ? '+' : ''}{u.atq}</span></div>
      <CondChips u={u} small />
    </div>
  )
}

function Rank({ title, units, card, front = false }: { title: string; units: Unit[]; card: (u: Unit) => React.ReactNode; front?: boolean }) {
  if (!units.length) return null
  return (
    <div className={`rank ${front ? 'front' : 'back'}`}>
      <div className="rank-title">{title}</div>
      <div className="rank-cards">{units.map(card)}</div>
    </div>
  )
}

function CombatScene({ view }: { view: View }) {
  const floats = useHpFloaters()
  const hits = useHitFlash()
  const c = view.combat
  if (!c) return <div className="scene-empty">Sin combate activo</div>
  const order = c.order.map((id) => view.units[id]).filter(Boolean)
  const activeId = c.order[c.turn]
  const playerSquadIds = new Set(view.squads.filter((s) => s.kind === 'jugadores').map((s) => s.id))
  const allies = order.filter((u) => u.squadId && playerSquadIds.has(u.squadId))
  const foes = order.filter((u) => !(u.squadId && playerSquadIds.has(u.squadId)))
  const intents = Object.values(view.intents ?? {})
  const aimedBy = (id: string) => intents.filter((i) => i.targetId === id && i.actorId !== id).map((i) => view.units[i.actorId]?.name.split(' ')[0]).filter(Boolean) as string[]
  const card = (u: Unit) => <CombatCard key={u.id} u={u} active={u.id === activeId} floats={floats.filter((f) => f.unitId === u.id)} hitAt={hits[u.id]} aimedBy={aimedBy(u.id)} planning={!!view.intents?.[u.id]} />
  return (
    <div className="scene-combat">
      <div className="combat-top">
        <div className="combat-round">Asalto <b>{c.round}</b></div>
        <div className="combat-label">{c.label}<span className="combat-terrain" style={{ ['--b' as string]: c.biome ? biomeById(c.biome).color : '#6b3fc2' }} title={terrainText(c.biome)}>{c.biome ? biomeById(c.biome).name : 'Catacumba'}</span></div>
        <div className="initiative">
          {order.map((u) => (
            <div key={u.id} className={`init ${u.id === activeId ? 'now' : ''} ${u.pv === 0 ? 'down' : ''} ${u.kind}`} title={u.name}>
              <Portrait u={u} size={34} />
            </div>
          ))}
        </div>
      </div>
      <div className="combat-field">
        <div className="side allies">
          <Rank title="Retaguardia" units={allies.filter((u) => rowOf(u) === 'retaguardia')} card={card} />
          <Rank title="Vanguardia" units={allies.filter((u) => rowOf(u) !== 'retaguardia')} card={card} front />
        </div>
        <div className="combat-vs">VS</div>
        <div className="side foes">
          <Rank title="Vanguardia" units={foes.filter((u) => rowOf(u) !== 'retaguardia')} card={card} front />
          <Rank title="Retaguardia" units={foes.filter((u) => rowOf(u) === 'retaguardia')} card={card} />
        </div>
      </div>
    </div>
  )
}

/* ───────── Gremios ───────── */
function GuildScene({ view }: { view: View }) {
  const sq = view.squads.find((s) => s.id === (view.turn.kind === 'representante' && view.turn.squadId ? view.turn.squadId : view.scene.focusSquadId)) ?? view.squads.find((s) => s.kind === 'jugadores')
  const rep = sq ? view.reps[sq.id] : undefined
  const macula = rep ? [...MACULA_TIERS].reverse().find((m) => rep.macula >= m.at)! : MACULA_TIERS[0]
  return (
    <div className="scene-guilds">
      <div className="guild-head">
        <div className="guild-kicker">Consejo de gremios · {sq?.name}</div>
        <h2>{view.turn.kind === 'representante' ? 'Turno del representante' : 'Los gremios de la academia'}</h2>
        {sq?.representative && <div className="guild-rep-name">♛ {sq.representative.name}</div>}
        {rep && (
          <div className="guild-meta">
            <div className="audiences">Audiencias {Array.from({ length: 3 }, (_, i) => <i key={i} className={i < rep.audiences ? 'on' : ''} />)}</div>
            <div className={`macula m${Math.min(4, Math.floor(rep.macula / 3))}`}>🦋 Mácula <b>{rep.macula}</b> · {macula.name}</div>
          </div>
        )}
      </div>
      <div className="guild-row">
        {GUILDS.map((g) => {
          const r = rep?.rep[g.id] ?? 0
          const tier = repTier(r)
          const mages = MAGES.filter((m) => m.guild === g.id)
          return (
            <div key={g.id} className={`guild-banner g-${g.id}`} style={{ ['--g' as string]: g.color, ['--gg' as string]: g.glow }}>
              <div className="gb-sigil">{g.sigil}</div>
              <div className="gb-name">{g.name}</div>
              <div className="gb-domain">{g.domain}</div>
              <div className="gb-meter">
                <div className="gb-track"><i style={{ left: '50%', width: `${Math.abs(r) / 2}%`, transform: r < 0 ? 'translateX(-100%)' : undefined, background: r < 0 ? '#d9534f' : g.color }} /></div>
                <div className="spread"><span style={{ color: tier.color }}>{tier.name}</span><span className="mono">{r > 0 ? '+' : ''}{r}</span></div>
              </div>
              <div className="gb-favors"><b className="mono"><Counter value={rep?.favors[g.id] ?? 0} /></b> {g.currency}</div>
              <div className="gb-mages">{mages.map((m) => <span key={m.id} title={`${m.name} — ${m.title}`} className={`mage-dot ${m.rank}`}>{m.portrait}</span>)}</div>
              <div className="gb-motto">«{g.motto}»</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ───────── Evento ───────── */
function EventScene({ view }: { view: View }) {
  const ev = ARENA_EVENTS.find((e) => e.id === view.scene.eventId)
  if (!ev) return <div className="scene-empty">Sin evento</div>
  const k = EVENT_KINDS[ev.kind]
  return (
    <div className="scene-event" style={{ ['--k' as string]: k.color }}>
      <div className="event-card">
        <div className="event-kind">{k.name}</div>
        <div className="event-icon">{ev.icon}</div>
        <h1 className="event-name">{ev.name}</h1>
        <p className="event-text">{ev.text}</p>
        <div className="event-mech">{ev.mechanics}</div>
      </div>
    </div>
  )
}

/* ───────── Resultado ───────── */
function ResultScene({ view }: { view: View }) {
  const o = view.scene.outcome
  if (!o) return null
  return (
    <div className={`scene-result ${o.kind}`}>
      <div className="result-rays" />
      <div className="result-word">{o.kind === 'victoria' ? 'VICTORIA' : 'DERROTA'}</div>
      <div className="result-title">{o.title !== (o.kind === 'victoria' ? 'Victoria' : 'Derrota') ? o.title : ''}</div>
      {o.sub && <div className="result-sub">{o.sub}</div>}
    </div>
  )
}

/* ───────── Planes declarados: lo que los jugadores están eligiendo, antes de tirar ───────── */
function PlanBar({ view }: { view: View }) {
  const ctx = view as unknown as Ctx
  const current = view.combat?.order[view.combat.turn]
  const list = Object.values(view.intents ?? {})
    .filter((i) => view.units[i.actorId])
    .sort((a, b) => (a.actorId === current ? -1 : b.actorId === current ? 1 : b.at - a.at))
    .slice(0, 3)
  if (!list.length) return null
  return (
    <div className="planbar">
      {list.map((i) => {
        const a = view.units[i.actorId]
        const t = i.targetId ? view.units[i.targetId] : undefined
        const k = ACTION_KINDS.find((x) => x.id === i.kind)
        const what = i.kind === 'atacar' ? (i.weaponId === 'natural' ? 'Ataque natural' : itemById(i.weaponId ?? '')?.name) : i.kind === 'hechizo' ? SPELLS.find((x) => x.id === i.spellId)?.name : i.kind === 'objeto' ? itemById(i.itemId ?? '')?.name : undefined
        return (
          <div key={i.actorId} className={`plan ${i.actorId === current ? 'now' : ''}`}>
            <Portrait u={a} size={44} />
            <div className="plan-body">
              <div className="plan-kind">{k?.icon} {k?.name}{what ? ` · ${what}` : ''}{i.stance && i.stance !== 'normal' && i.kind === 'atacar' ? ` · ${i.stance}` : ''}</div>
              <div className="plan-desc">{describeIntent(ctx, i)}</div>
            </div>
            {t && t.id !== a.id && <><span className="plan-arrow">➜</span><Portrait u={t} size={44} /></>}
            <div className="plan-wait">esperando la tirada…</div>
          </div>
        )
      })}
    </div>
  )
}

/* ───────── Escenario ───────── */
export function SceneStage({ view, embedded = false }: { view: View; embedded?: boolean }) {
  const id = view.scene.id
  const timer = view.scene.timer
  return (
    <div className="stage-shell">
    <div className={`stage s-${id} ${embedded ? 'embedded' : ''}`}>
      <div className="stage-bg" aria-hidden><div className="motes" /></div>
      {id !== 'titulo' && id !== 'resultado' && <Hud view={view} />}
      <div key={id} className="scene-wrap">
        {id === 'titulo' && <TitleScene view={view} />}
        {id === 'arena' && <ArenaScene view={view} />}
        {id === 'dungeon' && <DungeonScene view={view} />}
        {id === 'combate' && <CombatScene view={view} />}
        {id === 'gremios' && <GuildScene view={view} />}
        {id === 'evento' && <EventScene view={view} />}
        {id === 'resultado' && <ResultScene view={view} />}
      </div>
      {timer && (
        <div className={`timer ${timer.left <= 1 ? 'last' : ''}`}>
          <div className="timer-label">{timer.label}</div>
          <div className="timer-pips">{Array.from({ length: timer.total }, (_, i) => <i key={i} className={i < timer.left ? 'on' : ''} />)}</div>
          <div className="timer-num mono">{timer.left}</div>
        </div>
      )}
      {id !== 'titulo' && id !== 'resultado' && <PlanBar view={view} />}
      <BannerLayer banner={view.banner} />
      <OutcomeLayer />
      <FeatFlash />
      <DiceLayer compact={embedded} />
    </div>
    </div>
  )
}
