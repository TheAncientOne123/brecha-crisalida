import { useEffect, useRef, useState } from 'react'
import type { Command } from '../../../shared/game/engine'
import type { ActionKind, Intent, Row, Stance } from '../../../shared/game/types'
import type { View } from '../../net/useGame'
import { onFx } from '../../net/useGame'
import { Bar, Portrait, signed } from '../ui/bits'
import {
  ACTION_KINDS, STANCES, ROWS, CHECK_OPTIONS, attackProfile, attackMode, canResolve, checkMod, checkMode, describeIntent, defAgainst,
  effectiveDef, hitChance, needsTarget, spellProfile, validTargets, weaponOptions, weaponReach, reachBlock, enemiesOf, rowOf, effRow,
  actionTalents, talentUsesLeft, talentBlock, actBlock, REACH_NAME, autoSuccess, suggestIntent, type Ctx,
} from '../../../shared/game/actions'
import { itemById, itemUse, SPELLS, SPELL_SCHOOLS, tierById } from '../../../shared/catalog/equipment'
import { conditionInfo } from '../../../shared/game/conditions'

const pct = (p: number) => `${Math.round(p * 100)}%`
const MODE_TXT: Record<string, string> = { ventaja: 'con ventaja', desventaja: 'con desventaja', enfatizado: 'enfatizado', normal: '' }

/**
 * Panel para declarar una acción. Cada elección se envía al servidor al instante (la escena muestra el plan),
 * pero nada se resuelve hasta pulsar «Tirar». Si algo no se puede, el panel dice por qué.
 */
