import { useEffect, useState } from 'react'
import { useGame, onFx, toast } from '../net/useGame'
import { Bar, Portrait, ItemName, TierTag, ConnBadge, signed, Counter, CondChips } from '../components/ui/bits'
import { talentRule, KIND_LABEL } from '../../shared/game/talents'
import { talentUsesLeft, ROWS, rowOf } from '../../shared/game/actions'
import { ATTRS, ATTR_NAMES, SKILLS, SKILL_NAMES, attrModifier, raceById, classById, HECHICERO_RACE_TALENTS, CLASS_STYLE, deriveStats, type Talent } from '../../shared/lore/lore'
import { itemById, SPELLS, SPELL_SCHOOLS, CATEGORY_INFO, tierById } from '../../shared/catalog/equipment'
import { FEATS, syncLevel, bondLevel, BOND_LEVELS, FEAT_AUTO } from '../../shared/catalog/chemistry'
import { CRYSTALS } from '../../shared/catalog/dungeons'
import { DAY_PHASES } from '../../shared/lore/brecha'
import type { Unit } from '../../shared/game/types'
import type { View } from '../net/useGame'
import { ActionComposer } from '../components/action/ActionComposer'

const TOKEN_KEY = 'brecha.playerToken'
const readToken = () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } }
const writeToken = (t: string | null) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch { /* modo privado */ } }

interface LobbyUnit { id: string; name: string; raceId?: string; classId?: string; glyph: string; level: number; claimed: boolean }
interface Lobby { campaign: string; squads: { id: string; name: string; color: string; sigil: string; units: LobbyUnit[] }[] }

export default function PlayerPage() {
  const [token, setToken] = useState<string | null>(readToken)
  useEffect(() => { document.title = 'Mi Reclamado · La Brecha Crisálida' }, [])
  return token ? <Sheet token={token} onLost={() => { writeToken(null); setToken(null) }} /> : <Join onJoined={(t) => { writeToken(t); setToken(t) }} />
}

/* ───────── Entrada: código → personaje ───────── */
function Join({ onJoined }: { onJoined: (token: string) => void }) {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('codigo') ?? '')
  const [name, setName] = useState('')
  const [lobby, setLobby] = useState<Lobby | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const { raw, status } = useGame(null, (msg) => {
    if (msg.t !== 'claim') return
    if (msg.ok) onJoined(String(msg.token))
    else { toast(String(msg.msg)); load() }
  })
  const load = () => fetch('/api/lobby').then((r) => r.json()).then(setLobby).catch(() => toast('No se pudo cargar la sala'))
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t) }, [])
  const submit = () => {
    if (!pick) return toast('Elige un personaje')
    raw({ t: 'claim', code, unitId: pick, player: name })
  }
  return (
    <div className="join">
      <ConnBadge status={status} />
      <div className="join-head">
        <div className="home-mark sm" aria-hidden>🦋</div>
        <h1>Entrar a la Criba</h1>
        <p className="muted">{lobby?.campaign ?? '…'}</p>
      </div>
      <div className="join-form">
        <label className="field">Código de sala<input className="input code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} autoCapitalize="characters" placeholder="ABC12" /></label>
        <label className="field">Tu nombre<input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Cómo te llamas en la mesa" /></label>
      </div>
      <h3 className="join-sub">Elige tu Reclamado</h3>
      {lobby?.squads.map((s) => (
        <div key={s.id} className="join-squad">
          <div className="join-squad-name" style={{ color: s.color }}>{s.sigil} {s.name}</div>
          <div className="join-units">
            {s.units.map((u) => (
              <button key={u.id} className={`join-unit ${pick === u.id ? 'on' : ''}`} disabled={u.claimed} onClick={() => setPick(u.id)}>
                <span className="ju-glyph">{u.glyph}</span>
                <b>{u.name}</b>
                <span>{raceById(u.raceId ?? '')?.name} · {classById(u.classId ?? '')?.name} · Nv {u.level}</span>
                {u.claimed && <em>Ocupado</em>}
              </button>
            ))}
          </div>
        </div>
      ))}
      {lobby && lobby.squads.every((s) => s.units.length === 0) && <p className="muted">El DM aún no ha preparado personajes.</p>}
      <button className="btn primary join-go" onClick={submit} disabled={!pick || !code || !name}>Entrar</button>
    </div>
  )
}

