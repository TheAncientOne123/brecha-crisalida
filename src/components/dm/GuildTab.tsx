import { useState } from 'react'
import type { TabProps } from './common'
import { Hint } from '../ui/bits'
import { GUILDS, MAGES, APPROACHES, BOONS, MISSIONS, MACULA_TIERS, repTier, RIVALRY, DIALOGUE_RULE, type Approach, type GuildId } from '../../../shared/catalog/guilds'

export function GuildTab({ view, send }: TabProps) {
  const players = view.squads.filter((s) => s.kind === 'jugadores')
  const [sqId, setSqId] = useState(players[0]?.id ?? '')
  const [guild, setGuild] = useState<GuildId>('verde')
  const [mageId, setMageId] = useState(MAGES[0].id)
  const [approach, setApproach] = useState<Approach>('negociar')
  const sq = view.squads.find((s) => s.id === sqId)
  const rep = view.reps[sqId]
  if (!sq || !rep) return <div className="panel">Crea un escuadrón de jugadores para usar el juego del representante.</div>
  const mage = MAGES.find((m) => m.id === mageId)!
  const macula = [...MACULA_TIERS].reverse().find((m) => rep.macula >= m.at)!
  const tierName = repTier(rep.rep[mage.guild]).name
  const audienceBlock = rep.audiences <= 0 ? 'Sin audiencias hoy: se recargan al pasar el día' : (tierName === 'Hostil' || tierName === 'Enemigo') && approach !== 'tributo' ? `${GUILDS.find((g) => g.id === mage.guild)?.name} está ${tierName.toLowerCase()}: solo acepta Tributo` : null
  const preview = (sq.representative?.mod ?? 0) + (mage.likes.includes(approach) ? 3 : 0) - (mage.dislikes.includes(approach) ? 3 : 0)
  return (
    <div className="guild-tab">
      <section className="panel">
        <div className="spread">
          <div className="row">
            <select className="input" value={sqId} onChange={(e) => setSqId(e.target.value)}>{players.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <b>♛ {sq.representative?.name ?? 'Sin representante'}</b><span className="muted">mod {sq.representative?.mod ?? 0}</span>
          </div>
          <div className="row">
            <span>Audiencias <b className="mono">{rep.audiences}</b>/3</span>
            <button className="btn xs" onClick={() => send({ type: 'rep.adjust', squadId: sqId, audiences: 1 })}>+1</button>
            <span className="macula-chip">🦋 Mácula <b>{rep.macula}</b> · {macula.name}</span>
            <button className="btn xs ghost" onClick={() => send({ type: 'rep.adjust', squadId: sqId, macula: -1 })}>−</button>
            <button className="btn xs ghost" onClick={() => send({ type: 'rep.adjust', squadId: sqId, macula: 1 })}>+</button>
            <button className="btn sm" onClick={() => { send({ type: 'turn.set', kind: 'representante', squadId: sqId }); send({ type: 'scene.set', scene: 'gremios', focusSquadId: sqId }) }}>Dar el turno en escena</button>
          </div>
        </div>
        {macula.at > 0 && <p className="muted small">Mácula «{macula.name}»: {macula.effect}</p>}
        <Hint>Cada representante tiene 3 audiencias por día (se recargan al pasar el día o en la fase Representantes). Subir con un gremio baja con sus rivales. La Mácula sube con los tratos con la Cofradía.</Hint>
      </section>

      <section className="guild-grid">
        {GUILDS.map((g) => {
          const r = rep.rep[g.id]
          const t = repTier(r)
          return (
            <div key={g.id} className={`panel gcard ${guild === g.id ? 'on' : ''}`} style={{ ['--g' as string]: g.color }} onClick={() => setGuild(g.id)}>
              <div className="spread"><b style={{ color: g.color }}>{g.sigil} {g.name}</b><span style={{ color: t.color }}>{t.name}</span></div>
              <div className="rep-track"><i style={{ left: '50%', width: `${Math.abs(r) / 2}%`, transform: r < 0 ? 'translateX(-100%)' : undefined, background: r < 0 ? '#d9534f' : g.color }} /></div>
              <div className="spread small">
                <span className="row">Rep <b className="mono">{r}</b>
                  <button className="btn xs ghost" onClick={(e) => { e.stopPropagation(); send({ type: 'rep.adjust', squadId: sqId, guild: g.id, rep: -5 }) }}>−5</button>
                  <button className="btn xs ghost" onClick={(e) => { e.stopPropagation(); send({ type: 'rep.adjust', squadId: sqId, guild: g.id, rep: 5 }) }}>+5</button>
                </span>
                <span className="row"><b className="mono">{rep.favors[g.id]}</b> {g.currency}
                  <button className="btn xs ghost" onClick={(e) => { e.stopPropagation(); send({ type: 'rep.adjust', squadId: sqId, guild: g.id, favors: -1 }) }}>−</button>
                  <button className="btn xs ghost" onClick={(e) => { e.stopPropagation(); send({ type: 'rep.adjust', squadId: sqId, guild: g.id, favors: 1 }) }}>+</button>
                </span>
              </div>
              <div className="dim small">Rivales: {Object.entries(RIVALRY[g.id]).filter(([, m]) => m < 0).map(([id]) => GUILDS.find((x) => x.id === id)?.name).join(', ') || '—'}</div>
            </div>
          )
        })}
      </section>

      <div className="guild-work">
        <section className="panel">
          <h3>Audiencia</h3>
          <div className="mage-list">
            {MAGES.filter((m) => m.guild === guild).map((m) => (
              <button key={m.id} className={`mage ${mageId === m.id ? 'on' : ''}`} onClick={() => setMageId(m.id)}>
                <span className="mage-portrait">{m.portrait}</span>
                <span className="grow"><b>{m.name}</b><small>{m.title} · {m.race} · CD {m.difficulty}</small></span>
              </button>
            ))}
          </div>
          <div className="mage-card">
            <p><b>{mage.name}</b>: {mage.personality}</p>
            <p className="small"><span className="ok">Le gusta: {mage.likes.map((a) => APPROACHES[a].name).join(', ')}</span> · <span className="bad">Odia: {mage.dislikes.map((a) => APPROACHES[a].name).join(', ')}</span></p>
            <p className="small dim">Secreto: {mage.secret}</p>
          </div>
          <div className="approach-grid">
            {(Object.keys(APPROACHES) as Approach[]).map((a) => (
              <button key={a} className={`approach ${approach === a ? 'on' : ''} ${mage.likes.includes(a) ? 'like' : ''} ${mage.dislikes.includes(a) ? 'hate' : ''}`} onClick={() => setApproach(a)} title={`${APPROACHES[a].desc} Riesgo: ${APPROACHES[a].risk}`}>
                <span>{APPROACHES[a].icon}</span>{APPROACHES[a].name}
              </button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <span className="muted grow">{approach === 'tributo' ? 'Tributo: éxito automático leve.' : `Tirada 1d20 ${preview >= 0 ? '+' : ''}${preview} contra CD ${mage.difficulty}${repTier(rep.rep[mage.guild]).name === 'Recelo' ? ' (con desventaja por recelo)' : ''}`}</span>
            <button className="btn primary" disabled={!!audienceBlock} title={audienceBlock ?? 'Tira y aplica el resultado'} onClick={() => send({ type: 'rep.audience', squadId: sqId, mageId, approach })}>Celebrar audiencia</button>
          </div>
          {audienceBlock && <p className="why">{audienceBlock}</p>}
          <p className="dim small">{DIALOGUE_RULE}</p>
        </section>

        <section className="panel">
          <h3>Ventajas de {GUILDS.find((g) => g.id === guild)?.name}</h3>
          {BOONS.filter((b) => b.guild === guild).map((b) => {
            const okRep = rep.rep[b.guild] >= b.minRep
            const okCost = rep.favors[b.guild] >= Math.max(1, b.cost - 1)
            const boonWhy = !okRep ? `Requiere reputación ${b.minRep} (tienes ${rep.rep[b.guild]})` : !okCost ? `Faltan ${Math.max(1, b.cost - 1) - rep.favors[b.guild]} ${GUILDS.find((g) => g.id === b.guild)?.currency}` : null
            return (
              <div key={b.id} className={`boon ${okRep ? '' : 'locked'}`}>
                <div className="spread"><b>{b.name}</b><span className="chip">{b.cost} {GUILDS.find((g) => g.id === b.guild)?.currency}{b.macula ? ` · +${b.macula} Mácula` : ''}</span></div>
                <p className="small">{b.effect}</p>
                <div className="spread"><span className={boonWhy ? 'why' : 'dim small'}>{boonWhy ?? `Rep mínima ${b.minRep}`}</span><button className="btn xs" disabled={!!boonWhy} onClick={() => send({ type: 'rep.boon', squadId: sqId, boonId: b.id })}>Conceder</button></div>
              </div>
            )
          })}
          <h3 style={{ marginTop: 12 }}>Misiones</h3>
          {MISSIONS.filter((m) => m.guild === guild).map((m) => {
            const st = rep.missions.find((x) => x.id === m.id)?.status
            return (
              <div key={m.id} className={`mission ${st ?? ''}`}>
                <div className="spread"><b>{m.title}</b><span className="chip">Nivel {m.tier}{st ? ` · ${st}` : ''}</span></div>
                <p className="small">{m.task}</p>
                <p className="small ok">Recompensa: {m.reward}</p>
                {m.conflict && <p className="small bad">Conflicto: {m.conflict}</p>}
                <div className="row">
                  {!st && <button className="btn xs" onClick={() => send({ type: 'rep.mission', squadId: sqId, missionId: m.id, status: 'activa' })}>Aceptar</button>}
                  {st === 'activa' && <><button className="btn xs heal" onClick={() => send({ type: 'rep.mission', squadId: sqId, missionId: m.id, status: 'cumplida' })}>Cumplida</button><button className="btn xs danger" onClick={() => send({ type: 'rep.mission', squadId: sqId, missionId: m.id, status: 'fallida' })}>Fallida</button></>}
                  {st && <button className="btn xs ghost" onClick={() => send({ type: 'rep.mission', squadId: sqId, missionId: m.id, status: 'quitar' })}>Quitar</button>}
                </div>
              </div>
            )
          })}
          {(rep.debts.length > 0 || rep.allies.length > 0) && (
            <div className="insp-block">
              {rep.debts.length > 0 && <><b>Deudas</b>{rep.debts.map((x, i) => <div key={i} className="small bad">{x}</div>)}</>}
              {rep.allies.length > 0 && <><b>Aliados para la batalla final</b>{rep.allies.map((x, i) => <div key={i} className="small ok">{x}</div>)}</>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