export function ActionComposer({ view, actorId, role, send, compact = false }: { view: View; actorId: string; role: 'player' | 'dm'; send: (c: Command) => void; compact?: boolean }) {
  const ctx = view as unknown as Ctx
  const actor = view.units[actorId]
  const intent = view.intents?.[actorId]
  const [note, setNote] = useState(intent?.note ?? '')
  const [result, setResult] = useState<{ text: string; tone: string; key: number } | null>(null)
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => setNote(intent?.note ?? ''), [intent?.kind, intent?.note && intent.by === 'dm' ? intent.note : '']) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onFx((fx) => {
    if (fx.t === 'cancel') { setResult(null); return }
    if (fx.t !== 'outcome' || fx.actorId !== actorId) return
    const key = Date.now()
    setResult({ text: fx.text, tone: fx.tone, key })
    setTimeout(() => setResult((r) => (r?.key === key ? null : r)), 6000)
  }), [actorId])
  if (!actor) return null

  const set = (patch: Partial<Intent>) => send({ type: 'intent.set', intent: { actorId, ...patch } })
  const kind = intent?.kind
  const c = view.combat
  const inCombat = !!c?.order.includes(actorId)
  const spells = actor.spells.map((id) => SPELLS.find((s) => s.id === id)).filter(Boolean) as typeof SPELLS
  const consumables = [...new Set(actor.gear)].filter((id) => itemById(id)?.slot === 'consumible')
  const talents = actionTalents(actor)
  const downAllies = validTargets(ctx, { actorId, kind: 'socorrer' })
  const kinds = ACTION_KINDS.filter((k) =>
    (k.id !== 'hechizo' || spells.length) && (k.id !== 'objeto' || consumables.length) && (k.id !== 'atacar' || c) &&
    (k.id !== 'talento' || talents.length) && (k.id !== 'socorrer' || downAllies.length))
  const targets = intent ? validTargets(ctx, intent) : []
  const status = intent ? canResolve(ctx, intent, role) : { ok: false as const, reason: 'Elige qué vas a hacer' }
  const blocked = actBlock(actor)
  const sug = role === 'dm' && inCombat ? suggestIntent(ctx, actorId) : null
  const isNpc = !actor.player

  // Previsualización de la tirada y motivos de ventaja/desventaja
  let preview = ''
  let reasons: string[] = []
  if (intent?.kind === 'atacar' && intent.weaponId) {
    const p = attackProfile(actor, intent.weaponId, intent.stance, ctx)
    const t = intent.targetId ? view.units[intent.targetId] : undefined
    const am = attackMode(ctx, actor, t, intent.weaponId)
    const mode = intent.mode && intent.mode !== 'normal' ? intent.mode : am.mode
    reasons = [...am.adv.map((r) => `ventaja: ${r}`), ...am.dis.map((r) => `desventaja: ${r}`)]
    const def = t ? defAgainst(ctx, actor, t, intent.weaponId) : 0
    preview = `1d20 ${signed(p.atq)}${t ? ` contra DEF ${def} → ${pct(hitChance(p.atq, def, mode))}${MODE_TXT[mode] ? ` (${MODE_TXT[mode]})` : ''}` : ''} · daño ${p.dice}${p.dmgBonus ? signed(p.dmgBonus) : ''}${p.critFrom < 20 ? ` · crítico ${p.critFrom}–20` : ''}`
  } else if (intent?.kind === 'hechizo' && intent.spellId) {
    const p = spellProfile(actor, intent.spellId)
    const t = intent.targetId ? view.units[intent.targetId] : undefined
    preview = p.mech.kind === 'cura' ? `Siempre funciona · cura ${p.mech.dice ?? '—'}${p.power ? ` + ${p.power}` : ''}` :
      `1d20 ${signed(p.castMod + p.pod)} contra ${p.mech.kind === 'ataque' ? (t ? `DEF ${effectiveDef(t)}` : 'DEF') : `CD ${intent.dc ?? 11}`}${p.mech.dice ? ` · daño ${p.mech.dice}${p.power ? ` + ${p.power}` : ''}` : ''}${p.affinity ? ' · foco afín (POD×2)' : ''}${p.concentrated ? ' · concentrado (ventaja, POD×2)' : ''}`
    if (p.cost) preview += ` · ${p.cost} maná`
  } else if (intent?.kind === 'objeto' && intent.itemId) {
    const u = itemUse(intent.itemId)
    preview = u?.heal ? `Cura ${u.heal}` : u?.mana ? `Recupera ${u.mana} de maná` : u?.revive ? 'Devuelve la vida' : u?.cure ? `Elimina: ${u.cure.join(', ')}` : itemById(intent.itemId)?.effect ?? ''
  } else if (intent?.kind === 'talento' && intent.talentId) {
    const t = talents.find((x) => x.id === intent.talentId)
    preview = t?.action.summary ?? ''
  } else if (intent?.kind === 'socorrer') {
    const m = checkMod(actor, 'supervivencia', ctx)
    preview = autoSuccess(actor, 'supervivencia') ? 'Éxito automático (Superviviente letal)' : `Supervivencia 1d20 ${signed(m)} contra CD ${intent.dc ?? 11} → ${pct(hitChance(m, intent.dc ?? 11))} · con éxito deja de desangrarse`
  } else if (intent?.kind === 'prueba' && intent.check) {
    const m = checkMod(actor, intent.check, ctx)
    const cm = checkMode(actor, intent.check)
    reasons = [...cm.adv.map((r) => `ventaja: ${r}`), ...cm.dis.map((r) => `desventaja: ${r}`)]
    const mode = intent.mode && intent.mode !== 'normal' ? intent.mode : cm.mode
    preview = autoSuccess(actor, intent.check) ? 'Éxito automático (Superviviente letal)' : `1d20 ${signed(m)} contra CD ${intent.dc ?? 11} → ${pct(hitChance(m, intent.dc ?? 11, mode))}`
  }

  const canMove = inCombat && !actor.conditions.includes('enraizado') && actor.pv > 0 && (role === 'dm' || ((view.settings.freeActions || c?.order[c.turn] === actorId) && c?.moved?.[actorId] !== c?.round))
  const moveWhy = !inCombat ? '' : actor.conditions.includes('enraizado') ? 'Enraizado: no puedes moverte' : role === 'player' && c?.moved?.[actorId] === c?.round ? 'Ya te moviste este asalto' : role === 'player' && !view.settings.freeActions && c?.order[c.turn] !== actorId ? 'Te podrás mover en tu turno' : ''

  return (
    <div className={`composer ${compact ? 'compact' : ''}`}>
      {blocked && <div className="comp-block">{blocked}{actor.dying && !actor.conditions.includes('estable') ? ` · ${actor.dying} asaltos para salvarlo` : ''}</div>}

      {role === 'dm' && inCombat && !blocked && (
        <div className="comp-auto">
          <div className="grow">
            <b>{isNpc ? 'Turno automático' : 'Ayuda del DM'}</b>
            <small>{sug ? `Sugerencia: ${sug.why}` : 'No hay una acción clara: nadie a su alcance.'}</small>
          </div>
          <button className="btn sm ghost" disabled={!sug} onClick={() => send({ type: 'intent.suggest', actorId })} title="Rellena el plan con la sugerencia; puedes cambiarlo antes de tirar">✨ Sugerir</button>
          {isNpc && <button className="btn sm primary" disabled={!sug} onClick={() => send({ type: 'intent.suggest', actorId, resolve: true })} title="Elige y tira en un clic">⚡ Jugar turno</button>}
        </div>
      )}

      {inCombat && (
        <div className="comp-rows">
          <span className="comp-label">Posición</span>
          {(Object.keys(ROWS) as Row[]).map((r) => (
            <button key={r} className={rowOf(actor) === r ? 'on' : ''} disabled={rowOf(actor) !== r && !canMove} onClick={() => send({ type: 'combat.row', unitId: actorId, row: r })} title={ROWS[r].desc}>
              {ROWS[r].icon} {ROWS[r].name}
            </button>
          ))}
          <small className="muted">{moveWhy || (rowOf(actor) !== effRow(ctx, actor) ? 'Tu vanguardia cayó: estás expuesto.' : ROWS[rowOf(actor)].desc)}</small>
        </div>
      )}

      <div className="comp-kinds" style={{ gridTemplateColumns: `repeat(${Math.min(kinds.length, compact ? 6 : 3)}, 1fr)` }}>
        {kinds.map((k) => (
          <button key={k.id} className={kind === k.id ? 'on' : ''} onClick={() => set({ kind: k.id as ActionKind })}><span>{k.icon}</span>{k.name}</button>
        ))}
      </div>

      {kind === 'atacar' && (
        <>
          <div className="comp-label">Con qué</div>
          <div className="comp-chips">
            {weaponOptions(actor).map((w) => (
              <button key={w.id} className={intent?.weaponId === w.id ? 'on' : ''} style={w.item ? { ['--tc' as string]: tierById(w.item.tier).color } : undefined} onClick={() => set({ weaponId: w.id })}>
                {w.name}{w.item?.damage ? <small> {w.item.damage}{w.item.dmgBonus ? `+${w.item.dmgBonus}` : ''}</small> : actor.damage ? <small> {actor.damage}</small> : null}
                <small className="reach"> · {REACH_NAME[weaponReach(actor, w.id)]}</small>
              </button>
            ))}
          </div>
          <div className="comp-label">Cómo</div>
          <div className="comp-stances">
            {(Object.keys(STANCES) as Stance[]).map((k) => (
              <button key={k} className={(intent?.stance ?? 'normal') === k ? 'on' : ''} onClick={() => set({ stance: k })} title={STANCES[k].desc}>
                <span>{STANCES[k].icon}</span><b>{STANCES[k].name}</b><small>{STANCES[k].desc}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {kind === 'hechizo' && (
        <>
          <div className="comp-label">Qué hechizo</div>
          <div className="comp-list">
            {spells.map((s) => {
              const p = spellProfile(actor, s.id)
              const noMana = p.cost > 0 && (actor.mana ?? 0) < p.cost
              return (
                <button key={s.id} disabled={noMana} className={intent?.spellId === s.id ? 'on' : ''} style={{ ['--sc' as string]: SPELL_SCHOOLS[s.school].color }} onClick={() => set({ spellId: s.id, targetId: undefined })}>
                  <b>{s.name}</b><small>{SPELL_SCHOOLS[s.school].name}{p.cost ? ` · ${p.cost} maná` : ''} · {p.mech.kind}{noMana ? ' · sin maná suficiente' : ''}</small>
                </button>
              )
            })}
          </div>
        </>
      )}

      {kind === 'objeto' && (
        <>
          <div className="comp-label">Qué objeto</div>
          <div className="comp-list">
            {consumables.map((id) => {
              const it = itemById(id)!
              return (
                <button key={id} className={intent?.itemId === id ? 'on' : ''} onClick={() => set({ itemId: id, targetId: undefined })}>
                  <b>{it.name} ×{actor.gear.filter((g) => g === id).length}</b><small>{it.effect}</small>
                </button>
              )
            })}
          </div>
        </>
      )}

      {kind === 'talento' && (
        <>
          <div className="comp-label">Qué talento</div>
          <div className="comp-list">
            {talents.map((t) => {
              const left = talentUsesLeft(actor, t.id)
              const why = talentBlock(ctx, actor, t.id)
              return (
                <button key={t.id} disabled={!!why} className={intent?.talentId === t.id ? 'on' : ''} onClick={() => set({ talentId: t.id, targetId: undefined })} title={why ?? t.action.summary}>
                  <b>{t.action.name}{left !== null ? ` · ${left} uso${left === 1 ? '' : 's'}` : ''}</b><small>{why ?? t.action.summary}</small>
                </button>
              )
            })}
          </div>
        </>
      )}

      {kind === 'socorrer' && <p className="comp-help">Primeros auxilios: una prueba de Supervivencia. Si sale, el aliado queda <b>estable</b> y deja de desangrarse (sigue a 0 PV hasta que lo curen).</p>}

      {kind === 'prueba' && (
        <>
          <div className="comp-label">Qué pones a prueba</div>
          <select className="input" value={intent?.check ?? ''} onChange={(e) => set({ check: e.target.value })}>
            <option value="">Elige habilidad o atributo…</option>
            {CHECK_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.name} ({signed(checkMod(actor, o.id, ctx))})</option>)}
          </select>
        </>
      )}

      {kind && (
        <>
          <div className="comp-label">{kind === 'prueba' ? 'Tu plan' : 'Describe tu acción (opcional)'}</div>
          <textarea className="input comp-note" value={note} maxLength={240} placeholder={kind === 'prueba' ? 'Trepo por la cadena mientras Ilien distrae al guardia…' : 'Cómo lo haces, para que el DM lo narre'}
            onChange={(e) => { const v = e.target.value; setNote(v); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => set({ note: v }), 500) }} />
        </>
      )}

      {intent && needsTarget(intent) && (
        <>
          <div className="comp-label">{kind === 'atacar' || (kind === 'hechizo' && intent.spellId && spellProfile(actor, intent.spellId).mech.target === 'enemigo') ? 'A quién' : 'En quién'}</div>
          <div className="comp-targets">
            {kind === 'atacar'
              ? enemiesOf(ctx, actor).map((t) => {
                  const why = intent.weaponId ? reachBlock(ctx, actor, intent.weaponId, t) : null
                  const p = intent.weaponId ? attackProfile(actor, intent.weaponId, intent.stance, ctx) : null
                  const def = defAgainst(ctx, actor, t, intent.weaponId)
                  const mode = intent.mode && intent.mode !== 'normal' ? intent.mode : attackMode(ctx, actor, t, intent.weaponId).mode
                  return <TargetBtn key={t.id} t={t} on={intent.targetId === t.id} why={why} onClick={() => set({ targetId: t.id })}
                    sub={`${t.pv}/${t.pvMax} PV · DEF ${def} · ${ROWS[rowOf(t)].name.toLowerCase()}${p && !why ? ` · ${pct(hitChance(p.atq, def, mode))}` : ''}`} />
                })
              : targets.map((t) => <TargetBtn key={t.id} t={t} on={intent.targetId === t.id} onClick={() => set({ targetId: t.id })} sub={`${t.pv}/${t.pvMax} PV${t.dying ? ` · ${t.dying} asaltos` : ''}${t.conditions.length ? ` · ${t.conditions.slice(0, 2).join(', ')}` : ''}`} />)}
            {kind === 'atacar' && !enemiesOf(ctx, actor).length && <span className="muted">No quedan enemigos en pie.</span>}
            {kind !== 'atacar' && targets.length === 0 && <span className="muted">No hay objetivos válidos.</span>}
          </div>
        </>
      )}

      {role === 'dm' && intent && (
        <div className="comp-dm">
          <label className="row" title="Dificultad de pruebas, hechizos sin blanco y socorrer (11 por defecto)">CD <input className="input" type="number" min={1} max={40} value={intent.dc ?? ''} placeholder="11" onChange={(e) => set({ dc: e.target.value ? Number(e.target.value) : undefined })} style={{ width: 64 }} /></label>
          {(['normal', 'ventaja', 'desventaja', 'enfatizado'] as const).map((m) => <button key={m} className={`btn xs ${(intent.mode ?? 'normal') === m ? 'on' : 'ghost'}`} onClick={() => set({ mode: m })} title={m === 'normal' ? 'Usa la ventaja/desventaja automática' : `Fuerza ${m}`}>{m === 'normal' ? 'auto' : m}</button>)}
        </div>
      )}

      {intent && (
        <div className="comp-summary">
          <div className="comp-desc">{describeIntent(ctx, intent)}</div>
          {preview && <div className="comp-preview mono">{preview}</div>}
          {reasons.length > 0 && <div className="comp-reasons">{reasons.map((r) => <span key={r} className={`chip ${r.startsWith('ventaja') ? 'ok' : 'bad'}`}>{r}</span>)}</div>}
          {(intent.mode && intent.mode !== 'normal') && <div className="comp-mode">El DM fija: {intent.mode}</div>}
          {intent.dc && role === 'player' && <div className="comp-mode">CD fijada por el DM: {intent.dc}</div>}
        </div>
      )}

      {result && <div key={result.key} className={`comp-result r-${result.tone}`}>{result.text}</div>}

      <div className="comp-actions">
        {intent && <button className="btn ghost" onClick={() => send({ type: 'intent.clear', actorId })}>Cancelar</button>}
        <button className="btn primary roll-btn" disabled={!status.ok} onClick={() => send({ type: 'intent.resolve', actorId })}>🎲 Tirar</button>
      </div>
      {!status.ok && intent && <div className="comp-reason">{status.reason}</div>}
      {actor.conditions.length > 0 && (
        <div className="comp-conds">{actor.conditions.map((k) => { const ci = conditionInfo(k); const left = actor.condTimers?.[k]; return <span key={k} className={`chip cond t-${ci.tone}`} title={ci.desc}>{ci.icon} {ci.name}{left ? ` · ${left}` : ''}</span> })}</div>
      )}
    </div>
  )
}

function TargetBtn({ t, on, why, sub, onClick }: { t: View['units'][string]; on: boolean; why?: string | null; sub: string; onClick: () => void }) {
  return (
    <button className={`ctarget ${on ? 'on' : ''} ${t.pv === 0 ? 'down' : ''} ${why ? 'blocked' : ''}`} disabled={!!why} onClick={onClick} title={why ?? undefined}>
      <Portrait u={t} size={38} />
      <span className="grow">
        <b>{t.name}</b>
        <Bar value={t.pv} max={t.pvMax} height={5} />
        <small>{why ?? sub}</small>
      </span>
    </button>
  )
}
