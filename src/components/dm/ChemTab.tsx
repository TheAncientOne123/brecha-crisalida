import { Fragment, useState } from 'react'
import type { TabProps } from './common'
import { Bar, Hint } from '../ui/bits'
import { CHEM_GAINS, CHEM_LOSSES, FEATS, SYNC_LEVELS, syncLevel, bondLevel, BOND_LEVELS, BOND_RULE, FEAT_AUTO } from '../../../shared/catalog/chemistry'
import type { Unit } from '../../../shared/game/types'

export function ChemTab({ view, send }: TabProps) {
  const [sqId, setSqId] = useState(view.squads.find((s) => s.kind === 'jugadores')?.id ?? view.squads[0]?.id ?? '')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const sq = view.squads.find((s) => s.id === sqId)
  if (!sq) return <div className="panel">Sin escuadrones.</div>
  const lvl = syncLevel(sq.chemistry.earned)
  const next = SYNC_LEVELS.find((l) => l.at > sq.chemistry.earned)
  const members = sq.memberIds.map((id) => view.units[id]).filter(Boolean)
  const pair: [string, string] | undefined = a && b && a !== b ? [a, b] : undefined
  const enemies = view.combat ? view.combat.order.map((id) => view.units[id]).filter((u) => u && u.squadId !== sq.id && u.pv > 0) : []
  return (
    <div className="chem-tab">
      <section className="panel">
        <div className="spread">
          <select className="input" value={sqId} onChange={(e) => setSqId(e.target.value)}>{view.squads.map((s) => <option key={s.id} value={s.id}>{s.name}{s.kind === 'npc' ? ' (NPC)' : ''}</option>)}</select>
          <div className="chem-big"><span>Reserva</span><b>{sq.chemistry.pool}</b><span>⟡</span></div>
        </div>
        <div className="sync">
          <div className="spread"><b>{lvl.name} · Sintonía {lvl.level}</b><span className="muted">{sq.chemistry.earned} ganada en la edición{next ? ` · ${next.at - sq.chemistry.earned} para ${next.name}` : ''}</span></div>
          <Bar value={sq.chemistry.earned - lvl.at} max={(next?.at ?? lvl.at + 1) - lvl.at} kind="chem" height={10} />
          <div className="sync-steps">{SYNC_LEVELS.map((l) => <span key={l.level} className={sq.chemistry.earned >= l.at ? 'on' : ''}>{l.level}</span>)}</div>
        </div>
        <Hint>La <b>Reserva</b> se gasta en proezas. La <b>Sintonía</b> sube con todo lo ganado y no baja al gastar: desbloquea proezas más fuertes.</Hint>
        {sq.pending && (sq.pending.forceD20 || sq.pending.floorD20 || sq.pending.mode || sq.pending.guard) && (
          <p className="ok small">Pendiente: {[sq.pending.forceD20 && 'próximo d20 = 20 natural', sq.pending.floorD20 && 'próximo d20 mínimo 10', sq.pending.mode && 'próxima tirada con ventaja', sq.pending.guard && `${view.units[sq.pending.guard.protector]?.name} protege a ${view.units[sq.pending.guard.ward]?.name}`].filter(Boolean).join(' · ')}</p>
        )}
      </section>

      <div className="chem-work">
        <section className="panel">
          <h3>Ganar o perder Química</h3>
          <Hint>Las marcadas «vínculo» suman también un punto de Vínculo entre los dos Reclamados que elijas aquí.</Hint>
          <div className="row">
            <span className="muted">Entre</span>
            <select className="input" value={a} onChange={(e) => setA(e.target.value)}><option value="">—</option>{members.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
            <span className="muted">y</span>
            <select className="input" value={b} onChange={(e) => setB(e.target.value)}><option value="">—</option>{members.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          </div>
          <p className="dim small">{BOND_RULE}</p>
          {CHEM_GAINS.map((g) => (
            <div key={g.id} className="chem-row">
              <div className="grow"><b>{g.name}</b> <span className="chip ok">+{g.amount}</span>{g.bond && <span className="chip">vínculo</span>}<div className="small muted">{g.desc}</div></div>
              <button className="btn sm heal" onClick={() => send({ type: 'chem.gain', squadId: sq.id, amount: g.amount, reason: g.name, pair: g.bond ? pair : undefined })} title={g.bond && !pair ? 'Sin pareja elegida: suma Química pero no Vínculo' : undefined}>Otorgar</button>
            </div>
          ))}
          {CHEM_LOSSES.map((g) => (
            <div key={g.id} className="chem-row">
              <div className="grow"><b>{g.name}</b> <span className="chip bad">{g.amount}</span><div className="small muted">{g.desc}</div></div>
              <button className="btn sm danger" onClick={() => send({ type: 'chem.gain', squadId: sq.id, amount: g.amount, reason: g.name })}>Aplicar</button>
            </div>
          ))}
        </section>

        <section className="panel">
          <h3>Proezas</h3>
          <Hint>⚙ indica lo que el motor aplica solo. Si falta un dato (quién, a quién), el botón lo dice.</Hint>
          {FEATS.map((f) => <FeatRow key={f.id} f={f} sq={sq} lvl={lvl.level} members={members} enemies={enemies} send={send} />)}
        </section>
      </div>

      <section className="panel">
        <h3>Vínculos</h3>
        <div className="bond-matrix" style={{ gridTemplateColumns: `140px repeat(${members.length}, 1fr)` }}>
          <span />
          {members.map((u) => <span key={u.id} className="bm-head">{u.glyph} {u.name.split(' ')[0]}</span>)}
          {members.map((r) => (
            <Fragment key={r.id}>
              <span className="bm-head left">{r.glyph} {r.name}</span>
              {members.map((c) => {
                if (r.id === c.id) return <span key={c.id} className="bm-cell self" />
                const pts = sq.bonds[[r.id, c.id].sort().join('|')] ?? 0
                const lv = bondLevel(pts)
                return <span key={c.id} className={`bm-cell l${lv}`} title={`${BOND_LEVELS[lv].name}: ${BOND_LEVELS[lv].effect}`}>{pts || ''}</span>
              })}
            </Fragment>
          ))}
        </div>
      </section>
    </div>
  )
}

function FeatRow({ f, sq, lvl, members, enemies, send }: { f: (typeof FEATS)[number]; sq: TabProps['view']['squads'][number]; lvl: number; members: Unit[]; enemies: Unit[]; send: TabProps['send'] }) {
  const auto = FEAT_AUTO[f.id] ?? { needs: [], engine: '' }
  const [actor, setActor] = useState('')
  const [partner, setPartner] = useState('')
  const [enemy, setEnemy] = useState('')
  const unlocked = lvl >= f.minSync
  const minCost = f.id === 'evento-especial' ? Math.ceil(f.cost / 2) : f.cost
  const afford = sq.chemistry.pool >= minCost
  const partners = f.id === 'ultimo-aliento' ? members.filter((u) => u.conditions.includes('incapacitado') && !u.conditions.includes('muerto')) : members
  const missing = [auto.needs.includes('actor') && !actor && (auto.labels?.actor ?? 'quién'), auto.needs.includes('partner') && !partner && (auto.labels?.partner ?? 'aliado'), auto.needs.includes('enemy') && !enemy && 'enemigo'].filter(Boolean)
  const why = !unlocked ? `Requiere Sintonía ${f.minSync}` : !afford ? `Faltan ${minCost - sq.chemistry.pool} de Química` : missing.length && f.id !== 'evento-especial' && f.id !== 'leyenda' ? `Elige: ${missing.join(', ')}` : f.id === 'combo' && !enemies.length ? 'Solo en combate' : null
  const go = (verdict?: 'epico' | 'bueno' | 'insuficiente') => send({ type: 'chem.spend', squadId: sq.id, featId: f.id, actorId: actor || undefined, partnerId: partner || undefined, targetId: enemy || undefined, verdict })
  return (
    <div className={`feat-row ${unlocked ? '' : 'locked'}`}>
      <div className="spread"><b>{f.icon} {f.name}</b><span className="chip">{f.cost} ⟡ · S{f.minSync}</span></div>
      <p className="small">{f.effect}</p>
      {auto.engine && <p className="small ok">⚙ {auto.engine}</p>}
      {f.dmNote && <p className="small dim">🎭 {f.dmNote}</p>}
      {unlocked && auto.needs.length > 0 && (
        <div className="row wrap">
          {auto.needs.includes('actor') && <select className="input" value={actor} onChange={(e) => setActor(e.target.value)} aria-label={auto.labels?.actor ?? 'Quién'}><option value="">{auto.labels?.actor ?? 'Quién'}…</option>{members.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}
          {auto.needs.includes('partner') && <select className="input" value={partner} onChange={(e) => setPartner(e.target.value)} aria-label={auto.labels?.partner ?? 'Aliado'}><option value="">{auto.labels?.partner ?? 'Aliado'}…</option>{partners.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}
          {auto.needs.includes('enemy') && <select className="input" value={enemy} onChange={(e) => setEnemy(e.target.value)} aria-label="Enemigo"><option value="">Enemigo…</option>{enemies.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}
        </div>
      )}
      {f.id === 'evento-especial' ? (
        <div className="row">
          <button className="btn xs primary" disabled={!unlocked || sq.chemistry.pool < f.cost} onClick={() => go('epico')}>Épico</button>
          <button className="btn xs" disabled={!unlocked || !afford} onClick={() => go('bueno')}>Bueno</button>
          <button className="btn xs ghost" disabled={!unlocked} onClick={() => go('insuficiente')}>Insuficiente</button>
          {why && <span className="why">{why}</span>}
        </div>
      ) : (
        <div className="row"><button className="btn xs" disabled={!!why} onClick={() => go()}>Gastar</button>{why && <span className="why">{why}</span>}</div>
      )}
    </div>
  )
}