/* ───────── Hoja ───────── */
type Tab = 'accion' | 'estado' | 'equipo' | 'habilidades' | 'escuadron' | 'historia'

function Sheet({ token, onLost }: { token: string; onLost: () => void }) {
  const { view, status, error, send } = useGame({ role: 'player', token })
  const [tab, setTab] = useState<Tab>('estado')
  const [flash, setFlash] = useState<'dmg' | 'heal' | null>(null)
  const me = view?.me
  useEffect(() => onFx((fx) => {
    if (fx.t === 'hp' && fx.unitId === me?.id) {
      setFlash(fx.kind === 'dano' ? 'dmg' : 'heal')
      if (fx.kind === 'dano') navigator.vibrate?.([80, 40, 120])
      setTimeout(() => setFlash(null), 700)
    }
  }), [me?.id])
  useEffect(() => { if (status === 'rechazado') { toast(error ?? 'Acceso expirado'); onLost() } }, [status]) // eslint-disable-line react-hooks/exhaustive-deps
  const isMyTurn = !!(view?.combat && me && view.combat.order[view.combat.turn] === me.id)
  useEffect(() => { if (isMyTurn) { setTab('accion'); navigator.vibrate?.(200) } }, [isMyTurn])
  if (!view || !me) return <div className="loading">Cargando tu hoja…</div>
  const squad = view.squads.find((s) => s.id === me.squadId)
  const myTurn = view.turn.kind === 'escuadron' && view.turn.squadId === me.squadId
  const inCombatTurn = view.combat && view.combat.order[view.combat.turn] === me.id
  const phase = DAY_PHASES.find((p) => p.id === view.meta.phase)
  return (
    <div className={`sheet ${flash ? `flash-${flash}` : ''}`}>
      <ConnBadge status={status} />
      <div className={`sheet-status ${myTurn || inCombatTurn ? 'mine' : ''}`}>
        <span>Día {view.meta.day} · {phase?.icon} {phase?.name}</span>
        <b>{inCombatTurn ? '¡Tu turno en combate!' : myTurn ? 'Turno de tu escuadrón' : view.turn.kind === 'representante' ? 'Turno del representante' : view.combat ? `Combate · asalto ${view.combat.round}` : 'El DM narra'}</b>
      </div>
      <header className="sheet-head">
        <Portrait u={me} size={72} />
        <div className="grow">
          <h1>{me.name}</h1>
          <div className="muted">{raceById(me.raceId ?? '')?.name} · {classById(me.classId ?? '')?.name} · Nivel {me.level} · {me.xp}/10 PE</div>
          {squad && <div className="sheet-squad" style={{ color: squad.color }}>{squad.sigil} {squad.name}</div>}
        </div>
      </header>
      <section className="sheet-vitals">
        <div className="vital">
          <div className="spread"><span>Vida</span><b className="mono"><Counter value={me.pv} /> / {me.pvMax}</b></div>
          <Bar value={me.pv} max={me.pvMax} height={16} />
        </div>
        {me.mana !== null && me.manaMax !== null && (
          <div className="vital">
            <div className="spread"><span>Maná</span><b className="mono">{me.mana} / {me.manaMax}</b></div>
            <Bar value={me.mana} max={me.manaMax} kind="mana" height={10} />
          </div>
        )}
        <div className="sheet-quick">
          <div><small>DEF</small><b>{me.def}</b></div>
          <div><small>ATQ</small><b>{signed(me.atq)}</b></div>
          <div><small>MOV</small><b>{me.mov}</b></div>
          <div><small>INST</small><b>{signed(me.instinto)}</b></div>
        </div>
        {me.conditions.includes('muerto') && <div className="sheet-alert dead">✝ Has muerto. Solo una resurrección puede traerte de vuelta.</div>}
        {me.conditions.includes('incapacitado') && (
          <div className="sheet-alert">{me.conditions.includes('estable') ? '♥ Estás incapacitado pero estable: ya no te desangras. Necesitas curación para levantarte.' : `✚ ¡Te desangras! ${me.dying ?? '?'} asaltos para que un aliado te socorra o te cure.`}</div>
        )}
        <CondChips u={me} />
        {view.combat?.order.includes(me.id) && <div className="muted small">Posición: {ROWS[rowOf(me)].icon} {ROWS[rowOf(me)].name}</div>}
      </section>
      <nav className="sheet-tabs">
        {([['accion', view.intents?.[me.id] ? 'Acción •' : 'Acción'], ['estado', 'Estado'], ['equipo', 'Equipo'], ['habilidades', 'Habilidades'], ['escuadron', 'Escuadrón'], ['historia', 'Historia']] as [Tab, string][]).map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>
      <main className="sheet-body">
        {tab === 'accion' && (
          <div className="col">
            {!view.settings?.playerActions && <div className="card muted">El DM ha pausado las acciones. Puedes preparar tu plan.</div>}
            {view.combat && !inCombatTurn && !view.settings?.freeActions && <div className="card muted">Prepara tu acción: podrás tirar cuando llegue tu turno ({view.units[view.combat.order[view.combat.turn]]?.name ?? '…'} está actuando).</div>}
            <ActionComposer view={view} actorId={me.id} role="player" send={send} />
          </div>
        )}
        {tab === 'estado' && <StateTab me={me} />}
        {tab === 'equipo' && <GearTab me={me} />}
        {tab === 'habilidades' && <SkillsTab me={me} />}
        {tab === 'escuadron' && <SquadTab me={me} view={view} />}
        {tab === 'historia' && (
          <div className="col">
            <div className="card"><h4>Por qué te reclamaron</h4><p>{me.crime ?? '—'}</p></div>
            <div className="card"><h4>Trasfondo</h4><p>{me.background ?? '—'}</p></div>
            <button className="btn ghost sm" onClick={() => { if (confirm('¿Salir de este personaje en este dispositivo?')) onLost() }}>Cambiar de dispositivo o personaje</button>
          </div>
        )}
      </main>
    </div>
  )
}

function WhatCanIDo({ me }: { me: Unit }) {
  const w = me.equipped.weapon ? itemById(me.equipped.weapon) : undefined
  const dmg = w?.damage ? `${w.damage}${w.dmgBonus ? `+${w.dmgBonus}` : ''}` : '1d2'
  return (
    <div className="card actions">
      <h4>Qué puedes hacer</h4>
      <ul>
        <li><b>Atacar{w ? ` con ${w.name}` : ''}</b> 1d20 {signed(me.atq)} contra la DEF del blanco → daño {dmg}.{w?.reload ? ` Recargar cuesta ${w.reload} MOV.` : ''}</li>
        {me.spells.length > 0 && <li><b>Lanzar un hechizo</b>: 1d20 + mod de INT o SAB + POD del equipo. Ver Habilidades.</li>}
        <li><b>Actuar</b>: 1d20 + habilidad o modificador. 11+ suele ser éxito.</li>
        <li><b>Resistir</b> veneno (CON), trampas (DES), control mental (CAR) o ilusiones (SAB): 1d20 {signed(me.instinto)} + atributo.</li>
        <li><b>Posición en combate</b>: en la <b>vanguardia</b> golpeas cuerpo a cuerpo y proteges a los de atrás; en la <b>retaguardia</b> solo te alcanzan armas a distancia o con Alcance. Puedes cambiar de fila una vez por asalto, en tu turno.</li>
        <li><b>Socorrer</b>: si un aliado cae a 0 PV tiene 10 asaltos; una prueba de Supervivencia lo estabiliza.</li>
        <li><b>Moverte</b>: {me.mov} MOV por turno fuera de combate.</li>
        <li><b>Química</b>: pide al escuadrón una proeza. Ver Escuadrón.</li>
      </ul>
    </div>
  )
}

function StateTab({ me }: { me: Unit }) {
  const race = raceById(me.raceId ?? '')
  // Atributos efectivos: base + raza + talentos (misma fórmula que el servidor).
  const eff = me.raceId && me.classId ? deriveStats({ raceId: me.raceId, classId: me.classId, level: me.level, attributes: me.attributes, talents: me.talents }).attributes : me.attributes
  const totalAttr = (k: (typeof ATTRS)[number]) => eff[k]
  return (
    <div className="col">
      <WhatCanIDo me={me} />
      <div className="card">
        <h4>Atributos</h4>
        <div className="attr-grid">
          {ATTRS.map((k) => {
            const v = totalAttr(k)
            return <div key={k} className="attr"><small>{ATTR_NAMES[k]}</small><b>{v}</b><span className="mono">{signed(attrModifier(v))}</span></div>
          })}
        </div>
      </div>
      <div className="card">
        <h4>Habilidades</h4>
        <div className="skill-list">{SKILLS.map((s) => <div key={s} className="spread"><span>{SKILL_NAMES[s]}</span><b className="mono">{signed(me.skills[s] ?? 0)}</b></div>)}</div>
      </div>
      <div className="card"><h4>Dado de aguante</h4><p>{race?.dadoAguante} · se tira contra la locura (1d20) al presenciar horrores o usar magia prohibida.</p></div>
    </div>
  )
}

function GearTab({ me }: { me: Unit }) {
  const equippedIds = new Set(Object.values(me.equipped).filter(Boolean))
  const gear = [...new Set(me.gear)]
  return (
    <div className="col">
      {gear.length === 0 && <p className="muted">Sin equipo.</p>}
      {gear.map((id) => {
        const it = itemById(id)
        if (!it) return null
        const count = me.gear.filter((g) => g === id).length
        return (
          <div key={id} className={`card item ${equippedIds.has(id) ? 'equipped' : ''}`} style={{ ['--tc' as string]: tierById(it.tier).color }}>
            <div className="spread">
              <b><ItemName id={id} />{count > 1 ? ` ×${count}` : ''}</b>
              <TierTag tier={it.tier} />
            </div>
            <div className="item-meta">
              <span>{CATEGORY_INFO[it.category].name}</span>
              {equippedIds.has(id) && <span className="chip">Equipado</span>}
              {it.damage && <span>Daño {it.damage}{it.dmgBonus ? `+${it.dmgBonus}` : ''}</span>}
              {it.atq ? <span>ATQ {signed(it.atq)}</span> : null}
              {it.def ? <span>DEF +{it.def}</span> : null}
              {it.pod ? <span>POD +{it.pod}</span> : null}
              {it.mana ? <span>Maná +{it.mana}</span> : null}
              {it.movCost ? <span>MOV −{it.movCost}</span> : null}
              {it.range && <span>{it.range}</span>}
              {it.reload ? <span>Recarga {it.reload} MOV</span> : null}
            </div>
            {it.properties.length > 0 && <div className="item-props">{it.properties.join(' · ')}</div>}
            {it.effect && <p className="item-effect">{it.effect}</p>}
            {it.lore && <p className="item-lore">«{it.lore}»</p>}
          </div>
        )
      })}
      <div className="card"><h4>Coronas</h4><p className="mono big">{me.coins}</p></div>
    </div>
  )
}

function SkillsTab({ me }: { me: Unit }) {
  const race = raceById(me.raceId ?? '')
  const cls = classById(me.classId ?? '')
  const pool: Talent[] = [...(race?.talentos ?? []), ...(cls?.talentos ?? []), ...((me.raceId && HECHICERO_RACE_TALENTS[me.raceId]) || [])]
  const talents = me.talents.map((id) => pool.find((t) => t.id === id)).filter(Boolean) as Talent[]
  const pod = Object.values(me.equipped).reduce((s, id) => s + (id ? itemById(id)?.pod ?? 0 : 0), 0)
  const affinity = new Set(Object.values(me.equipped).flatMap((id) => (id ? itemById(id)?.spellAffinity ?? [] : [])))
  return (
    <div className="col">
      <h4 className="sec">Talentos</h4>
      {talents.map((t) => {
        const rule = talentRule(t.id)
        const k = KIND_LABEL[rule.kind]
        const left = talentUsesLeft(me, t.id)
        return (
          <div key={t.id} className={`card talent k-${rule.kind}`}>
            <div className="spread"><b>{t.name}</b><span className="chip" title={k.desc}>{k.icon} {k.label}{left !== null ? ` · ${left} uso${left === 1 ? '' : 's'}` : ''}</span></div>
            <p>{t.description}</p>
            <p className="talent-engine">{rule.engine}</p>
          </div>
        )
      })}
      {me.classId && <div className="card talent cls"><b>{CLASS_STYLE[me.classId].glyph} {cls?.name} · {CLASS_STYLE[me.classId].role}</b><p>{cls?.description}</p></div>}
      {me.spells.length > 0 && (
        <>
          <h4 className="sec">Hechizos · POD del equipo +{pod}</h4>
          {me.spells.map((id) => {
            const s = SPELLS.find((x) => x.id === id)
            if (!s) return null
            const sc = SPELL_SCHOOLS[s.school]
            return (
              <div key={id} className="card spell" style={{ ['--sc' as string]: sc.color }}>
                <div className="spread"><b>{s.name}</b><span className="chip">{s.cost} maná</span></div>
                <div className="spell-school">{sc.name}{affinity.has(s.school) ? ' · potenciado por tu foco (POD×2)' : ''}{s.forbidden ? ' · PROHIBIDA' : ''}</div>
                <p>{s.effect}</p>
                <small className="muted">Escalado: {s.scaling}</small>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}

function SquadTab({ me, view }: { me: Unit; view: View }) {
  const squad = view.squads.find((s) => s.id === me.squadId)
  if (!squad) return <p className="muted">Sin escuadrón.</p>
  const lvl = syncLevel(squad.chemistry.earned)
  const mates = squad.memberIds.filter((id) => id !== me.id).map((id) => view.units[id]).filter(Boolean)
  return (
    <div className="col">
      <div className="card chem">
        <div className="spread"><h4>Química</h4><b className="chem-pool">{squad.chemistry.pool}</b></div>
        <div className="muted">{lvl.name} · Sintonía {lvl.level} · {lvl.desc}</div>
        {squad.crystals.length > 0 && <div className="row">{squad.crystals.map((c) => { const cr = CRYSTALS.find((x) => x.id === c); return <span key={c} className="chip" style={{ color: cr?.color }}>◆ {cr?.name}</span> })}</div>}
      </div>
      <h4 className="sec">Compañeros</h4>
      {mates.map((u) => {
        const pts = squad.bonds[[me.id, u.id].sort().join('|')] ?? 0
        const b = BOND_LEVELS[bondLevel(pts)]
        return (
          <div key={u.id} className="card mate">
            <Portrait u={u} size={36} />
            <div className="grow">
              <div className="spread"><b>{u.name}</b><span className="mono">{u.pv}/{u.pvMax}</span></div>
              <Bar value={u.pv} max={u.pvMax} height={6} />
              <small className="muted">Vínculo: {b.name} ({pts} pts){b.level > 0 ? ` · ${b.effect}` : ''}</small>
            </div>
          </div>
        )
      })}
      <h4 className="sec">Proezas disponibles</h4>
      {FEATS.map((f) => {
        const unlocked = lvl.level >= f.minSync
        const afford = squad.chemistry.pool >= f.cost
        return (
          <div key={f.id} className={`card feat ${unlocked ? '' : 'locked'} ${unlocked && afford ? 'ready' : ''}`}>
            <div className="spread"><b>{f.icon} {f.name}</b><span className="chip">{f.cost} ⟡</span></div>
            <p>{f.effect}</p>
            {FEAT_AUTO[f.id]?.engine && <small className="ok">⚙ {FEAT_AUTO[f.id].engine}</small>}
            {!unlocked && <small className="muted">Se desbloquea con Sintonía {f.minSync}</small>}
            {unlocked && !afford && <small className="muted">Faltan {f.cost - squad.chemistry.pool} de Química</small>}
            {unlocked && afford && <small className="ok">Pídesela al DM: él la activa.</small>}
          </div>
        )
      })}
    </div>
  )
}
