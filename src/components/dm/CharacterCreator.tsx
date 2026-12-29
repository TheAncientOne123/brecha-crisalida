import { useMemo, useState } from 'react'
import type { TabProps } from './common'
import { Portrait, ItemName, signed } from '../ui/bits'
import { ATTRS, ATTR_NAMES, CLASSES, RACES, HECHICERO_RACE_TALENTS, RACE_STYLE, attrModifier, deriveStats, type AttrKey, type ClassId, type RaceId } from '../../../shared/lore/lore'
import { ITEMS, STARTING_KIT, SPELLS, SPELL_SCHOOLS, canUse, itemById, tierById } from '../../../shared/catalog/equipment'

const d6 = () => Math.floor(Math.random() * 6) + 1
const roll3d6 = () => d6() + d6() + d6()

/** Creador de Reclamados: los jugadores traen sus tiradas y elecciones; el DM las registra aquí. */
export function CharacterCreator({ squadId, send, onClose }: Pick<TabProps, 'send'> & { squadId: string; onClose: () => void }) {
  const [name, setName] = useState('')
  const [portrait, setPortrait] = useState('')
  const [classId, setClassId] = useState<ClassId>('guerrero')
  const [raceId, setRaceId] = useState<RaceId>('humano')
  const [level, setLevel] = useState(1)
  const [attrs, setAttrs] = useState<Record<AttrKey, number>>({ FUE: 10, DES: 10, CON: 10, INT: 10, SAB: 10, CAR: 10 })
  const [raceTalents, setRaceTalents] = useState<string[]>([])
  const [classTalent, setClassTalent] = useState<string>('')
  const [kit, setKit] = useState<string[]>(STARTING_KIT.guerrero)
  const [addItem, setAddItem] = useState('')
  const [spells, setSpells] = useState<string[]>([])
  const [crime, setCrime] = useState('')
  const [background, setBackground] = useState('')

  const cls = CLASSES.find((c) => c.id === classId)!
  const race = RACES.find((r) => r.id === raceId)!
  const allowed = cls.allowedRaces
  const classPool = classId === 'hechicero' && HECHICERO_RACE_TALENTS[raceId] ? HECHICERO_RACE_TALENTS[raceId]! : cls.talentos
  const elfThief = raceId === 'elfo' && classId === 'ladron'
  const talents = [...raceTalents, ...(elfThief ? cls.talentos.map((t) => t.id) : classTalent ? [classTalent] : [])]
  const casts = classId === 'hechicero' || classId === 'bardo'
  const urlOk = !portrait || /^https?:\/\/\S{3,}$/i.test(portrait.trim())

  const stats = useMemo(() => {
    const armor = kit.map(itemById).filter((i) => i && (i.slot === 'armadura' || i.slot === 'escudo'))
    const weapon = kit.map(itemById).find((i) => i?.slot === 'arma')
    return deriveStats({
      raceId, classId, level, attributes: attrs, talents,
      armorDef: armor.reduce((s, i) => s + (i?.def ?? 0), 0), armorMovCost: armor.reduce((s, i) => s + (i?.movCost ?? 0), 0),
      gearAtq: weapon?.atq ?? 0, gearMana: kit.reduce((s, id) => s + (itemById(id)?.mana ?? 0), 0),
    })
  }, [raceId, classId, level, attrs, talents.join(), kit.join()]) // eslint-disable-line react-hooks/exhaustive-deps

  const pickClass = (c: ClassId) => {
    setClassId(c)
    setClassTalent('')
    setKit(STARTING_KIT[c])
    setSpells([])
    const ok = CLASSES.find((x) => x.id === c)!.allowedRaces
    if (!ok.includes(raceId)) { setRaceId(ok[0]); setRaceTalents([]) }
  }
  const toggleRaceTalent = (id: string) => setRaceTalents((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length >= 2 ? [t[1], id] : [...t, id]))
  const usable = ITEMS.filter((i) => canUse(i, classId))
  const submit = () => {
    send({
      type: 'unit.create', squadId, raceId, classId, level, name: name.trim() || undefined, attributes: attrs, talents, kit,
      spells: casts ? spells : [], crime: crime.trim() || undefined, background: background.trim() || undefined, portrait: portrait.trim() || undefined,
    })
    onClose()
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal creator" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Nuevo Reclamado">
        <div className="spread modal-head"><h2>Nuevo Reclamado</h2><button className="btn ghost" onClick={onClose}>Cerrar</button></div>
        <div className="creator-grid">
          <section className="col">
            <div className="row creator-id">
              <Portrait u={{ name: name || '?', glyph: RACE_STYLE[raceId].glyph, raceId, classId, kind: 'reclamado', pv: 1, portrait: urlOk ? portrait.trim() || undefined : undefined }} size={84} />
              <div className="col grow">
                <label className="field">Nombre<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Vacío = nombre generado" maxLength={80} /></label>
                <label className="field">Retrato (URL de imagen)<input className={`input ${urlOk ? '' : 'bad-input'}`} value={portrait} onChange={(e) => setPortrait(e.target.value)} placeholder="https://…/retrato.png" /></label>
                {!urlOk && <span className="bad small">Debe empezar por http:// o https://</span>}
              </div>
            </div>
            <div className="grid3">
              <label className="field">Clase<select className="input" value={classId} onChange={(e) => pickClass(e.target.value as ClassId)}>{CLASSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="field">Raza<select className="input" value={raceId} onChange={(e) => { setRaceId(e.target.value as RaceId); setRaceTalents([]); setClassTalent('') }}>{RACES.map((r) => <option key={r.id} value={r.id} disabled={!allowed.includes(r.id)}>{r.name}{allowed.includes(r.id) ? '' : ' (no permitida)'}</option>)}</select></label>
              <label className="field">Nivel<input className="input" type="number" min={1} max={14} value={level} onChange={(e) => setLevel(Math.max(1, Math.min(14, Number(e.target.value) || 1)))} /></label>
            </div>
            <div className="spread"><b className="gold">Atributos</b><button className="btn xs" onClick={() => setAttrs(Object.fromEntries(ATTRS.map((a) => [a, roll3d6()])) as Record<AttrKey, number>)}>🎲 Tirar 3d6 × 6</button></div>
            <div className="attr-edit">
              {ATTRS.map((a) => {
                const eff = stats.attributes[a]
                return (
                  <div key={a} className="attr-cell">
                    <small>{ATTR_NAMES[a]}</small>
                    <div className="row">
                      <input className="input" type="number" min={3} max={18} value={attrs[a]} onChange={(e) => setAttrs({ ...attrs, [a]: Math.max(3, Math.min(18, Number(e.target.value) || 3)) })} />
                      <button className="btn xs ghost" onClick={() => setAttrs({ ...attrs, [a]: roll3d6() })} title="Tirar 3d6">🎲</button>
                    </div>
                    <span className="mono small">{eff !== attrs[a] ? `${eff} con raza/talentos · ` : ''}{signed(attrModifier(eff))}</span>
                  </div>
                )
              })}
            </div>
            <div className="statline mono">PV {stats.pvMax} · DEF {stats.def} · MOV {stats.mov} · ATQ {signed(stats.atq)} · Instinto {signed(stats.instinto)}{stats.manaMax !== null ? ` · Maná ${stats.manaMax}` : ''}</div>
          </section>

          <section className="col">
            <b className="gold">Talentos de raza · elige 2 ({raceTalents.length}/2)</b>
            {race.talentos.map((t) => (
              <label key={t.id} className={`talent-pick ${raceTalents.includes(t.id) ? 'on' : ''}`}>
                <input type="checkbox" checked={raceTalents.includes(t.id)} onChange={() => toggleRaceTalent(t.id)} />
                <span><b>{t.name}</b><small>{t.description}</small></span>
              </label>
            ))}
            <b className="gold">Talento de clase {elfThief ? '· el elfo ladrón obtiene los tres' : '· elige 1'}</b>
            {classPool.length === 0 && <span className="muted small">El aventurero no tiene talentos de clase.</span>}
            {classPool.map((t) => (
              <label key={t.id} className={`talent-pick ${elfThief || classTalent === t.id ? 'on' : ''}`}>
                <input type="radio" name="ctal" checked={elfThief || classTalent === t.id} disabled={elfThief} onChange={() => setClassTalent(t.id)} />
                <span><b>{t.name}</b><small>{t.description}</small></span>
              </label>
            ))}
          </section>

          <section className="col">
            <b className="gold">Equipo inicial</b>
            {kit.map((id, i) => (
              <div key={`${id}${i}`} className="spread gear-row"><ItemName id={id} showTier /><button className="btn xs ghost" onClick={() => setKit(kit.filter((_, j) => j !== i))}>Quitar</button></div>
            ))}
            <div className="row">
              <select className="input grow" value={addItem} onChange={(e) => setAddItem(e.target.value)}>
                <option value="">Añadir objeto que puede usar…</option>
                {usable.map((i) => <option key={i.id} value={i.id} style={{ color: tierById(i.tier).color }}>{i.name} · {tierById(i.tier).name}</option>)}
              </select>
              <button className="btn sm" disabled={!addItem} onClick={() => { setKit([...kit, addItem]); setAddItem('') }}>Añadir</button>
            </div>
            {casts && (
              <>
                <b className="gold">Hechizos que trae ({spells.length})</b>
                <div className="spell-pick">
                  {SPELLS.filter((s) => !s.forbidden || level >= 6).map((s) => (
                    <label key={s.id} className={`talent-pick ${spells.includes(s.id) ? 'on' : ''}`} style={{ borderLeftColor: SPELL_SCHOOLS[s.school].color }}>
                      <input type="checkbox" checked={spells.includes(s.id)} onChange={() => setSpells((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))} />
                      <span><b>{s.name}</b><small>{SPELL_SCHOOLS[s.school].name} · {s.cost} maná · {s.effect}</small></span>
                    </label>
                  ))}
                </div>
                {level < 6 && <span className="dim small">Las escuelas prohibidas se desbloquean en nivel 6.</span>}
              </>
            )}
            <label className="field">Por qué lo reclamaron<textarea className="input" value={crime} onChange={(e) => setCrime(e.target.value)} placeholder="Vacío = se genera uno" /></label>
            <label className="field">Trasfondo<textarea className="input" value={background} onChange={(e) => setBackground(e.target.value)} /></label>
          </section>
        </div>
        <div className="modal-foot">
          <span className="muted small">{raceTalents.length < 2 ? 'Faltan talentos de raza. ' : ''}{!elfThief && classPool.length > 0 && !classTalent ? 'Falta el talento de clase.' : ''}</span>
          <button className="btn primary" disabled={!urlOk} onClick={submit}>Crear Reclamado</button>
        </div>
      </div>
    </div>
  )
}
